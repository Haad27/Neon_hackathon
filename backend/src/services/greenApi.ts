import { query } from '../db/pool';
import { analyzeWhatsAppInput, scoreCandidateCV } from './gemini';
import { saveUploadedFile } from './storage';

const API_URL = (process.env.GREEN_API_URL || 'https://7107.api.greenapi.com').replace(/\/$/, '');
const ID_INSTANCE = process.env.GREEN_ID_INSTANCE || '710722838870';
const API_TOKEN = process.env.GREEN_API_TOKEN || '';
const GROUP_NAME = (process.env.WHATSAPP_GROUP_NAME || 'Neon API Testing Group').toLowerCase();

let cachedGroupChatId: string | null = null;
let lastStatusCheckedAt = 0;
let lastStatus: { connected: boolean; stateInstance: string; groupChatId: string | null; lastError?: string } = {
  connected: false,
  stateInstance: 'initializing',
  groupChatId: null,
};
let isPolling = false;
let pollInFlight = false;

function endpoint(method: string, suffix = ''): string {
  return `${API_URL}/waInstance${ID_INSTANCE}/${method}/${API_TOKEN}${suffix}`;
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
  const target = chatId && chatId !== 'demo-group' ? chatId : cachedGroupChatId;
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
    const data = (await res.json()) as { idMessage?: string };
    return { sent: res.ok, idMessage: data.idMessage };
  } catch (err) {
    return { sent: false, note: err instanceof Error ? err.message : 'Send failed' };
  }
}

async function processSingleNotification(): Promise<void> {
  if (!API_TOKEN) return;
  const res = await fetch(endpoint('receiveNotification', '?receiveTimeout=5'));
  if (!res.ok) return;
  const payload = (await res.json()) as {
    receiptId?: number;
    body?: {
      typeWebhook?: string;
      senderData?: { chatId?: string; senderName?: string; chatName?: string };
      messageData?: {
        typeMessage?: string;
        textMessageData?: { textMessage?: string };
        extendedTextMessageData?: { text?: string };
        fileMessageData?: { downloadUrl?: string; mimeType?: string; fileName?: string; caption?: string };
      };
    };
  } | null;

  if (!payload || !payload.receiptId) return;

  try {
    const body = payload.body;
    const chatId = body?.senderData?.chatId || '';
    const chatName = (body?.senderData?.chatName || '').toLowerCase();

    // Auto-capture target group chat ID if we spot it in live traffic
    if (!cachedGroupChatId && chatName.includes(GROUP_NAME)) {
      cachedGroupChatId = chatId;
      lastStatus.groupChatId = chatId;
    }

    const isTargetGroup = !cachedGroupChatId || chatId === cachedGroupChatId || chatName.includes(GROUP_NAME);

    if (body?.typeWebhook === 'incomingMessageReceived' && isTargetGroup && body.messageData) {
      const senderName = body.senderData?.senderName || 'WhatsApp User';
      const typeMessage = body.messageData.typeMessage || 'textMessage';
      let rawText =
        body.messageData.textMessageData?.textMessage ||
        body.messageData.extendedTextMessageData?.text ||
        body.messageData.fileMessageData?.caption ||
        '';
      let messageType = 'text';
      let audioBase64: string | undefined;
      let audioMimeType: string | undefined;
      let mediaUrl: string | undefined;
      let hasDocument = false;
      let documentText = '';

      const downloadUrl = body.messageData.fileMessageData?.downloadUrl;
      const mimeType = body.messageData.fileMessageData?.mimeType || '';
      const fileName = body.messageData.fileMessageData?.fileName || 'attachment';

      if (downloadUrl) {
        try {
          const mediaResp = await fetch(downloadUrl);
          if (mediaResp.ok) {
            const buf = Buffer.from(await mediaResp.arrayBuffer());
            const stored = await saveUploadedFile(buf, fileName, typeMessage.includes('audio') ? 'voice' : 'cvs');
            mediaUrl = stored.url;

            if (typeMessage === 'audioMessage' || mimeType.startsWith('audio/')) {
              messageType = 'audio';
              audioBase64 = buf.toString('base64');
              audioMimeType = mimeType || 'audio/ogg';
              rawText = rawText || `[Voice Note ${fileName}]`;
            } else {
              messageType = 'document';
              hasDocument = true;
              documentText = buf.toString('utf8').replace(/[^\x20-\x7E\n]/g, ' ').slice(0, 2500);
              rawText = rawText || `[Document: ${fileName}]`;
            }
          }
        } catch {
          // Non-fatal media download failure
        }
      }

      const analysis = await analyzeWhatsAppInput({
        senderName,
        text: rawText,
        audioBase64,
        audioMimeType,
        hasDocument,
        documentText,
      });

      await query(
        `INSERT INTO whatsapp_messages (chat_id, sender_name, direction, message_type, raw_text, transcript, media_url, detected_intent, ai_draft_reply, status)
         VALUES ($1,$2,'inbound',$3,$4,$5,$6,$7,$8,'pending_approval')`,
        [
          chatId || 'demo-group',
          senderName,
          messageType,
          rawText,
          analysis.transcript || null,
          mediaUrl || null,
          analysis.intent,
          analysis.replyDraft,
        ]
      );

      // Route HIRING + CV directly into Careers Portal (Website 5)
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
            chatId.replace(/@.*/, ''),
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
      }
    }
  } finally {
    await fetch(endpoint('deleteNotification', `/${payload.receiptId}`), {
      method: 'DELETE',
    }).catch(() => undefined);
  }
}

export function startGreenApiPolling(): void {
  if (isPolling) return;
  isPolling = true;
  refreshGreenApiState(true).catch(() => undefined);
  setInterval(async () => {
    if (pollInFlight) return;
    pollInFlight = true;
    try {
      await processSingleNotification();
    } catch {
      // Ignore transient network/rate-limit errors
    } finally {
      pollInFlight = false;
    }
  }, 10000);
}
