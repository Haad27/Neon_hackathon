import { GoogleGenAI } from '@google/genai';
import { query } from '../db/pool';

let cachedClient: GoogleGenAI | null = null;

function getClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;
  if (!cachedClient) {
    cachedClient = new GoogleGenAI({ apiKey });
  }
  return cachedClient;
}

// Fast, valid Gemini models: flash-lite first for fast text and multilingual audio (EN/UR/Roman UR)
const TEXT_MODELS = ['gemini-3.5-flash-lite', 'gemini-3.5-flash'];
const VOICE_MODELS = ['gemini-3.5-flash-lite', 'gemini-3.5-flash'];

export const SITE_LINKS = {
  storefront: process.env.STOREFRONT_URL || 'https://neon-ecommerce-phi.vercel.app/',
  tcsTracking: process.env.TCS_TRACKING_URL || 'https://tcs-service-beta.vercel.app/',
  careers: process.env.HIRING_URL || 'https://asaan-karobar-hiring.vercel.app/',
  attendance: process.env.ATTENDANCE_URL || 'https://asaan-karobar-attendance.vercel.app/',
};

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms);
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

async function getLiveCatalog(): Promise<{ products: ProductCatalogRow[]; categories: string[]; compactSummary: string }> {
  // Always query live from the same PostgreSQL database used by the website and admin dashboard
  const { rows: products } = await query<ProductCatalogRow>(
    'SELECT id, slug, name, category, tagline, description, price_pkr, stock, rating, specs_json FROM products ORDER BY rating DESC, id ASC'
  );
  const categories = Array.from(new Set(products.map((p) => p.category).filter(Boolean)));
  const compactSummary = products
    .map(
      (p) =>
        `${p.name} | slug:${p.slug} | cat:${p.category} | PKR ${Number(p.price_pkr).toLocaleString()} | stock:${Number(p.stock)} | ${p.rating}★`
    )
    .join('\n');
  return { products, categories, compactSummary };
}

const SEARCH_STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'you', 'your', 'have', 'has', 'are', 'was', 'were', 'this', 'that',
  'what', 'which', 'how', 'much', 'many', 'price', 'stock', 'available', 'availability', 'buy',
  'order', 'want', 'need', 'please', 'tell', 'show', 'give', 'details', 'about', 'from', 'into',
  'kya', 'hai', 'hain', 'mujhe', 'mera', 'meri', 'chahiye', 'batao', 'bataen', 'kitne', 'kitna',
  'milega', 'milta', 'karna', 'karo', 'bhai', 'apke', 'paas', 'mein', 'ka', 'ki', 'ke', 'ko', 'se',
]);

function findMatchingProducts(queryText: string, products: ProductCatalogRow[], limit = 12): ProductCatalogRow[] {
  const cleaned = queryText.toLowerCase().replace(/[^a-z0-9\u0600-\u06FF\s-]/g, ' ');
  const tokens = cleaned
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 3 && !SEARCH_STOP_WORDS.has(t));

  if (tokens.length === 0) return [];

  const scored = products
    .map((p) => {
      const nameLower = p.name.toLowerCase();
      const slugLower = p.slug.toLowerCase();
      const catLower = (p.category || '').toLowerCase();
      const bodyLower = `${p.tagline || ''} ${p.description || ''}`.toLowerCase();
      let score = 0;
      for (const tok of tokens) {
        if (nameLower.includes(tok)) score += 6;
        else if (slugLower.includes(tok)) score += 5;
        else if (catLower.includes(tok)) score += 3;
        else if (bodyLower.includes(tok)) score += 2;
      }
      return { product: p, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || Number(b.product.rating) - Number(a.product.rating));

  return scored.slice(0, limit).map((x) => x.product);
}

function formatDetailedMatches(matches: ProductCatalogRow[]): string {
  if (matches.length === 0) return 'None (check full catalog below)';
  return matches
    .map((p) => {
      const specs = formatSpecs(p.specs_json);
      return [
        `- Exact Name: ${p.name}`,
        `  Slug: ${p.slug} | Category: ${p.category}`,
        `  Price: PKR ${Number(p.price_pkr).toLocaleString()} | EXACT LIVE STOCK: ${Number(p.stock)} in stock | Rating: ${p.rating}★`,
        `  Description: ${p.tagline ? `${p.tagline}. ` : ''}${(p.description || '').slice(0, 180)}`,
        specs ? `  Specs: ${specs}` : '',
      ]
        .filter(Boolean)
        .join('\n');
    })
    .join('\n');
}

async function transcribeVoiceNote(
  audioBase64: string,
  audioMimeType: string
): Promise<{ transcript: string; spokenLanguage: ReplyLanguage; explicitLanguagePreference?: ReplyLanguage; modelUsed: string }> {
  const transcribePrompt = `
Listen carefully to this WhatsApp voice message. It may be spoken in English, Urdu, or a mix of Urdu and English (Roman Urdu / Hinglish).
1. Transcribe the exact spoken words accurately:
   - If spoken in English -> transcribe in English, spokenLanguage = "english".
   - If spoken purely in Urdu -> transcribe in natural Urdu script (اردو), spokenLanguage = "urdu".
   - If spoken in a mix of Urdu and English -> transcribe in natural Roman Urdu, spokenLanguage = "roman_urdu".
2. If the speaker explicitly asks to reply in a specific language (e.g. "reply in English", "Urdu mein batao", "Roman Urdu mein"), set "explicitLanguagePreference" to that language; otherwise null.

Return ONLY valid JSON (no markdown fences):
{
  "transcript": "exact transcription of what the user said",
  "spokenLanguage": "english | urdu | roman_urdu",
  "explicitLanguagePreference": "english | urdu | roman_urdu | null"
}
`;

  const contents = [
    {
      inlineData: {
        data: audioBase64,
        mimeType: audioMimeType,
      },
    },
    { text: transcribePrompt },
  ];

  const res = await generateWithFallback(VOICE_MODELS, contents, 30000);
  const cleaned = res.text.replace(/```json|```/g, '').trim();
  try {
    const parsed = JSON.parse(cleaned);
    const transcript = typeof parsed.transcript === 'string' ? parsed.transcript.trim() : '';
    if (!transcript) {
      throw new Error('Empty transcript returned by Gemini');
    }
    return {
      transcript,
      spokenLanguage: normalizeReplyLanguage(parsed.spokenLanguage),
      explicitLanguagePreference: parseOptionalLanguage(parsed.explicitLanguagePreference),
      modelUsed: res.modelUsed,
    };
  } catch {
    // If Gemini returned plain text instead of JSON, still use it as transcript
    const fallbackTranscript = cleaned.replace(/^["']|["']$/g, '').trim();
    if (!fallbackTranscript) {
      throw new Error('Failed to parse voice transcription');
    }
    return {
      transcript: fallbackTranscript,
      spokenLanguage: detectFallbackLanguage(fallbackTranscript),
      modelUsed: res.modelUsed,
    };
  }
}

async function generateWithFallback(
  models: string[],
  contents: unknown,
  timeoutMs = 10000
): Promise<{ text: string; modelUsed: string }> {
  const ai = getClient();
  if (!ai) {
    throw new Error('GEMINI_API_KEY is not configured');
  }

  let lastErr: unknown = null;
  for (const model of models) {
    try {
      const response = await withTimeout(
        ai.models.generateContent({
          model,
          contents: contents as never,
          config: {
            responseMimeType: 'application/json',
            temperature: 0.2,
          },
        }),
        timeoutMs,
        `Gemini(${model})`
      );
      const text = response.text?.trim() || '';
      if (text) {
        return { text, modelUsed: model };
      }
    } catch (err) {
      lastErr = err;
      console.warn(`[Gemini] ${model} failed:`, err instanceof Error ? err.message : err);
    }
  }
  throw lastErr ?? new Error('All Gemini models failed');
}

export type ReplyLanguage = 'english' | 'urdu' | 'roman_urdu';

export interface PendingOrderContext {
  productSlug?: string;
  productName?: string;
  quantity?: number;
  city?: string;
  address?: string;
  phone?: string;
  awaitingConfirmation?: boolean;
}

export interface PendingReviewContext {
  productId?: number;
  productSlug?: string;
  productName?: string;
  orderNumber?: string;
}

export interface WhatsAppAnalysis {
  transcript?: string;
  intent:
    | 'ORDER_INQUIRY'
    | 'PLACE_ORDER'
    | 'ORDER_CONFIRM'
    | 'ORDER_CANCEL'
    | 'ORDER_RECEIVED_FEEDBACK'
    | 'SUBMIT_REVIEW'
    | 'SUPPORT'
    | 'HIRING'
    | 'HIRING_NO_CV'
    | 'MANAGER_ESCALATION';
  replyLanguage: ReplyLanguage;
  explicitLanguagePreference?: ReplyLanguage;
  replyDraft: string;
  extractedProductSlug?: string;
  extractedQuantity?: number;
  extractedCity?: string;
  extractedAddress?: string;
  extractedPhone?: string;
  extractedRating?: number;
  extractedReviewComment?: string;
  extractedOrderNumber?: string;
  modelUsed: string;
}

function normalizeReplyLanguage(value: unknown): ReplyLanguage {
  if (typeof value !== 'string') return 'english';
  const v = value.trim().toLowerCase().replace(/[\s-]+/g, '_');
  if (v === 'urdu') return 'urdu';
  if (v === 'roman_urdu' || v === 'romanurdu') return 'roman_urdu';
  return 'english';
}

function parseOptionalLanguage(value: unknown): ReplyLanguage | undefined {
  if (typeof value !== 'string') return undefined;
  const v = value.trim().toLowerCase().replace(/[\s-]+/g, '_');
  if (v === 'english') return 'english';
  if (v === 'urdu') return 'urdu';
  if (v === 'roman_urdu' || v === 'romanurdu') return 'roman_urdu';
  return undefined;
}

export function detectFallbackLanguage(text: string, preferredLanguage?: ReplyLanguage): ReplyLanguage {
  const trimmed = text.trim();
  if (!trimmed) return preferredLanguage || 'english';

  // Priority 1: Explicit language request
  if (/(in english|english please|only english|english mein|انگریزی میں|انگلش میں)/i.test(trimmed)) {
    return 'english';
  }
  if (/(roman urdu)/i.test(trimmed)) {
    return 'roman_urdu';
  }
  if (/(in urdu|urdu please|only urdu|urdu mein|اردو میں)/i.test(trimmed)) {
    return 'urdu';
  }

  // Priority 2: Urdu script
  if (/[\u0600-\u06FF]/.test(trimmed)) {
    return 'urdu';
  }

  // Priority 3: Roman Urdu keywords
  if (
    /\b(kya|hai|hain|mujhe|mera|meri|chahiye|batao|bataen|bataiye|bhai|nahi|kitne|kitna|kharidna|bhej|dein|karna|karo|masla|kharab|naukri|kisam|milta|choro|shukriya|salam|assalam)\b/i.test(
      trimmed
    )
  ) {
    return 'roman_urdu';
  }

  // Default: Fully English (or active preference only for very short/ambiguous inputs)
  const isAmbiguousShort = /^[0-9+\-\s()]+$/.test(trimmed);
  if (isAmbiguousShort && preferredLanguage) {
    return preferredLanguage;
  }
  return 'english';
}

interface ProductCatalogRow {
  id: number;
  slug: string;
  name: string;
  category: string;
  tagline: string;
  description: string;
  price_pkr: number;
  stock: number;
  rating: number;
  specs_json: unknown;
}

function formatSpecs(specs: unknown): string {
  if (Array.isArray(specs)) {
    return specs
      .map((item) => (typeof item === 'string' ? item : JSON.stringify(item)))
      .slice(0, 6)
      .join(', ');
  }
  if (specs && typeof specs === 'object') {
    return Object.entries(specs as Record<string, unknown>)
      .map(([k, v]) => `${k}: ${String(v)}`)
      .slice(0, 6)
      .join(', ');
  }
  return '';
}

function buildFallbackReply(
  lower: string,
  products: ProductCatalogRow[],
  categories: string[]
): { intent: WhatsAppAnalysis['intent']; replyDraft: string; extractedProductSlug?: string } {
  const matchedProduct = products.find(
    (p) => lower.includes(p.name.toLowerCase()) || lower.includes(p.slug.toLowerCase())
  );

  const asksCategories = /(type|types|category|categories|kind|kinds|variety|kisam)/.test(lower);
  const asksAllProducts = /(all product|available product|what.*available|catalog|list|show.*product|products|items|kya kya|kya milta)/.test(
    lower
  );
  const isOrder = /(order|buy|kharidna|lena|book|bhej dein|chahiye)/.test(lower);
  const isComplaint = /(complaint|broken|damaged|issue|problem|refund|return|late|kharab|masla|delay)/.test(lower);

  if (matchedProduct && !isOrder) {
    const specs = formatSpecs(matchedProduct.specs_json);
    const lines = [
      `*${matchedProduct.name}* (${matchedProduct.category})`,
      matchedProduct.tagline,
      '',
      matchedProduct.description,
      specs ? `\n• *Key Specs:* ${specs}` : '',
      `• *Price:* PKR ${Number(matchedProduct.price_pkr).toLocaleString()}`,
      `• *Rating:* ${matchedProduct.rating}/5`,
      `• *Stock:* ${matchedProduct.stock > 0 ? `${matchedProduct.stock} units available` : 'Currently out of stock'}`,
      '',
      'To place an order, just reply with the quantity, your city, and delivery address!',
      '',
      `🌐 More details & order online: ${SITE_LINKS.storefront}`,
    ].filter((l) => l !== '');
    return {
      intent: 'ORDER_INQUIRY',
      replyDraft: lines.join('\n'),
      extractedProductSlug: matchedProduct.slug,
    };
  }

  if (asksCategories) {
    const catLines = categories.map((cat) => {
      const examples = products
        .filter((p) => p.category === cat)
        .slice(0, 3)
        .map((p) => p.name)
        .join(', ');
      return `• *${cat}* — ${examples}`;
    });
    return {
      intent: 'ORDER_INQUIRY',
      replyDraft: [
        'Here are the product categories available at *NEON Store*:',
        '',
        ...catLines,
        '',
        'Reply with any category or product name to see full specs and prices!',
      ].join('\n'),
    };
  }

  if (asksAllProducts) {
    const prodLines = products.map(
      (p) =>
        `• *${p.name}* (${p.category})\n  PKR ${Number(p.price_pkr).toLocaleString()} | ${
          p.stock > 0 ? `${p.stock} in stock` : 'Out of stock'
        }`
    );
    return {
      intent: 'ORDER_INQUIRY',
      replyDraft: [
        'Here are all products currently available at *NEON Store*:',
        '',
        ...prodLines,
        '',
        'Ask about any product name for full details, or send your quantity, city & address to order!',
      ].join('\n'),
    };
  }

  if (isOrder && matchedProduct) {
    return {
      intent: 'PLACE_ORDER',
      extractedProductSlug: matchedProduct.slug,
      replyDraft: `Great choice! Processing your order for *${matchedProduct.name}* now.`,
    };
  }

  if (isComplaint) {
    return {
      intent: 'SUPPORT',
      replyDraft: [
        'We are sorry to hear you are facing an issue! Our support team is here to help right away.',
        '',
        'Please share your *Order ID* (e.g. NEON-1234) and a brief note on what went wrong so we can resolve it, arrange a replacement, or track your TCS Express parcel immediately.',
      ].join('\n'),
    };
  }

  const topThree = products.slice(0, 3).map(
    (p) => `• *${p.name}* — PKR ${Number(p.price_pkr).toLocaleString()} (${p.stock > 0 ? 'In stock' : 'Out of stock'})`
  );
  return {
    intent: isOrder ? 'ORDER_INQUIRY' : 'SUPPORT',
    replyDraft: [
      'Hello! Welcome to *NEON Store*.',
      '',
      'Popular items right now:',
      ...topThree,
      '',
      'You can ask for all available products, product categories, specs for any item, order placement, order complaints/support, or send your CV to apply!',
      '',
      `🌐 Shop online: ${SITE_LINKS.storefront}`,
    ].join('\n'),
  };
}

export async function analyzeWhatsAppInput(params: {
  senderName: string;
  text?: string;
  audioBase64?: string;
  audioMimeType?: string;
  hasDocument?: boolean;
  documentText?: string;
  pendingOrder?: PendingOrderContext;
  pendingReview?: PendingReviewContext;
  preferredLanguage?: ReplyLanguage;
}): Promise<WhatsAppAnalysis> {
  const hasAudio = Boolean(params.audioBase64 && params.audioMimeType);
  let rawText = params.text || '';
  let voiceTranscript: string | undefined;
  let voiceSpokenLanguage: ReplyLanguage | undefined;
  let voiceExplicitLangPref: ReplyLanguage | undefined;

  // Step 1: For voice notes, run a fast dedicated transcription + language detection call first
  // so Urdu, English, and Roman Urdu audio is never bogged down by the full product catalog.
  if (hasAudio) {
    try {
      const voiceRes = await transcribeVoiceNote(params.audioBase64!, params.audioMimeType!);
      voiceTranscript = voiceRes.transcript;
      voiceSpokenLanguage = voiceRes.spokenLanguage;
      voiceExplicitLangPref = voiceRes.explicitLanguagePreference;
      rawText = rawText ? `${rawText}\n${voiceTranscript}` : voiceTranscript;
      console.log(
        `[Gemini] Voice transcribed (${voiceRes.modelUsed}, lang=${voiceSpokenLanguage}): "${voiceTranscript.slice(0, 100)}"`
      );
    } catch (voiceErr) {
      console.error(
        '[Gemini] Dedicated voice transcription failed, will retry inline:',
        voiceErr instanceof Error ? voiceErr.message : voiceErr
      );
    }
  }

  const { products, categories, compactSummary: catalogSummary } = await getLiveCatalog();
  const matchedProducts = findMatchingProducts(rawText, products, 12);
  const detailedMatchesBlock = formatDetailedMatches(matchedProducts);

  const pending = params.pendingOrder;
  const pendingReview = params.pendingReview;
  const effectivePreferredLang = voiceExplicitLangPref || voiceSpokenLanguage || params.preferredLanguage;
  const preferredLangHint = effectivePreferredLang
    ? `use the user's active language preference ("${effectivePreferredLang}")`
    : 'DEFAULT to FULLY English ("english")';

  const pendingBlock = pending
    ? `ACTIVE PENDING ORDER FOR THIS USER:
- Status: ${pending.awaitingConfirmation ? 'AWAITING FINAL USER CONFIRMATION' : 'COLLECTING DETAILS'}
- Product: ${pending.productName || pending.productSlug || 'Not selected yet'} (slug: ${pending.productSlug || 'none'})
- Quantity: ${pending.quantity || 1}
- City: ${pending.city || 'MISSING'}
- Delivery Address: ${pending.address || 'MISSING'}
- Phone Number: ${pending.phone || 'MISSING'}
${
  pending.awaitingConfirmation
    ? 'IMPORTANT: All details are collected and we are waiting for final confirmation. If the user confirms (e.g. "yes", "confirm", "ok", "haan", "ji", "final", "place order", "جی", "ہاں"), classify intent as "ORDER_CONFIRM". If the user provides any corrected/updated field (product, quantity, city, address, phone) or asks to change a detail, classify intent as "PLACE_ORDER" and extract only the updated fields. If the user says cancel/exit/stop/nevermind/nahi/choro/کینسل, classify intent as "ORDER_CANCEL".'
    : 'IMPORTANT: If the user is providing any of the MISSING details (city, address, phone, quantity, or product), classify intent as "PLACE_ORDER" and extract those fields. If the user says cancel/exit/stop/nevermind/nahi/choro/کینسل, classify intent as "ORDER_CANCEL".'
}`
    : 'ACTIVE PENDING ORDER FOR THIS USER: None';

  const pendingReviewBlock = pendingReview
    ? `ACTIVE PENDING REVIEW REQUEST FOR THIS USER:
- Product: ${pendingReview.productName || pendingReview.productSlug || 'Recent Order'}
- Order Number: ${pendingReview.orderNumber || 'Recent'}
IMPORTANT: We recently asked this user for a review and rating (1-5). If they reply with a star rating (1 to 5) and/or review feedback, classify intent as "SUBMIT_REVIEW" and extract "extractedRating" (integer 1-5) and "extractedReviewComment".`
    : 'ACTIVE PENDING REVIEW REQUEST FOR THIS USER: None';

  const prompt = `
You are the automated WhatsApp assistant for NEON Store. You reply directly to "${params.senderName}".

LANGUAGE RULES (STRICT — HIGHEST PRIORITY):
- DEFAULT LANGUAGE IS FULLY ENGLISH. Unless one of the rules below applies, ALWAYS reply 100% in standard English (no Urdu words, no "Assalam o Alaikum", no Roman Urdu).
- Priority 1 — EXPLICIT LANGUAGE REQUEST (in text OR voice message):
  • If the user asks you to reply/answer/speak in English (e.g. "reply in English", "answer in English", "English mein batao", "انگریزی میں جواب دیں") -> reply FULLY in English (replyLanguage = "english", explicitLanguagePreference = "english").
  • If the user asks you to reply/answer/speak in Urdu (e.g. "reply in Urdu", "answer in Urdu", "Urdu mein jawab do", "اردو میں بتائیں") -> reply in natural Urdu script (اردو) (replyLanguage = "urdu", explicitLanguagePreference = "urdu").
  • If the user asks you to reply/answer/speak in Roman Urdu -> reply in natural Roman Urdu (replyLanguage = "roman_urdu", explicitLanguagePreference = "roman_urdu").
- Priority 2 — VOICE MESSAGE (VM) LANGUAGE DETECTION (when "Has voice note: YES"):
  • Listen carefully to the spoken language in the attached audio (it may be English, Urdu, or a mix of Urdu and English).
  • If the voice message is spoken in English -> transcribe in English and reply FULLY in English (replyLanguage = "english").
  • If the voice message is spoken purely in Urdu -> transcribe in Urdu script (اردو) and reply in natural Urdu script (اردو) (replyLanguage = "urdu").
  • If the voice message is spoken in a mix of Urdu and English -> transcribe naturally (Roman Urdu / mixed) and reply in natural Roman Urdu / Urdu+English mix (replyLanguage = "roman_urdu").
  • If the voice message is unclear, noisy, or ambiguous -> DEFAULT to FULLY English (replyLanguage = "english").
  • If the speaker in the voice message explicitly requests a specific reply language (e.g. speaking Urdu but asking for English, or speaking English but asking for Urdu), Priority 1 overrides the spoken language.
- Priority 3 — TEXT MESSAGE LANGUAGE DETECTION (when "Has voice note: NO"):
  • Written in Urdu script (اردو) -> reply in natural Urdu script (اردو) (replyLanguage = "urdu").
  • Written in Roman Urdu (Urdu written in Latin script, e.g. "price kya hai", "mujhe order karna hai") -> reply in natural Roman Urdu (replyLanguage = "roman_urdu").
  • Written in English -> reply FULLY in English (replyLanguage = "english").
  • Ambiguous, numbers-only, city/address/phone-only, or product-name-only input -> ${preferredLangHint}.
- NEVER mix Urdu or Roman Urdu words into an English reply. When replyLanguage is "english", the entire replyDraft MUST be 100% English.

TONE & PRECISION RULES (STRICT):
- Be concise, professional, and strictly ON-TOPIC.
- Answer ONLY what the user asked. Do NOT add extra filler, unnecessary commentary, or unsolicited promotions.
- If a voice note is attached, transcribe it into "transcript" and respond directly to it.

CUSTOMER vs JOB APPLICANT (CV):
- If the user is applying for a job/vacancy/internship/naukri/جاب/نوکری:
  • With a CV/document or detailed experience -> intent = "HIRING". Briefly confirm receipt for Careers Portal screening.
  • Without a CV -> intent = "HIRING_NO_CV". Briefly ask them to send their PDF/text CV here.

CUSTOMER INTENTS:
1. Available products -> list available products with category, PKR price, and stock.
2. Product types/categories -> list all ${categories.length} categories (${categories.join(', ')}) with products in each.
3. Specific product / Availability check ("is X available?", "do you have X?", or asking for details about a product) -> ALWAYS check the live Catalog above and answer dynamically with the exact stock status (in stock count or out of stock), PKR price, tagline, and key specs/description (or suggest the closest matching items if not found), and ALWAYS include the website link (${SITE_LINKS.storefront}) at the end for more details.
4. Order placement ("PLACE_ORDER"):
   - Extract "extractedProductSlug" (exact slug from catalog), "extractedQuantity", "extractedCity", "extractedAddress", "extractedPhone".
   - NEVER say "Order Confirmed" in "replyDraft" — our backend first asks the user for final confirmation and only confirms the order after the user explicitly confirms.
   - If any required detail is missing, keep "replyDraft" brief and ask ONLY for the missing details, noting they can reply "cancel" to exit.
5. Final Order Confirmation ("ORDER_CONFIRM") -> ONLY when there is an active pending order in AWAITING FINAL USER CONFIRMATION status and the user explicitly confirms it. Briefly acknowledge (the backend will send the official confirmation and tracking ID).
6. Cancel/Exit an order ("ORDER_CANCEL") -> briefly confirm the order was cancelled.
7. Complaints / tracking / returns / general questions ("SUPPORT") -> give a direct, professional, helpful answer.
8. Explicit Manager / Human Request ("MANAGER_ESCALATION") -> ONLY when the user explicitly asks to speak to a manager, owner, admin, or human (e.g. "manager se baat karni hai", "talk to a manager", "speak to human/admin"). Draft a brief, polite reply letting them know a manager will assist them shortly.
9. Order Received / Positive Feedback ("ORDER_RECEIVED_FEEDBACK") -> When the user says they received their order and it was good/great/amazing (e.g. "I received the order and it was very good", "order mil gaya bohat acha tha") WITHOUT providing a 1-5 rating yet. Thank them warmly and ask them to share a rating (1 to 5 stars) and a short review so we can record it.
10. Submit Review & Rating ("SUBMIT_REVIEW") -> When the user provides a rating (1 to 5 stars, e.g. "5/5", "5 stars", "4 out of 5") and/or a product review (either directly or in reply to our review request). Extract "extractedRating" (integer 1-5), "extractedReviewComment" (their review text), "extractedProductSlug" (if a product is mentioned), and "extractedOrderNumber" (e.g. "NEON-1234" if mentioned). Thank them warmly and confirm their review and rating have been recorded.

WHATSAPP FORMATTING:
- Short, clean, scannable lines. Use "• " for bullets and *bold* for product names/labels. Format prices as "PKR 184,999".
- Never include code blocks, raw JSON, or internal slugs in "replyDraft".

OFFICIAL NEON STORE WEBSITE LINKS:
- Online Storefront / Website: ${SITE_LINKS.storefront}
- TCS Express Order Tracking: ${SITE_LINKS.tcsTracking}
- Careers & Hiring Portal: ${SITE_LINKS.careers}
- Staff Attendance Kiosk: ${SITE_LINKS.attendance}
Share the relevant official URL above whenever the user asks for our website, online store, order tracking link, careers/hiring portal, or staff attendance portal. Never invent or use outdated URLs.

STOCK & DATA ACCURACY (STRICT — ZERO HALLUCINATION):
- Every product's name, PKR price, rating, and stock count comes LIVE from our Neon PostgreSQL database (the exact same database used by our Website and Admin Dashboard).
- ALWAYS copy the EXACT product name, EXACT PKR price, EXACT rating, and EXACT stock count verbatim from the live database records below.
- NEVER mix up, guess, round, or copy a stock number from one product to another similar product (for example, if one item has 55 in stock and another has 5 in stock, report 55 for the first and 5 for the second).

${pendingBlock}

${pendingReviewBlock}

EXACT LIVE DATABASE MATCHES FOR THIS QUERY (AUTHORITATIVE — USE THESE EXACT NAMES, PRICES, AND STOCK COUNTS):
${detailedMatchesBlock}

Categories: ${categories.join(', ')}
Full Live Catalog:
${catalogSummary}

Message text: "${rawText}"
Has voice note: ${hasAudio ? (voiceTranscript ? `YES (already transcribed above in Message text; detected spoken language: ${voiceSpokenLanguage || 'english'})` : 'YES (listen to attached audio)') : 'NO'}
Has CV/Document: ${params.hasDocument ? 'YES' : 'NO'}
Document snippet: "${(params.documentText || '').slice(0, 600)}"

Return ONLY valid JSON (no markdown fences):
{
  "transcript": "clean transcript if voice note was attached, else null",
  "replyLanguage": "english | urdu | roman_urdu",
  "explicitLanguagePreference": "english | urdu | roman_urdu | null",
  "intent": "PLACE_ORDER | ORDER_CONFIRM | ORDER_CANCEL | ORDER_INQUIRY | ORDER_RECEIVED_FEEDBACK | SUBMIT_REVIEW | SUPPORT | HIRING | HIRING_NO_CV | MANAGER_ESCALATION",
  "replyDraft": "...",
  "extractedProductSlug": "exact slug or null",
  "extractedQuantity": 1,
  "extractedCity": "city or null",
  "extractedAddress": "delivery address or null",
  "extractedPhone": "phone number or null",
  "extractedRating": null,
  "extractedReviewComment": "review text or null",
  "extractedOrderNumber": "NEON-XXXX or null"
}
`;

  try {
    const attachAudioInline = hasAudio && !voiceTranscript;
    const contents = attachAudioInline
      ? [
          {
            inlineData: {
              data: params.audioBase64!,
              mimeType: params.audioMimeType!,
            },
          },
          { text: prompt },
        ]
      : prompt;

    const res = await generateWithFallback(
      attachAudioInline ? VOICE_MODELS : TEXT_MODELS,
      contents,
      attachAudioInline ? 35000 : 25000
    );
    const cleaned = res.text.replace(/```json|```/g, '').trim();
    const parsed = JSON.parse(cleaned);
    const explicitLanguagePreference =
      voiceExplicitLangPref || parseOptionalLanguage(parsed.explicitLanguagePreference);
    const replyLanguage =
      explicitLanguagePreference ||
      (hasAudio && voiceSpokenLanguage ? voiceSpokenLanguage : normalizeReplyLanguage(parsed.replyLanguage));
    const parsedRating =
      parsed.extractedRating !== null && parsed.extractedRating !== undefined && parsed.extractedRating !== ''
        ? Math.min(5, Math.max(1, Math.round(Number(parsed.extractedRating))))
        : undefined;
    return {
      transcript: hasAudio ? voiceTranscript || parsed.transcript || rawText || '[Voice message]' : undefined,
      intent: parsed.intent || 'SUPPORT',
      replyLanguage,
      explicitLanguagePreference,
      replyDraft: parsed.replyDraft || 'How can I help you today?',
      extractedProductSlug: parsed.extractedProductSlug || undefined,
      extractedQuantity: parsed.extractedQuantity ? Number(parsed.extractedQuantity) : undefined,
      extractedCity: parsed.extractedCity || undefined,
      extractedAddress: parsed.extractedAddress || undefined,
      extractedPhone: parsed.extractedPhone || undefined,
      extractedRating: Number.isFinite(parsedRating) ? parsedRating : undefined,
      extractedReviewComment: parsed.extractedReviewComment || undefined,
      extractedOrderNumber: parsed.extractedOrderNumber || undefined,
      modelUsed: res.modelUsed,
    };
  } catch (err) {
    console.error('[Gemini] analyzeWhatsAppInput failed, using fallback:', err instanceof Error ? err.message : err);
    const fallbackLang = voiceExplicitLangPref || voiceSpokenLanguage || detectFallbackLanguage(rawText, params.preferredLanguage);
    const lower = (rawText + ' ' + (params.documentText || '')).toLowerCase();
    if (pending && /(cancel|exit|stop|nevermind|abort|nahi|choro|کینسل|ختم)/.test(lower)) {
      return {
        transcript: hasAudio ? rawText || '[Voice message]' : undefined,
        intent: 'ORDER_CANCEL',
        replyLanguage: fallbackLang,
        replyDraft: 'Order cancelled. Let me know if you need anything else.',
        modelUsed: 'fallback-rule-router',
      };
    }

    if (
      pending?.awaitingConfirmation &&
      /^(yes|y|ok|okay|confirm|confirmed|final|proceed|place order|done|sure|haan|han|ji|jee|theek|thik|sahi|ہاں|جی|کنفرم)\b/i.test(
        lower.trim()
      )
    ) {
      return {
        transcript: hasAudio ? rawText || '[Voice message]' : undefined,
        intent: 'ORDER_CONFIRM',
        replyLanguage: fallbackLang,
        replyDraft: 'Confirming your order now.',
        modelUsed: 'fallback-rule-router',
      };
    }

    const ratingMatch = lower.match(/\b([1-5])\s*(?:\/\s*5|out of 5|star|stars|★|⭐)\b/) || (pendingReview ? lower.match(/\b([1-5])\b/) : null);
    if (ratingMatch || (pendingReview && rawText.trim().length > 3)) {
      const rating = ratingMatch ? Number(ratingMatch[1]) : 5;
      return {
        transcript: hasAudio ? rawText || '[Voice message]' : undefined,
        intent: 'SUBMIT_REVIEW',
        replyLanguage: fallbackLang,
        replyDraft: 'Thank you so much for your review and rating! We have recorded your feedback.',
        extractedRating: rating,
        extractedReviewComment: rawText.trim(),
        modelUsed: 'fallback-rule-router',
      };
    }

    const isReceivedPositive =
      /(received|got|delivered|mil gaya|mil gya|pohanch)/.test(lower) &&
      /(order|parcel|package|product|item)/.test(lower) &&
      /(good|great|awesome|amazing|nice|excellent|love|loved|best|acha|achha|zabardast|behtreen)/.test(lower);
    if (isReceivedPositive) {
      return {
        transcript: hasAudio ? rawText || '[Voice message]' : undefined,
        intent: 'ORDER_RECEIVED_FEEDBACK',
        replyLanguage: fallbackLang,
        replyDraft:
          'We are so glad to hear you received your order and loved it! Please reply with your *rating (1–5 stars)* and a short *review* so we can record your feedback.',
        modelUsed: 'fallback-rule-router',
      };
    }

    const isHiring = /(job|cv|resume|hire|hiring|vacancy|intern|naukri|apply|نوکری|جاب|سی وی)/.test(lower);
    if (isHiring) {
      const hasCvBody = Boolean(params.hasDocument || (params.documentText && params.documentText.length > 80));
      return {
        transcript: hasAudio ? rawText || '[Voice message]' : undefined,
        intent: hasCvBody ? 'HIRING' : 'HIRING_NO_CV',
        replyLanguage: fallbackLang,
        replyDraft: hasCvBody
          ? 'Your CV has been received and forwarded to the *NEON Careers Portal* for automated screening.'
          : 'Please share your CV (PDF or text) here so our automated Careers Portal can review your profile.',
        modelUsed: 'fallback-rule-router',
      };
    }

    const fallback = buildFallbackReply(lower, products, categories);
    return {
      transcript: hasAudio ? rawText || '[Voice message]' : undefined,
      intent: fallback.intent,
      replyLanguage: fallbackLang,
      replyDraft: fallback.replyDraft,
      extractedProductSlug: fallback.extractedProductSlug,
      modelUsed: 'fallback-rule-router',
    };
  }
}

export async function scoreCandidateCV(params: {
  name: string;
  roleApplied: string;
  cvText: string;
}): Promise<{ score: number; summary: string; strengths: string[]; gaps: string[]; modelUsed: string }> {
  const prompt = `
You are an HR AI evaluator for NEON KarobarOS (a Pakistani tech e-commerce & logistics business).
Evaluate this candidate for "${params.roleApplied}":
Name: ${params.name}
CV Content:
${params.cvText.slice(0, 3000)}

Return ONLY valid JSON (no markdown fences):
{
  "score": 85,
  "summary": "2 sentence concise evaluation",
  "strengths": ["strength 1", "strength 2", "strength 3"],
  "gaps": ["gap 1"]
}
`;
  try {
    const res = await generateWithFallback(TEXT_MODELS, prompt);
    const cleaned = res.text.replace(/```json|```/g, '').trim();
    const parsed = JSON.parse(cleaned);
    return {
      score: Math.min(100, Math.max(30, Number(parsed.score) || 78)),
      summary: parsed.summary || 'Candidate evaluated by Gemini AI.',
      strengths: Array.isArray(parsed.strengths) ? parsed.strengths : ['Relevant experience'],
      gaps: Array.isArray(parsed.gaps) ? parsed.gaps : ['Needs NEON SOP onboarding'],
      modelUsed: res.modelUsed,
    };
  } catch {
    const lenScore = Math.min(92, Math.max(68, 65 + Math.floor(params.cvText.length / 45)));
    return {
      score: lenScore,
      summary: `${params.name} shows relevant background for ${params.roleApplied} based on submitted CV credentials.`,
      strengths: ['Communication & Operations Readiness', 'Digital Commerce Familiarity'],
      gaps: ['Complete 1-week NEON SOP & TCS Training'],
      modelUsed: 'fallback-cv-scorer',
    };
  }
}

export async function generateMarketingCampaignCopy(
  topProducts: Array<{ name: string; rating: number; price_pkr: number; tagline: string }>
): Promise<{ title: string; caption: string; hashtags: string; modelUsed: string }> {
  const list = topProducts
    .map((p, i) => `${i + 1}. ${p.name} (${p.rating}★, PKR ${p.price_pkr.toLocaleString()}) - ${p.tagline}`)
    .join('\n');

  const prompt = `
Create an engaging Instagram & Facebook marketing post for NEON Store (Meta-style tech gadget store in Pakistan) featuring these Top 3 highest-rated products:
${list}

Return ONLY valid JSON (no markdown fences):
{
  "title": "Short campaign title",
  "caption": "2-3 punchy sentences highlighting specs, ratings, and next-day TCS Express delivery across Pakistan",
  "hashtags": "#NEONStore #TechPakistan ..."
}
`;
  try {
    const res = await generateWithFallback(TEXT_MODELS, prompt);
    const cleaned = res.text.replace(/```json|```/g, '').trim();
    const parsed = JSON.parse(cleaned);
    return {
      title: parsed.title || '3-Day Top Rated Tech Showcase',
      caption: parsed.caption || `Featured Top 3 Tech Picks: ${topProducts.map((p) => p.name).join(', ')}.`,
      hashtags: parsed.hashtags || '#NEONStore #KarobarRedefined #TechPakistan',
      modelUsed: res.modelUsed,
    };
  } catch {
    return {
      title: '3-Day Top Rated Tech Showcase (Auto Cycle)',
      caption: `Meet Pakistan's top-rated hardware at NEON Store: ${topProducts
        .map((p) => `${p.name} (${p.rating}★)`)
        .join(' • ')}. Order online or via WhatsApp with live TCS Express tracking.`,
      hashtags: '#NEONStore #MetaStyleTech #KarobarRedefined #TCSExpress',
      modelUsed: 'fallback-copywriter',
    };
  }
}
