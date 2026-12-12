import { pool, query } from '../db/pool';
import {
  analyzeWhatsAppInput,
  detectFallbackLanguage,
  PendingOrderContext,
  PendingReviewContext,
  ReplyLanguage,
  SITE_LINKS,
  scoreCandidateCV,
} from './gemini';
import { saveUploadedFile } from './storage';

const API_URL = (process.env.GREEN_API_URL || 'https://7107.api.greenapi.com').replace(/\/$/, '');
const ID_INSTANCE = process.env.GREEN_ID_INSTANCE || '710722838870';
const API_TOKEN = process.env.GREEN_API_TOKEN || '';
const GROUP_NAME = (process.env.WHATSAPP_GROUP_NAME || 'Neon API Testing Group').toLowerCase();

const CITY_FEES: Record<string, number> = {
  Lahore: 250,
  Islamabad: 350,
  Rawalpindi: 350,
  Karachi: 500,
  Faisalabad: 300,
  Multan: 350,
  Peshawar: 450,
  Quetta: 600,
};

function calculateDeliveryFee(city: string, weightKg = 1.2): number {
  const base = CITY_FEES[city] ?? 400;
  const extraWeight = Math.max(0, Math.ceil(weightKg - 1)) * 120;
  return base + extraWeight;
}

let cachedGroupChatId: string | null = null;
let lastStatusCheckedAt = 0;
let lastStatus: { connected: boolean; stateInstance: string; groupChatId: string | null; lastError?: string } = {
  connected: false,
  stateInstance: 'initializing',
  groupChatId: null,
};
let isPolling = false;
let pollInFlight = false;
let webhookSettingsApplied = false;

const sentMessageIds = new Set<string>();
const processedMessageIds = new Set<string>();
const recentMessageFingerprints = new Map<string, number>();
const DUPLICATE_WINDOW_MS = 8000;

function markMessageProcessed(idMessage?: string): boolean {
  if (!idMessage) return false;
  if (processedMessageIds.has(idMessage)) return true;
  processedMessageIds.add(idMessage);
  if (processedMessageIds.size > 300) {
    const oldest = processedMessageIds.values().next().value;
    if (oldest) processedMessageIds.delete(oldest);
  }
  return false;
}

function isDuplicateFingerprint(key: string): boolean {
  const now = Date.now();
  // Prune expired entries occasionally
  if (recentMessageFingerprints.size > 200) {
    for (const [k, ts] of recentMessageFingerprints) {
      if (now - ts > DUPLICATE_WINDOW_MS) recentMessageFingerprints.delete(k);
    }
  }
  const prev = recentMessageFingerprints.get(key);
  if (prev && now - prev < DUPLICATE_WINDOW_MS) {
    return true;
  }
  recentMessageFingerprints.set(key, now);
  return false;
}

let lastDedupePruneAt = 0;

async function claimMessageOnce(dedupeKey: string): Promise<boolean> {
  try {
    const now = Date.now();
    if (now - lastDedupePruneAt > 60 * 60 * 1000) {
      lastDedupePruneAt = now;
      query("DELETE FROM whatsapp_processed_messages WHERE created_at < NOW() - INTERVAL '24 hours'").catch(() => undefined);
    }
    const { rows } = await query<{ dedupe_key: string }>(
      `INSERT INTO whatsapp_processed_messages (dedupe_key)
       VALUES ($1)
       ON CONFLICT (dedupe_key) DO NOTHING
       RETURNING dedupe_key`,
      [dedupeKey]
    );
    return rows.length > 0;
  } catch (err) {
    console.warn('[WhatsApp] DB dedupe check failed, falling back to in-memory:', err instanceof Error ? err.message : err);
    return true;
  }
}

interface PendingOrderSession extends PendingOrderContext {
  updatedAt: number;
}

interface PendingReviewSession extends PendingReviewContext {
  updatedAt: number;
}

interface LanguagePreferenceSession {
  language: ReplyLanguage;
  updatedAt: number;
}

const ORDER_SESSION_TTL_MS = 15 * 60 * 1000;
const REVIEW_SESSION_TTL_MS = 30 * 60 * 1000;
const LANGUAGE_PREF_TTL_MS = 30 * 60 * 1000;
const pendingOrders = new Map<string, PendingOrderSession>();
const pendingReviews = new Map<string, PendingReviewSession>();
const pendingReviewsByChat = new Map<string, PendingReviewSession>();
const userLanguagePrefs = new Map<string, LanguagePreferenceSession>();

function getActiveReviewSession(sessionKey: string, chatId: string): PendingReviewSession | undefined {
  const direct = pendingReviews.get(sessionKey);
  if (direct) {
    if (Date.now() - direct.updatedAt > REVIEW_SESSION_TTL_MS) {
      pendingReviews.delete(sessionKey);
    } else {
      return direct;
    }
  }
  const byChat = pendingReviewsByChat.get(chatId) || pendingReviewsByChat.get('neon-group');
  if (byChat) {
    if (Date.now() - byChat.updatedAt > REVIEW_SESSION_TTL_MS) {
      pendingReviewsByChat.delete(chatId);
      pendingReviewsByChat.delete('neon-group');
    } else {
      return byChat;
    }
  }
  return undefined;
}

function formatReviewRecordedLine(lang: ReplyLanguage, productName: string, rating: number): string {
  const stars = '⭐'.repeat(Math.min(5, Math.max(1, rating)));
  if (lang === 'urdu') {
    return `✅ *ریویو محفوظ کر لیا گیا!* (${productName} — ${rating}/5 ${stars})`;
  }
  if (lang === 'roman_urdu') {
    return `✅ *Review Record Ho Gaya Hai!* (${productName} — ${rating}/5 ${stars})`;
  }
  return `✅ *Review Recorded!* (${productName} — ${rating}/5 ${stars})`;
}

async function findRecentOrderProductForCustomer(
  customerName: string,
  orderNumber?: string
): Promise<{ productId?: number; productName?: string; orderNumber?: string }> {
  try {
    if (orderNumber) {
      const byNum = await query<{
        order_number: string;
        items_json: Array<{ productId?: number; name?: string }>;
      }>('SELECT order_number, items_json FROM orders WHERE UPPER(order_number) = UPPER($1) LIMIT 1', [
        orderNumber.trim(),
      ]);
      const first = Array.isArray(byNum.rows[0]?.items_json) ? byNum.rows[0].items_json[0] : undefined;
      if (first?.productId) {
        return {
          productId: Number(first.productId),
          productName: first.name,
          orderNumber: byNum.rows[0].order_number,
        };
      }
    }

    const byName = await query<{
      order_number: string;
      items_json: Array<{ productId?: number; name?: string }>;
    }>(
      `SELECT order_number, items_json FROM orders
       WHERE LOWER(customer_name) = LOWER($1)
       ORDER BY created_at DESC LIMIT 1`,
      [customerName.trim()]
    );
    const firstByName = Array.isArray(byName.rows[0]?.items_json) ? byName.rows[0].items_json[0] : undefined;
    if (firstByName?.productId) {
      return {
        productId: Number(firstByName.productId),
        productName: firstByName.name,
        orderNumber: byName.rows[0].order_number,
      };
    }
  } catch {
    // Ignore lookup error and fall back
  }
  return {};
}

export async function recordWhatsAppReview(params: {
  productId?: number;
  productSlug?: string;
  orderNumber?: string;
  customerName: string;
  rating: number;
  comment: string;
}): Promise<{ ok: boolean; productId?: number; productName?: string; rating: number; comment: string }> {
  const safeRating = Math.min(5, Math.max(1, Math.round(Number(params.rating) || 5)));
  const safeComment = (params.comment || '').trim() || 'Great product and delivery experience!';
  let targetProductId = params.productId;
  let targetProductName: string | undefined;

  if (targetProductId) {
    const res = await query<{ id: number; name: string }>('SELECT id, name FROM products WHERE id = $1', [
      targetProductId,
    ]);
    if (res.rows[0]) {
      targetProductId = res.rows[0].id;
      targetProductName = res.rows[0].name;
    } else {
      targetProductId = undefined;
    }
  }

  if (!targetProductId && params.productSlug) {
    const res = await query<{ id: number; name: string }>('SELECT id, name FROM products WHERE slug = $1', [
      params.productSlug,
    ]);
    if (res.rows[0]) {
      targetProductId = res.rows[0].id;
      targetProductName = res.rows[0].name;
    }
  }

  if (!targetProductId) {
    const fromOrder = await findRecentOrderProductForCustomer(params.customerName, params.orderNumber);
    if (fromOrder.productId) {
      targetProductId = fromOrder.productId;
      targetProductName = fromOrder.productName;
    }
  }

  if (!targetProductId) {
    const fallbackProd = await query<{ id: number; name: string }>(
      'SELECT id, name FROM products ORDER BY featured DESC, rating DESC, id ASC LIMIT 1'
    );
    if (fallbackProd.rows[0]) {
      targetProductId = fallbackProd.rows[0].id;
      targetProductName = fallbackProd.rows[0].name;
    }
  }

  if (!targetProductId) {
    return { ok: false, rating: safeRating, comment: safeComment };
  }

  await query(
    `INSERT INTO reviews (product_id, customer_name, rating, comment, source)
     VALUES ($1,$2,$3,$4,'WhatsApp')`,
    [targetProductId, params.customerName || 'WhatsApp Customer', safeRating, safeComment]
  );

  await query(
    `UPDATE products SET review_count = review_count + 1,
     rating = ROUND(((rating * review_count + $1) / (review_count + 1))::numeric, 2)
     WHERE id = $2`,
    [safeRating, targetProductId]
  );

  return {
    ok: true,
    productId: targetProductId,
    productName: targetProductName || 'NEON Product',
    rating: safeRating,
    comment: safeComment,
  };
}

export async function sendDeliveredReviewRequest(params: {
  trackingId: string;
  orderNumber?: string;
  customerName: string;
  productId?: number;
  productName?: string;
  chatId?: string;
}): Promise<{ sent: boolean; message: string; note?: string }> {
  const targetChatId = params.chatId || cachedGroupChatId || 'neon-group';
  const itemText = params.productName ? ` for *${params.productName}*` : '';
  const orderText = params.orderNumber ? ` (Order *${params.orderNumber}*)` : '';
  const message = [
    '📦 *Order Delivered!*',
    `Hi ${params.customerName || 'Valued Customer'}, your TCS Express parcel (*${params.trackingId}*)${itemText}${orderText} has been delivered!`,
    '',
    'We hope you love your order! Please reply with your *rating (1–5 stars)* and a short *review* so we can record your feedback.',
  ].join('\n');

  const sendResult = await sendWhatsAppMessage(targetChatId, message);

  const reviewSession: PendingReviewSession = {
    productId: params.productId,
    productName: params.productName,
    orderNumber: params.orderNumber,
    updatedAt: Date.now(),
  };
  pendingReviewsByChat.set(targetChatId, reviewSession);
  if (cachedGroupChatId) {
    pendingReviewsByChat.set(cachedGroupChatId, reviewSession);
  }

  await query(
    `INSERT INTO whatsapp_messages (chat_id, sender_name, direction, message_type, raw_text, detected_intent, ai_draft_reply, status)
     VALUES ($1,$2,'outbound','text',$3,'REVIEW_REQUEST',$3,$4)`,
    [
      targetChatId,
      params.customerName || 'Customer',
      message,
      sendResult.sent ? 'sent' : 'logged',
    ]
  ).catch(() => undefined);

  console.log(
    `[WhatsApp] Sent TCS Delivered review request for ${params.trackingId} to ${targetChatId} (sent=${sendResult.sent})`
  );

  return { sent: sendResult.sent, message, note: sendResult.note };
}

function getOrderSessionKey(chatId: string, senderKey: string): string {
  return `${chatId}:${senderKey}`;
}

function getActiveLanguagePreference(key: string): ReplyLanguage | undefined {
  const pref = userLanguagePrefs.get(key);
  if (!pref) return undefined;
  if (Date.now() - pref.updatedAt > LANGUAGE_PREF_TTL_MS) {
    userLanguagePrefs.delete(key);
    return undefined;
  }
  return pref.language;
}

function formatCancelReply(lang: ReplyLanguage): string {
  if (lang === 'urdu') {
    return 'آپ کا زیرِ التواء آرڈر منسوخ کر دیا گیا ہے۔ اگر آپ کو کسی اور چیز کی ضرورت ہو تو بتائیں۔';
  }
  if (lang === 'roman_urdu') {
    return 'Aap ka pending order cancel kar diya gaya hai. Agar kisi aur cheez ki zaroorat ho to batayein.';
  }
  return 'Your pending order has been cancelled. Let me know if you need anything else.';
}

function formatMissingOrderReply(
  lang: ReplyLanguage,
  merged: PendingOrderSession,
  missingKeys: Array<'product' | 'city' | 'address' | 'phone'>
): string {
  if (lang === 'urdu') {
    const labels: Record<'product' | 'city' | 'address' | 'phone', string> = {
      product: 'پروڈکٹ کا نام',
      city: 'ڈیلیوری کا شہر',
      address: 'ڈیلیوری کا پتہ',
      phone: 'رابطہ فون نمبر',
    };
    const summaryLines: string[] = [];
    if (merged.productName) summaryLines.push(`• *پروڈکٹ:* ${merged.productName} x ${merged.quantity}`);
    if (merged.city) summaryLines.push(`• *شہر:* ${merged.city}`);
    if (merged.address) summaryLines.push(`• *پتہ:* ${merged.address}`);
    if (merged.phone) summaryLines.push(`• *فون:* ${merged.phone}`);

    return [
      summaryLines.length ? `آرڈر کی تفصیلات نوٹ کر لی گئی ہیں:\n${summaryLines.join('\n')}` : 'آرڈر مکمل کرنے کے لیے براہِ کرم مطلوبہ تفصیلات فراہم کریں:',
      '',
      `آرڈر کی تصدیق کے لیے براہِ کرم باقی تفصیلات بھیجیں:\n${missingKeys.map((k) => `• ${labels[k]}`).join('\n')}`,
      '',
      '_منسوخ کرنے کے لیے کسی بھی وقت *کینسل* یا *cancel* لکھیں۔_',
    ].join('\n');
  }

  if (lang === 'roman_urdu') {
    const labels: Record<'product' | 'city' | 'address' | 'phone', string> = {
      product: 'Product ka naam',
      city: 'Delivery shehar (city)',
      address: 'Delivery address',
      phone: 'Contact phone number',
    };
    const summaryLines: string[] = [];
    if (merged.productName) summaryLines.push(`• *Item:* ${merged.productName} x ${merged.quantity}`);
    if (merged.city) summaryLines.push(`• *City:* ${merged.city}`);
    if (merged.address) summaryLines.push(`• *Address:* ${merged.address}`);
    if (merged.phone) summaryLines.push(`• *Phone:* ${merged.phone}`);

    return [
      summaryLines.length ? `Order ki tafseelat note kar li gayi hain:\n${summaryLines.join('\n')}` : 'Order place karne ke liye barah-e-karam zaroori tafseelat dein:',
      '',
      `Order confirm karne ke liye baqi tafseelat bhej dein:\n${missingKeys.map((k) => `• ${labels[k]}`).join('\n')}`,
      '',
      '_Cancel karne ke liye kisi bhi waqt *cancel* reply karein._',
    ].join('\n');
  }

  const labels: Record<'product' | 'city' | 'address' | 'phone', string> = {
    product: 'Product name',
    city: 'Delivery city',
    address: 'Delivery address',
    phone: 'Contact phone number',
  };
  const summaryLines: string[] = [];
  if (merged.productName) summaryLines.push(`• *Item:* ${merged.productName} x ${merged.quantity}`);
  if (merged.city) summaryLines.push(`• *City:* ${merged.city}`);
  if (merged.address) summaryLines.push(`• *Address:* ${merged.address}`);
  if (merged.phone) summaryLines.push(`• *Phone:* ${merged.phone}`);

  return [
    summaryLines.length ? `Order details noted:\n${summaryLines.join('\n')}` : 'To place your order, please provide the required details:',
    '',
    `Please provide the remaining detail(s) to confirm:\n${missingKeys.map((k) => `• ${labels[k]}`).join('\n')}`,
    '',
    '_Reply *cancel* anytime to exit._',
  ].join('\n');
}

function formatOrderConfirmationPrompt(lang: ReplyLanguage, merged: PendingOrderSession): string {
  if (lang === 'urdu') {
    return [
      '📋 *براہِ کرم اپنے آرڈر کی تفصیلات کی تصدیق کریں:*',
      `• *پروڈکٹ:* ${merged.productName || merged.productSlug} x ${merged.quantity || 1}`,
      `• *مقام / شہر:* ${merged.city}`,
      `• *ڈیلیوری کا پتہ:* ${merged.address}`,
      `• *فون نمبر:* ${merged.phone}`,
      '',
      'کیا آپ کو یقین ہے کہ یہ آپ کا حتمی آرڈر ہے، یا آپ اس میں کوئی تبدیلی یا درستگی کرنا چاہتے ہیں؟',
      '• آرڈر مکمل کرنے کے لیے *confirm* یا *ہاں* لکھیں',
      '• کسی بھی تبدیلی کے لیے درست تفصیل بھیجیں',
      '• منسوخ کرنے کے لیے *cancel* لکھیں',
    ].join('\n');
  }

  if (lang === 'roman_urdu') {
    return [
      '📋 *Barah-e-karam apne order ki tafseelat confirm karein:*',
      `• *Product:* ${merged.productName || merged.productSlug} x ${merged.quantity || 1}`,
      `• *Location / City:* ${merged.city}`,
      `• *Delivery Address:* ${merged.address}`,
      `• *Phone Number:* ${merged.phone}`,
      '',
      'Kya aap ko yaqeen hai ke yeh aap ka final order hai, ya aap koi correction karna chahte hain?',
      '• Final karne ke liye *confirm* ya *haan* reply karein',
      '• Kisi bhi tabdeeli ke liye corrected details bhej dein',
      '• Cancel karne ke liye *cancel* reply karein',
    ].join('\n');
  }

  return [
    '📋 *Please review your order details:*',
    `• *Product:* ${merged.productName || merged.productSlug} x ${merged.quantity || 1}`,
    `• *Location / City:* ${merged.city}`,
    `• *Delivery Address:* ${merged.address}`,
    `• *Phone Number:* ${merged.phone}`,
    '',
    'Are you sure this is your final order, or would you like to make any correction?',
    '• Reply *confirm* or *yes* to place the order',
    '• Send any updated details if you want to make a correction',
    '• Reply *cancel* to exit',
  ].join('\n');
}

function formatOrderConfirmedReply(
  lang: ReplyLanguage,
  orderRes: {
    orderNumber?: string;
    productName?: string;
    qty?: number;
    totalPkr?: number;
    city?: string;
    trackingId?: string;
  },
  merged: PendingOrderSession
): string {
  const trackUrl = `${SITE_LINKS.tcsTracking.replace(/\/$/, '')}/?track=${encodeURIComponent(orderRes.trackingId || '')}`;
  if (lang === 'urdu') {
    return [
      '✅ *آرڈر کی تصدیق ہو گئی ہے!*',
      `• *آرڈر آئی ڈی:* ${orderRes.orderNumber}`,
      `• *پروڈکٹ:* ${orderRes.productName} x ${orderRes.qty}`,
      `• *کل رقم (بشمول TCS ڈیلیوری):* PKR ${Number(orderRes.totalPkr).toLocaleString()}`,
      `• *شہر:* ${orderRes.city}`,
      `• *پتہ:* ${merged.address}`,
      `• *فون:* ${merged.phone}`,
      `• *TCS ٹریکنگ آئی ڈی:* ${orderRes.trackingId}`,
      `• *لائیو ٹریکنگ:* ${trackUrl}`,
    ].join('\n');
  }

  if (lang === 'roman_urdu') {
    return [
      '✅ *Order Confirm Ho Gaya Hai!*',
      `• *Order ID:* ${orderRes.orderNumber}`,
      `• *Item:* ${orderRes.productName} x ${orderRes.qty}`,
      `• *Total (TCS delivery samet):* PKR ${Number(orderRes.totalPkr).toLocaleString()}`,
      `• *City:* ${orderRes.city}`,
      `• *Address:* ${merged.address}`,
      `• *Phone:* ${merged.phone}`,
      `• *TCS Tracking ID:* ${orderRes.trackingId}`,
      `• *Live Tracking:* ${trackUrl}`,
    ].join('\n');
  }

  return [
    '✅ *Order Confirmed!*',
    `• *Order ID:* ${orderRes.orderNumber}`,
    `• *Item:* ${orderRes.productName} x ${orderRes.qty}`,
    `• *Total (incl. TCS delivery):* PKR ${Number(orderRes.totalPkr).toLocaleString()}`,
    `• *City:* ${orderRes.city}`,
    `• *Address:* ${merged.address}`,
    `• *Phone:* ${merged.phone}`,
    `• *TCS Tracking ID:* ${orderRes.trackingId}`,
    `• *Live Tracking:* ${trackUrl}`,
  ].join('\n');
}

function formatOrderErrorReply(lang: ReplyLanguage, reason: string): string {
  if (lang === 'urdu') {
    return `⚠️ *آرڈر کی تصدیق نہیں ہو سکی:* ${reason}`;
  }
  if (lang === 'roman_urdu') {
    return `⚠️ *Order confirm nahi ho saka:* ${reason}`;
  }
  return `⚠️ *Unable to confirm order:* ${reason}`;
}

function formatHiringStatusLine(lang: ReplyLanguage, score: number): string {
  if (lang === 'urdu') {
    return `📄 *کیریئرز پورٹل اسٹیٹس:* آپ کی سی وی کی خودکار اسکریننگ مکمل ہو گئی ہے (AI میچ اسکور: *${score}/100*)۔ آپ کی درخواست ہائرنگ پائپ لائن میں درج کر لی گئی ہے۔\n🌐 *کیریئرز پورٹل:* ${SITE_LINKS.careers}`;
  }
  if (lang === 'roman_urdu') {
    return `📄 *Careers Portal Status:* Aap ki CV automatically screen ho gayi hai (AI Match Score: *${score}/100*). Aap ki application hamari hiring pipeline mein log kar di gayi hai!\n🌐 *Careers Portal:* ${SITE_LINKS.careers}`;
  }
  return `📄 *Careers Portal Status:* CV screened automatically (AI Match Score: *${score}/100*). Our hiring pipeline has logged your application!\n🌐 *Careers Portal:* ${SITE_LINKS.careers}`;
}

function getActiveOrderSession(key: string): PendingOrderSession | undefined {
  const session = pendingOrders.get(key);
  if (!session) return undefined;
  if (Date.now() - session.updatedAt > ORDER_SESSION_TTL_MS) {
    pendingOrders.delete(key);
    return undefined;
  }
  return session;
}

function isCancelCommand(text: string): boolean {
  const cleaned = text.trim().toLowerCase();
  return /^(cancel|exit|stop|quit|abort|nevermind|never mind|nahi|no thanks|choro|chor do|cancel order|کینسل|ختم)$/i.test(
    cleaned
  );
}

function isConfirmCommand(text: string): boolean {
  const cleaned = text.trim().toLowerCase();
  return /^(yes|y|yeah|yep|ok|okay|confirm|confirmed|final|proceed|place order|place it|sure|done|correct|looks good|all good|haan|han|hanji|ji|jee|theek|thik|theek hai|sahi|sahi hai|confirm hai|ہاں|جی|جی ہاں|ٹھیک ہے|کنفرم)$/i.test(
    cleaned
  );
}

async function resolveProductName(slug: string): Promise<string | undefined> {
  const { rows } = await query<{ name: string }>('SELECT name FROM products WHERE slug = $1', [slug]);
  return rows[0]?.name;
}

function recordSentMessageId(idMessage?: string): void {
  if (!idMessage) return;
  sentMessageIds.add(idMessage);
  if (sentMessageIds.size > 200) {
    const oldest = sentMessageIds.values().next().value;
    if (oldest) sentMessageIds.delete(oldest);
  }
}

function endpoint(method: string, suffix = ''): string {
  return `${API_URL}/waInstance${ID_INSTANCE}/${method}/${API_TOKEN}${suffix}`;
}

async function ensureWebhookSettings(): Promise<void> {
  if (webhookSettingsApplied || !API_TOKEN) return;
  try {
    const res = await fetch(endpoint('setSettings'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        incomingWebhook: 'yes',
        outgoingWebhook: 'yes',
        outgoingMessageWebhook: 'yes',
      }),
    });
    if (res.ok) {
      webhookSettingsApplied = true;
    } else {
      console.warn(`[WhatsApp] setSettings returned HTTP ${res.status}`);
    }
  } catch (err) {
    console.warn('[WhatsApp] setSettings failed:', err instanceof Error ? err.message : err);
  }
}

export async function refreshGreenApiState(force = false): Promise<typeof lastStatus> {
  if (!API_TOKEN) {
    lastStatus = { connected: false, stateInstance: 'missing_token', groupChatId: null };
    return lastStatus;
  }
  const now = Date.now();
  if (!force && now - lastStatusCheckedAt < 60000 && lastStatus.stateInstance !== 'initializing') {
    return lastStatus;
  }
  lastStatusCheckedAt = now;
  try {
    const stateRes = await fetch(endpoint('getStateInstance'));
    if (!stateRes.ok) {
      throw new Error(`HTTP ${stateRes.status}`);
    }
    const stateData = (await stateRes.json()) as { stateInstance?: string };
    const stateInstance = stateData.stateInstance || 'unknown';

    if (stateInstance === 'authorized') {
      await ensureWebhookSettings();
    }

    if (!cachedGroupChatId && stateInstance === 'authorized') {
      const chatsRes = await fetch(endpoint('getChats'));
      if (chatsRes.ok) {
        const chats = (await chatsRes.json()) as Array<{ id: string; name?: string }>;
        const match = chats.find((c) => (c.name || '').toLowerCase().includes(GROUP_NAME));
        if (match) {
          cachedGroupChatId = match.id;
        }
      }
    }

    lastStatus = {
      connected: stateInstance === 'authorized',
      stateInstance,
      groupChatId: cachedGroupChatId,
    };
  } catch (err) {
    lastStatus = {
      connected: false,
      stateInstance: 'unreachable',
      groupChatId: cachedGroupChatId,
      lastError: err instanceof Error ? err.message : 'Unknown error',
    };
  }
  return lastStatus;
}

export function getGreenApiStatus() {
  return lastStatus;
}

export async function sendWhatsAppMessage(chatId: string, message: string): Promise<{ sent: boolean; idMessage?: string; note?: string }> {
  let target = chatId && chatId.includes('@') ? chatId : cachedGroupChatId;
  if (!target && API_TOKEN) {
    await refreshGreenApiState(true);
    target = cachedGroupChatId;
  }
  if (!target || !API_TOKEN) {
    return {
      sent: false,
      note: 'Demo mode or group chatId not yet authorized on Green API; reply logged in database.',
    };
  }
  try {
    const res = await fetch(endpoint('sendMessage'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chatId: target, message }),
    });
    const rawText = await res.text();
    let data: { idMessage?: string } = {};
    try {
      data = JSON.parse(rawText) as { idMessage?: string };
    } catch {
      // Non-JSON error response
    }
    if (!res.ok) {
      console.error(`[WhatsApp] sendMessage failed (HTTP ${res.status}): ${rawText}`);
      return { sent: false, note: `HTTP ${res.status}: ${rawText}` };
    }
    if (data.idMessage) {
      recordSentMessageId(data.idMessage);
    }
    return { sent: true, idMessage: data.idMessage };
  } catch (err) {
    return { sent: false, note: err instanceof Error ? err.message : 'Send failed' };
  }
}

async function createAutomatedOrder(params: {
  productSlug: string;
  quantity: number;
  customerName: string;
  customerPhone: string;
  city: string;
  address: string;
}): Promise<{
  ok: boolean;
  orderNumber?: string;
  trackingId?: string;
  productName?: string;
  qty?: number;
  totalPkr?: number;
  city?: string;
  reason?: string;
}> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const prodRes = await client.query<{ id: number; name: string; price_pkr: number; stock: number }>(
      'SELECT id, name, price_pkr, stock FROM products WHERE slug = $1 FOR UPDATE',
      [params.productSlug]
    );
    if (prodRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return { ok: false, reason: 'Product not found in catalog.' };
    }
    const prod = prodRes.rows[0];
    const qty = Math.max(1, params.quantity || 1);
    if (prod.stock < qty) {
      await client.query('ROLLBACK');
      return {
        ok: false,
        productName: prod.name,
        reason: `Only ${prod.stock} unit(s) of *${prod.name}* currently in stock.`,
      };
    }

    await client.query('UPDATE products SET stock = stock - $1 WHERE id = $2', [qty, prod.id]);

    const destCity = params.city || 'Lahore';
    const subtotal = prod.price_pkr * qty;
    const deliveryFee = calculateDeliveryFee(destCity, 1.1);
    const total = subtotal + deliveryFee;
    const orderNumber = `NEON-${Math.floor(1000 + Math.random() * 9000)}`;
    const trackingId = `TCS-${Math.floor(1000000 + Math.random() * 8999999)}`;
    const resolvedItems = [{ productId: prod.id, name: prod.name, qty, price_pkr: prod.price_pkr }];

    const orderInsert = await client.query<{ id: number }>(
      `INSERT INTO orders (order_number, customer_name, customer_phone, city, address, items_json, subtotal_pkr, delivery_fee_pkr, total_pkr, status, source, tcs_tracking_id)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'Booked','WhatsApp',$10) RETURNING id`,
      [
        orderNumber,
        params.customerName || 'WhatsApp Buyer',
        params.customerPhone || '+92-300-0000000',
        destCity,
        params.address || `WhatsApp Group Order (${destCity})`,
        JSON.stringify(resolvedItems),
        subtotal,
        deliveryFee,
        total,
        trackingId,
      ]
    );
    const orderId = orderInsert.rows[0].id;

    const timeline = [
      { step: 'Booked', completed: true, location: 'NEON Warehouse, Lahore', timestamp: new Date().toLocaleTimeString() },
      { step: 'Picked Up', completed: false, location: 'TCS Express Hub, Lahore', timestamp: 'Pending' },
      { step: 'In Transit', completed: false, location: 'TCS Regional Sort Facility', timestamp: 'Pending' },
      { step: 'Out for Delivery', completed: false, location: `${destCity} Delivery Center`, timestamp: 'Pending' },
      { step: 'Delivered', completed: false, location: `${destCity} Recipient`, timestamp: 'Pending' },
    ];

    await client.query(
      `INSERT INTO tcs_shipments (tracking_id, order_id, recipient_name, destination_city, weight_kg, delivery_fee_pkr, status, timeline_json, estimated_delivery)
       VALUES ($1,$2,$3,$4,$5,$6,'Booked',$7,'Tomorrow by 6:00 PM PKT')`,
      [trackingId, orderId, params.customerName || 'WhatsApp Buyer', destCity, 1.2, deliveryFee, JSON.stringify(timeline)]
    );

    await client.query('COMMIT');
    return {
      ok: true,
      orderNumber,
      trackingId,
      productName: prod.name,
      qty,
      totalPkr: total,
      city: destCity,
    };
  } catch (err) {
    await client.query('ROLLBACK').catch(() => undefined);
    return { ok: false, reason: err instanceof Error ? err.message : 'Order creation failed' };
  } finally {
    client.release();
  }
}

async function processSingleNotification(): Promise<boolean> {
  if (!API_TOKEN) return false;
  const res = await fetch(endpoint('receiveNotification', '?receiveTimeout=5'));
  if (!res.ok) {
    console.error(`[WhatsApp] receiveNotification failed (HTTP ${res.status})`);
    throw new Error(`receiveNotification HTTP ${res.status}`);
  }
  const payload = (await res.json()) as {
    receiptId?: number;
    body?: {
      typeWebhook?: string;
      idMessage?: string;
      senderData?: { chatId?: string; sender?: string; senderName?: string; chatName?: string };
      messageData?: {
        typeMessage?: string;
        textMessageData?: { textMessage?: string };
        extendedTextMessageData?: { text?: string };
        fileMessageData?: { downloadUrl?: string; mimeType?: string; fileName?: string; caption?: string };
      };
    };
  } | null;

  if (!payload || !payload.receiptId) return false;

  // Acknowledge immediately so the queue is never blocked while Gemini responds
  await fetch(endpoint('deleteNotification', `/${payload.receiptId}`), {
    method: 'DELETE',
  }).catch(() => undefined);

  const startedAt = Date.now();
  const body = payload.body;
  const typeWebhook = body?.typeWebhook || '';
  const msgId = body?.idMessage;

  // Ignore bot's own API-sent messages and outgoingAPIMessageReceived to prevent loops
  if (typeWebhook === 'outgoingAPIMessageReceived' || (msgId && sentMessageIds.has(msgId))) {
    return true;
  }

  // Deduplicate by Green API idMessage so the same message is never processed twice
  if (markMessageProcessed(msgId)) {
    console.log(`[WhatsApp] Skipping duplicate notification for idMessage=${msgId} (${typeWebhook})`);
    return true;
  }
  if (msgId && !(await claimMessageOnce(`msg:${msgId}`))) {
    console.log(`[WhatsApp] Skipping cross-instance duplicate idMessage=${msgId} (${typeWebhook})`);
    return true;
  }

  const isSupportedWebhook = typeWebhook === 'incomingMessageReceived' || typeWebhook === 'outgoingMessageReceived';
  const chatId = body?.senderData?.chatId || '';
  const chatName = (body?.senderData?.chatName || '').toLowerCase();

  // Auto-capture target group chat ID if we spot it in live traffic
  if (!cachedGroupChatId && chatName.includes(GROUP_NAME)) {
    cachedGroupChatId = chatId;
    lastStatus.groupChatId = chatId;
  }

  const isTargetGroup = !cachedGroupChatId || chatId === cachedGroupChatId || chatName.includes(GROUP_NAME);

  if (isSupportedWebhook && isTargetGroup && body?.messageData) {
    const senderName = body.senderData?.senderName || 'WhatsApp User';
    const typeMessage = body.messageData.typeMessage || 'textMessage';
    const initialText =
      body.messageData.textMessageData?.textMessage ||
      body.messageData.extendedTextMessageData?.text ||
      body.messageData.fileMessageData?.caption ||
      '';
    let rawText = initialText;
    let messageType = 'text';
    let audioBase64: string | undefined;
    let audioMimeType: string | undefined;
    let mediaUrl: string | undefined;
    let storageUploadPromise: Promise<string | undefined> | null = null;
    let hasDocument = false;
    let documentText = '';

    const downloadUrl = body.messageData.fileMessageData?.downloadUrl;
    const rawMimeType = body.messageData.fileMessageData?.mimeType || '';
    const cleanMimeType = rawMimeType.split(';')[0].trim();
    const isAudioMsg =
      typeMessage === 'audioMessage' ||
      typeMessage === 'pttMessage' ||
      cleanMimeType.startsWith('audio/');
    const fileName =
      body.messageData.fileMessageData?.fileName || (isAudioMsg ? 'voice-note.ogg' : 'attachment');

    if (!rawText.trim() && !downloadUrl) {
      return true;
    }

    const senderKeyEarly = body.senderData?.sender || senderName || chatId;
    const dedupeKey = `${chatId}|${senderKeyEarly}|${typeMessage}|${rawText.trim() || downloadUrl || ''}`;
    if (isDuplicateFingerprint(dedupeKey)) {
      console.log(`[WhatsApp] Skipping duplicate message within ${DUPLICATE_WINDOW_MS}ms from ${senderName}`);
      return true;
    }
    const bucketKey = `fp:${dedupeKey}|${Math.floor(Date.now() / 15000)}`;
    if (!(await claimMessageOnce(bucketKey))) {
      console.log(`[WhatsApp] Skipping cross-instance duplicate message from ${senderName}`);
      return true;
    }

    if (downloadUrl) {
      try {
        let mediaResp = await fetch(downloadUrl);
        if (!mediaResp.ok) {
          console.warn(`[WhatsApp] Media download HTTP ${mediaResp.status}, retrying once...`);
          mediaResp = await fetch(downloadUrl);
        }
        if (mediaResp.ok) {
          const buf = Buffer.from(await mediaResp.arrayBuffer());

          if (isAudioMsg) {
            messageType = 'audio';
            audioBase64 = buf.toString('base64');
            const lowerMime = cleanMimeType.toLowerCase();
            audioMimeType =
              !lowerMime.startsWith('audio/') || lowerMime === 'audio/oga' || lowerMime === 'audio/opus'
                ? 'audio/ogg'
                : lowerMime;
            rawText = rawText || `[Voice Note ${fileName}]`;
            console.log(`[WhatsApp] Downloaded voice note (${buf.length} bytes, mime=${audioMimeType})`);
          } else {
            messageType = 'document';
            hasDocument = true;
            documentText = buf.toString('utf8').replace(/[^\x20-\x7E\n]/g, ' ').slice(0, 2500);
            rawText = rawText || `[Document: ${fileName}]`;
          }

          // Upload to storage in parallel so S3 latency never delays the Gemini reply
          storageUploadPromise = saveUploadedFile(
            buf,
            fileName,
            isAudioMsg ? 'VM' : 'CVs',
            cleanMimeType || (isAudioMsg ? 'audio/ogg' : undefined)
          )
            .then((stored) => {
              console.log(
                `[Storage] Uploaded WhatsApp ${isAudioMsg ? 'voice note' : 'document'} to ${stored.storageProvider}: ${stored.key}`
              );
              return stored.url;
            })
            .catch((storageErr) => {
              console.error('[Storage] Upload failed (continuing with in-memory buffer):', storageErr);
              return undefined;
            });
        } else {
          console.error(`[WhatsApp] Media download failed with HTTP ${mediaResp.status} for ${fileName}`);
        }
      } catch (err) {
        console.error('[WhatsApp] Media download failed:', err);
      }
    }

    console.log(`[WhatsApp] Received (${typeWebhook}/${messageType}) from ${senderName} in ${chatId}: "${rawText.slice(0, 80)}"`);

    const senderKey = body.senderData?.sender || senderName || chatId;
    const sessionKey = getOrderSessionKey(chatId, senderKey);
    const activeOrder = getActiveOrderSession(sessionKey);
    const activeReview = getActiveReviewSession(sessionKey, chatId);
    const activeLangPref = getActiveLanguagePreference(sessionKey);

    // Fast-path: user explicitly cancelled an active order session
    if (activeOrder && !isAudioMsg && isCancelCommand(rawText)) {
      pendingOrders.delete(sessionKey);
      const cancelLang = detectFallbackLanguage(rawText, activeLangPref);
      const cancelReply = formatCancelReply(cancelLang);
      const sendResult = await sendWhatsAppMessage(chatId, cancelReply);
      console.log(`[WhatsApp] Order cancelled by ${senderName} in ${Date.now() - startedAt}ms (sent=${sendResult.sent})`);
      await query(
        `INSERT INTO whatsapp_messages (chat_id, sender_name, direction, message_type, raw_text, detected_intent, ai_draft_reply, status)
         VALUES ($1,$2,'inbound',$3,$4,'ORDER_CANCEL',$5,$6)`,
        [chatId || 'demo-group', senderName, messageType, rawText, cancelReply, sendResult.sent ? 'sent' : 'failed']
      );
      return true;
    }

    // Fast-path: user explicitly confirmed an awaiting-confirmation order session
    if (activeOrder?.awaitingConfirmation && !isAudioMsg && isConfirmCommand(rawText)) {
      pendingOrders.delete(sessionKey);
      const confirmLang = detectFallbackLanguage(rawText, activeLangPref);
      const orderRes = await createAutomatedOrder({
        productSlug: activeOrder.productSlug!,
        quantity: activeOrder.quantity || 1,
        customerName: senderName,
        customerPhone: activeOrder.phone!,
        city: activeOrder.city!,
        address: activeOrder.address!,
      });
      const confirmReply = orderRes.ok
        ? formatOrderConfirmedReply(confirmLang, orderRes, activeOrder)
        : formatOrderErrorReply(confirmLang, orderRes.reason || 'Order confirmation failed');
      const sendResult = await sendWhatsAppMessage(chatId, confirmReply);
      console.log(`[WhatsApp] Order confirmed by ${senderName} in ${Date.now() - startedAt}ms (sent=${sendResult.sent})`);
      await query(
        `INSERT INTO whatsapp_messages (chat_id, sender_name, direction, message_type, raw_text, detected_intent, ai_draft_reply, status)
         VALUES ($1,$2,'inbound',$3,$4,'ORDER_CONFIRM',$5,$6)`,
        [chatId || 'demo-group', senderName, messageType, rawText, confirmReply, sendResult.sent ? 'sent' : 'failed']
      );
      return true;
    }

    const analysis = await analyzeWhatsAppInput({
      senderName,
      text: isAudioMsg ? initialText : rawText,
      audioBase64,
      audioMimeType,
      hasDocument,
      documentText,
      pendingOrder: activeOrder,
      pendingReview: activeReview,
      preferredLanguage: activeLangPref,
    });

    const replyLang = analysis.replyLanguage || 'english';
    if (analysis.explicitLanguagePreference) {
      userLanguagePrefs.set(sessionKey, {
        language: analysis.explicitLanguagePreference,
        updatedAt: Date.now(),
      });
    } else if (activeLangPref && replyLang !== activeLangPref) {
      userLanguagePrefs.delete(sessionKey);
    }

    let finalReply = analysis.replyDraft;

    // Handle ORDER_CANCEL detected by Gemini
    if (analysis.intent === 'ORDER_CANCEL') {
      pendingOrders.delete(sessionKey);
      finalReply = analysis.replyDraft || formatCancelReply(replyLang);
    }

    // Stateful multi-turn order flow (asks for final confirmation once ALL required details are collected)
    const hasNewOrderFields = Boolean(
      analysis.extractedProductSlug ||
        analysis.extractedQuantity ||
        analysis.extractedCity ||
        analysis.extractedAddress ||
        analysis.extractedPhone
    );

    if (analysis.intent === 'ORDER_CONFIRM' && activeOrder?.awaitingConfirmation) {
      pendingOrders.delete(sessionKey);
      const orderRes = await createAutomatedOrder({
        productSlug: activeOrder.productSlug!,
        quantity: activeOrder.quantity || 1,
        customerName: senderName,
        customerPhone: activeOrder.phone!,
        city: activeOrder.city!,
        address: activeOrder.address!,
      });

      if (orderRes.ok) {
        finalReply = formatOrderConfirmedReply(replyLang, orderRes, activeOrder);
      } else if (orderRes.reason) {
        finalReply = formatOrderErrorReply(replyLang, orderRes.reason);
      }
    } else if (
      analysis.intent === 'PLACE_ORDER' ||
      (activeOrder && hasNewOrderFields && analysis.intent !== 'HIRING' && analysis.intent !== 'HIRING_NO_CV')
    ) {
      const mergedSlug = analysis.extractedProductSlug || activeOrder?.productSlug;
      let mergedName = activeOrder?.productName;
      if (analysis.extractedProductSlug && analysis.extractedProductSlug !== activeOrder?.productSlug) {
        mergedName = (await resolveProductName(analysis.extractedProductSlug)) || analysis.extractedProductSlug;
      } else if (mergedSlug && !mergedName) {
        mergedName = (await resolveProductName(mergedSlug)) || mergedSlug;
      }

      const merged: PendingOrderSession = {
        productSlug: mergedSlug,
        productName: mergedName,
        quantity: analysis.extractedQuantity || activeOrder?.quantity || 1,
        city: analysis.extractedCity || activeOrder?.city,
        address: analysis.extractedAddress || activeOrder?.address,
        phone: analysis.extractedPhone || activeOrder?.phone,
        awaitingConfirmation: false,
        updatedAt: Date.now(),
      };

      const missingKeys: Array<'product' | 'city' | 'address' | 'phone'> = [];
      if (!merged.productSlug) missingKeys.push('product');
      if (!merged.city) missingKeys.push('city');
      if (!merged.address) missingKeys.push('address');
      if (!merged.phone) missingKeys.push('phone');

      if (missingKeys.length > 0) {
        pendingOrders.set(sessionKey, merged);
        finalReply = formatMissingOrderReply(replyLang, merged, missingKeys);
      } else {
        merged.awaitingConfirmation = true;
        pendingOrders.set(sessionKey, merged);
        if (activeOrder?.awaitingConfirmation && !hasNewOrderFields && analysis.replyDraft) {
          finalReply = analysis.replyDraft;
        } else {
          finalReply = formatOrderConfirmationPrompt(replyLang, merged);
        }
      }
    }

    // Automated HIRING + CV evaluation -> Careers Portal (no admin approval needed)
    if (analysis.intent === 'HIRING') {
      const cvBody = documentText || analysis.transcript || rawText;
      const evalResult = await scoreCandidateCV({
        name: senderName,
        roleApplied: 'WhatsApp Applicant',
        cvText: cvBody,
      });
      await query(
        `INSERT INTO candidates (name, phone, email, role_applied, cv_url, cv_text, ai_score, ai_summary, ai_strengths_json, ai_gaps_json, stage)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'HIRING_REVIEW')`,
        [
          senderName,
          (body.senderData?.sender || chatId).replace(/@.*/, ''),
          'whatsapp-applicant@demo.pk',
          'WhatsApp Applicant',
          mediaUrl || null,
          cvBody,
          evalResult.score,
          evalResult.summary,
          JSON.stringify(evalResult.strengths),
          JSON.stringify(evalResult.gaps),
        ]
      );
      finalReply = [finalReply, '', formatHiringStatusLine(replyLang, evalResult.score)].join('\n');
    }

    // Order received positive feedback -> arm pending review session so we record their next reply
    if (analysis.intent === 'ORDER_RECEIVED_FEEDBACK') {
      const recent = await findRecentOrderProductForCustomer(senderName, analysis.extractedOrderNumber);
      const reviewSession: PendingReviewSession = {
        productId: recent.productId,
        productSlug: analysis.extractedProductSlug,
        productName: recent.productName,
        orderNumber: recent.orderNumber || analysis.extractedOrderNumber,
        updatedAt: Date.now(),
      };
      pendingReviews.set(sessionKey, reviewSession);
    }

    // Customer submitted a review & rating -> record in reviews table & update product rating
    if (analysis.intent === 'SUBMIT_REVIEW') {
      const ratingToSave = analysis.extractedRating ?? 5;
      const commentToSave = analysis.extractedReviewComment || analysis.transcript || rawText;
      const recorded = await recordWhatsAppReview({
        productId: activeReview?.productId,
        productSlug: analysis.extractedProductSlug || activeReview?.productSlug,
        orderNumber: analysis.extractedOrderNumber || activeReview?.orderNumber,
        customerName: senderName,
        rating: ratingToSave,
        comment: commentToSave,
      });
      pendingReviews.delete(sessionKey);
      pendingReviewsByChat.delete(chatId);
      pendingReviewsByChat.delete('neon-group');
      if (recorded.ok) {
        finalReply = [
          finalReply,
          '',
          formatReviewRecordedLine(replyLang, recorded.productName || 'NEON Product', recorded.rating),
        ].join('\n');
      }
    }

    const isManagerEscalation = analysis.intent === 'MANAGER_ESCALATION';

    // Only queue for admin when customer explicitly requests a manager/human; auto-reply to everything else
    let messageStatus: 'pending' | 'sent' | 'failed' = 'pending';
    if (isManagerEscalation) {
      console.log(
        `[WhatsApp] Escalated to admin queue in ${Date.now() - startedAt}ms (intent=${analysis.intent}, lang=${replyLang}, model=${analysis.modelUsed}) from ${chatId}`
      );
    } else {
      const sendResult = await sendWhatsAppMessage(chatId, finalReply);
      messageStatus = sendResult.sent ? 'sent' : 'failed';
      console.log(
        `[WhatsApp] Auto-replied in ${Date.now() - startedAt}ms (intent=${analysis.intent}, lang=${replyLang}, model=${analysis.modelUsed}, sent=${sendResult.sent}) to ${chatId}`
      );
    }

    if (storageUploadPromise) {
      mediaUrl = await storageUploadPromise;
    }

    await query(
      `INSERT INTO whatsapp_messages (chat_id, sender_name, direction, message_type, raw_text, transcript, media_url, detected_intent, ai_draft_reply, status)
       VALUES ($1,$2,'inbound',$3,$4,$5,$6,$7,$8,$9)`,
      [
        chatId || 'demo-group',
        senderName,
        messageType,
        rawText,
        analysis.transcript || null,
        mediaUrl || null,
        analysis.intent,
        finalReply,
        messageStatus,
      ]
    );

    const senderSlug = (senderName || 'user')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '') || 'user';
    const chatRecord = {
      chatId: chatId || 'demo-group',
      senderName,
      messageType,
      rawText,
      transcript: analysis.transcript || null,
      detectedIntent: analysis.intent,
      reply: finalReply,
      mediaUrl: mediaUrl || null,
      timestamp: new Date().toISOString(),
    };
    saveUploadedFile(
      Buffer.from(JSON.stringify(chatRecord, null, 2)),
      `chat_${senderSlug}.json`,
      'VM',
      'application/json'
    ).catch((err) => {
      console.error('[Storage] Failed to archive WhatsApp chat JSON:', err);
    });
  }
  return true;
}

export function startGreenApiPolling(): void {
  if (isPolling) return;
  isPolling = true;

  const pollLoop = async () => {
    await refreshGreenApiState(true).catch((err) =>
      console.error('[WhatsApp] Initial state refresh failed:', err)
    );
    while (isPolling) {
      if (!pollInFlight) {
        pollInFlight = true;
        try {
          const hadMessage = await processSingleNotification();
          if (!hadMessage) {
            await new Promise((r) => setTimeout(r, 250));
          }
        } catch (err) {
          console.error('[WhatsApp] Poll error:', err);
          await new Promise((r) => setTimeout(r, 1500));
        } finally {
          pollInFlight = false;
        }
      }
    }
  };

  pollLoop().catch(() => undefined);
}
