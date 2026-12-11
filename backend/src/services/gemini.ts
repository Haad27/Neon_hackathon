import { GoogleGenAI } from '@google/genai';
import { query } from '../db/pool';

function getClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;
  return new GoogleGenAI({ apiKey });
}

const TEXT_MODELS = ['gemini-2.5-flash-lite', 'gemini-3.5-flash-lite', 'gemini-3.1-flash-lite'];
const VOICE_MODELS = ['gemini-2.5-flash-lite', 'gemini-3.5-flash-lite', 'gemini-transcribe-1'];

async function generateWithFallback(
  models: string[],
  contents: unknown
): Promise<{ text: string; modelUsed: string }> {
  const ai = getClient();
  if (!ai) {
    throw new Error('GEMINI_API_KEY is not configured');
  }

  let lastErr: unknown = null;
  for (const model of models) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: contents as never,
      });
      const text = response.text?.trim() || '';
      if (text) {
        return { text, modelUsed: model };
      }
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr ?? new Error('All Gemini models failed');
}

export interface WhatsAppAnalysis {
  transcript?: string;
  intent: 'ORDER_INQUIRY' | 'PLACE_ORDER' | 'SUPPORT' | 'HIRING' | 'HIRING_NO_CV';
  replyDraft: string;
  extractedProductSlug?: string;
  extractedQuantity?: number;
  extractedCity?: string;
  modelUsed: string;
}

export async function analyzeWhatsAppInput(params: {
  senderName: string;
  text?: string;
  audioBase64?: string;
  audioMimeType?: string;
  hasDocument?: boolean;
  documentText?: string;
}): Promise<WhatsAppAnalysis> {
  const { rows: products } = await query<{
    slug: string;
    name: string;
    price_pkr: number;
    stock: number;
    rating: number;
  }>('SELECT slug, name, price_pkr, stock, rating FROM products ORDER BY rating DESC');

  const catalogSummary = products
    .map((p) => `- ${p.name} (slug: ${p.slug}) | PKR ${p.price_pkr} | Stock: ${p.stock} | Rating: ${p.rating}`)
    .join('\n');

  let transcript = params.text || '';
  let voiceModelUsed = '';

  if (params.audioBase64 && params.audioMimeType) {
    try {
      const voiceRes = await generateWithFallback(VOICE_MODELS, [
        {
          inlineData: {
            data: params.audioBase64,
            mimeType: params.audioMimeType,
          },
        },
        {
          text: 'Transcribe this voice message accurately. It may be in English, Urdu, or Roman Urdu. Output ONLY the clean transcript text.',
        },
      ]);
      transcript = voiceRes.text;
      voiceModelUsed = voiceRes.modelUsed;
    } catch {
      transcript = params.text || '[Voice message received — Urdu/English audio]';
    }
  }

  const prompt = `
You are the AI brain for NEON KarobarOS (a Meta-style tech store & SMB operations system in Pakistan).
Analyze the incoming WhatsApp message from "${params.senderName}".
The message may be in English, Urdu, or Roman Urdu.

Catalog:
${catalogSummary}

Message content: "${transcript}"
Has attached CV/Document: ${params.hasDocument ? 'YES' : 'NO'}
Document text snippet: "${(params.documentText || '').slice(0, 600)}"

Classify intent strictly as ONE of:
- PLACE_ORDER (explicitly wants to buy/order a product now)
- ORDER_INQUIRY (asking prices, stock, specs, or delivery info)
- SUPPORT (asking about existing order tracking, returns, complaints, warranty, or general store info)
- HIRING (applying for a job AND attached a CV or shared detailed CV/experience)
- HIRING_NO_CV (asking about a job/hiring/vacancy WITHOUT attaching a CV)

Respond ONLY as valid JSON (no markdown fences):
{
  "intent": "...",
  "replyDraft": "Friendly, concise reply matching customer language (English/Roman Urdu). If HIRING_NO_CV, politely ask them to attach their PDF/text CV so our AI Hiring Portal can review it. If ORDER_INQUIRY, quote exact PKR prices & stock from catalog.",
  "extractedProductSlug": "matching slug or null",
  "extractedQuantity": 1,
  "extractedCity": "city name if mentioned or null"
}
`;

  try {
    const res = await generateWithFallback(TEXT_MODELS, prompt);
    const cleaned = res.text.replace(/```json|```/g, '').trim();
    const parsed = JSON.parse(cleaned);
    return {
      transcript: params.audioBase64 ? transcript : undefined,
      intent: parsed.intent || 'SUPPORT',
      replyDraft: parsed.replyDraft || 'Thank you for contacting NEON Store! How can we assist you today?',
      extractedProductSlug: parsed.extractedProductSlug || undefined,
      extractedQuantity: Number(parsed.extractedQuantity) || 1,
      extractedCity: parsed.extractedCity || undefined,
      modelUsed: voiceModelUsed ? `${voiceModelUsed} -> ${res.modelUsed}` : res.modelUsed,
    };
  } catch {
    const lower = (transcript + ' ' + (params.documentText || '')).toLowerCase();
    const isHiring = /(job|cv|resume|hire|hiring|vacancy|intern|naukri|apply)/.test(lower);
    if (isHiring) {
      return {
        transcript: params.audioBase64 ? transcript : undefined,
        intent: params.hasDocument || (params.documentText && params.documentText.length > 80) ? 'HIRING' : 'HIRING_NO_CV',
        replyDraft:
          params.hasDocument
            ? 'Shukriya! Your CV has been received and forwarded to the NEON Careers AI Screening portal.'
            : 'Assalam o Alaikum! We are hiring across Operations, Support & Growth. Please send your CV (PDF or detailed text) here so our AI Hiring system can evaluate your profile.',
        modelUsed: 'fallback-rule-router',
      };
    }

    const isOrder = /(order|buy|kharidna|lena|book|bhej dein|chahiye)/.test(lower);
    return {
      transcript: params.audioBase64 ? transcript : undefined,
      intent: isOrder ? 'ORDER_INQUIRY' : 'SUPPORT',
      replyDraft:
        'Assalam o Alaikum! Welcome to NEON Store. Our top items include NEON Quest 4 Pro VR (PKR 184,999), Ray-Ban NEON AI Glasses (PKR 98,500), and MacBook Pro M4 Max (PKR 849,000). Let us know which product or order ID you need help with!',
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
