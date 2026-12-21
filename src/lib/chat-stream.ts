/**
 * Chat streaming: prompt construction, the model fallback chain, and the SSE wire format.
 *
 * This lives in a lib rather than inside the messages route because regenerating a reply
 * needs exactly the same behaviour. Everything the route relied on is re-exported, and
 * `scripts/verify-ai-context.mjs` checks the prompt that actually reaches the model, so a
 * regression in this file fails that script rather than passing silently.
 */
import { db } from '@/lib/db';
import { logRouteError, logWarning } from '@/lib/logger';
import { sanitizeThaiTextLocal } from '@/lib/rust-engine';

/**
 * What a character says when every model in the chain has failed.
 *
 * These used to be seven chirpy assistant lines — "สวัสดีครับ! ดีใจมากที่ได้คุยด้วยนะ~ 😊" —
 * served regardless of who the character was, which broke the role completely at exactly
 * the moment the reader was most likely to notice. They are now written as stage direction
 * around the character's own name, holding the scene without claiming to know anything
 * about it, and they carry no emoji or assistant voice.
 *
 * A beat where a character goes quiet reads as a character going quiet. A cheerful stranger
 * introducing themselves does not.
 */
const MOCK_BEATS = [
  (name: string) => `*${name} เงียบไปครู่หนึ่ง สายตาไม่ละจากคุณ*\n\n"...พูดอีกทีสิ"`,
  (name: string) => `*${name} ขยับตัวเล็กน้อย เหมือนกำลังเลือกคำ*\n\n"เดี๋ยว... ให้ผมคิดก่อน"`,
  (name: string) => `*${name} ถอนหายใจเบาๆ แล้วหันมามองคุณ*\n\n"ตอนนี้ยังไม่อยากตอบ"`,
  (name: string) => `*${name} นิ่งไป ก่อนจะพยักหน้าช้าๆ*\n\n"...ว่าต่อ"`,
  (name: string) => `*บรรยากาศเงียบลง ${name} ยังอยู่ตรงนั้น ไม่ได้ไปไหน*`,
];

/** How many past turns are replayed to the model as context. */
export const HISTORY_TURNS = Number(process.env.AI_HISTORY_TURNS) || 20;

/**
 * Per-account ceiling on chat replies. Generous for a person typing, but it stops one
 * account from looping the endpoint and spending the whole shared daily AI quota.
 */
export const CHAT_LIMIT = Number(process.env.CHAT_RATE_LIMIT) || 30;
export const CHAT_WINDOW_MS = Number(process.env.CHAT_RATE_WINDOW_MS) || 60_000;

/**
 * The per-minute ceiling only stops bursts — a reply takes seconds, so sequential
 * requests never reach it. This daily cap is what actually keeps one account from
 * spending the platform's whole shared token budget for the day.
 */
export const CHAT_DAILY_LIMIT = Number(process.env.CHAT_DAILY_LIMIT) || 200;
export const DAY_MS = 24 * 60 * 60 * 1000;

/** The in-character fallback line, exported so a test can assert it holds the role. */
export function mockBeat(name: string): string {
  return MOCK_BEATS[Math.floor(Math.random() * MOCK_BEATS.length)](name);
}

export async function streamMockResponse(controller: ReadableStreamDefaultController, character: { name: string; personality: string }, userMessage: string): Promise<string> {
  const fullResponse = mockBeat(character.name);

  // Signal the UI that this reply came from the in-character fallback so it can offer a 1-click AI retry.
  controller.enqueue(new TextEncoder().encode(`data: ${JSON.stringify({ fallback: true })}\n\n`));

  // Stream word by word
  const words = fullResponse.split(' ');
  for (const word of words) {
    const chunk = `data: ${JSON.stringify({ content: word + ' ' })}\n\n`;
    controller.enqueue(new TextEncoder().encode(chunk));
    await new Promise(r => setTimeout(r, 80));
  }
  controller.enqueue(new TextEncoder().encode('data: [DONE]\n\n'));
  return fullResponse;
}

/**
 * Models to try, in order. Daily token quotas are per provider, so when the
 * primary provider is exhausted the next entry — deliberately a different
 * provider — keeps real AI replies flowing instead of dropping every user to the
 * mock streamer. See CLAUDE.md for the measured latency/quota trade-offs.
 */
export function modelChain(preferred?: string | null, preferDramatic = false, hasImage = false): string[] {
  const primary = process.env.AI_MODEL || 'gpt-4o-mini';
  const fallbacks = (process.env.AI_FALLBACK_MODELS || '')
    .split(',')
    .map(m => m.trim())
    .filter(Boolean);
  const chain = [...new Set([primary, ...fallbacks])];
  // When an image is attached, prioritize Gemini vision-capable models because
  // Deploy text-only models (DeepSeek/GLM) cannot inspect inline image pixels.
  if (hasImage) {
    const visionModels = chain.filter(m => /^(gemini|gemma)-/i.test(m));
    const others = chain.filter(m => !/^(gemini|gemma)-/i.test(m));
    if (preferred && visionModels.includes(preferred)) {
      return [preferred, ...visionModels.filter(m => m !== preferred), ...others];
    }
    if (visionModels.length > 0) {
      return [...visionModels, ...others];
    }
  }
  // A chat's chosen model goes first but keeps the rest of the chain behind it, so
  // picking a model never means losing the fallbacks when its quota runs out. The
  // value was validated against the same list when it was set.
  if (preferred && chain.includes(preferred)) {
    return [preferred, ...chain.filter(m => m !== preferred)];
  }
  // Route 18+/dramatic characters to DeepSeek V4.1 Flash first when configured so
  // nuanced roleplay scenes aren't prematurely cut off by stricter filters.
  if (preferDramatic && chain.includes('deepseek-ai/deepseek-v4.1-flash-1214')) {
    return [
      'deepseek-ai/deepseek-v4.1-flash-1214',
      ...chain.filter(m => m !== 'deepseek-ai/deepseek-v4.1-flash-1214'),
    ];
  }
  return chain;
}

export function hasAiCredentials(): boolean {
  return Boolean(
    process.env.GEMINI_API_KEY?.trim() ||
      process.env.DEPLOY_API_KEY?.trim() ||
      process.env.MODEL_API_KEY?.trim() ||
      process.env.META_API_KEY?.trim() ||
      process.env.OPENAI_API_KEY?.trim()
  );
}

export function isDeployModel(model: string): boolean {
  return /^(deepseek-ai|zai-org)\//i.test(model) && Boolean(process.env.DEPLOY_API_KEY?.trim());
}

export function isMetaResponsesModel(model: string): boolean {
  return /^muse-/i.test(model) && Boolean(process.env.MODEL_API_KEY?.trim() || process.env.META_API_KEY?.trim());
}

export function isGeminiNative(model: string, baseUrl: string): boolean {
  const normalizedBase = baseUrl.toLowerCase();
  if (normalizedBase.includes('generativelanguage.googleapis.com') && !normalizedBase.includes('/openai')) {
    return true;
  }
  if (process.env.GEMINI_API_KEY?.trim() && /^(gemini|gemma)-/i.test(model)) {
    return true;
  }
  return false;
}

export interface InlineImage {
  mimeType: string;
  base64: string;
}

type GeminiPart =
  | { text: string }
  | { inlineData: { mimeType: string; data: string } };

interface GeminiContent {
  role: 'user' | 'model';
  parts: GeminiPart[];
}

function toGeminiContents(
  messages: Array<{ role: string; content: string }>,
  userMessage: string,
  systemPrefix?: string,
  userImage?: InlineImage | null
): GeminiContent[] {
  const raw: Array<{ role: 'user' | 'model'; text: string }> = [
    ...messages
      .filter(m => m.content?.trim())
      .map(m => ({
        role: (m.role.toLowerCase() === 'user' ? 'user' : 'model') as 'user' | 'model',
        text: m.content,
      })),
    { role: 'user', text: userMessage },
  ];

  // Gemini requires alternating roles starting with 'user'
  const merged: GeminiContent[] = [];
  for (const item of raw) {
    if (merged.length === 0 && item.role === 'model') {
      merged.push({ role: 'user', parts: [{ text: '(เริ่มฉากสนทนา)' }] });
    }
    const prev = merged[merged.length - 1];
    if (prev && prev.role === item.role) {
      const firstText = prev.parts.find((p): p is { text: string } => 'text' in p);
      if (firstText) firstText.text += `\n\n${item.text}`;
      else prev.parts.push({ text: item.text });
    } else {
      merged.push({ role: item.role, parts: [{ text: item.text }] });
    }
  }

  if (systemPrefix && merged.length > 0 && merged[0].role === 'user') {
    const firstText = merged[0].parts.find((p): p is { text: string } => 'text' in p);
    if (firstText) {
      firstText.text = `[คำสั่งบทบาท]\n${systemPrefix}\n\n---\n${firstText.text}`;
    }
  }

  // Attach user's uploaded/pasted image directly to the final user turn for multimodal vision.
  if (userImage && merged.length > 0) {
    const last = merged[merged.length - 1];
    if (last.role === 'user') {
      last.parts.unshift({
        inlineData: {
          mimeType: userImage.mimeType,
          data: userImage.base64,
        },
      });
    }
  }
  return merged;
}

const GEMINI_SAFETY_SETTINGS = [
  { category: 'HARM_CATEGORY_HARASSMENT', threshold: 'BLOCK_ONLY_HIGH' },
  { category: 'HARM_CATEGORY_HATE_SPEECH', threshold: 'BLOCK_ONLY_HIGH' },
  { category: 'HARM_CATEGORY_SEXUALLY_EXPLICIT', threshold: 'BLOCK_ONLY_HIGH' },
  { category: 'HARM_CATEGORY_DANGEROUS_CONTENT', threshold: 'BLOCK_ONLY_HIGH' },
];

/**
 * Start an upstream completion, throwing unless it is a usable stream. Opening is
 * kept separate from reading so a quota rejection — which arrives as JSON before
 * any token — can be retried on another model without the client having seen
 * half an answer.
 */
export async function openUpstream(
  model: string,
  systemPrompt: string,
  messages: Array<{ role: string; content: string }>,
  userMessage: string,
  userImage?: InlineImage | null
): Promise<Response & { body: ReadableStream<Uint8Array> }> {
  const baseUrl = (process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1').replace(/\/+$/, '');
  const maxTokens = Number(process.env.AI_MAX_TOKENS) || 800;

  if (isDeployModel(model)) {
    const apiKey = process.env.DEPLOY_API_KEY?.trim();
    const deployBase = (process.env.DEPLOY_BASE_URL || 'https://api.deploy.com/api/v1').replace(/\/+$/, '');
    const response = await fetch(`${deployBase}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model,
        stream: true,
        // Deploy models emit reasoning_content before content, so reserve extra headroom.
        max_tokens: Math.max(maxTokens, 1600),
        temperature: 0.8,
        messages: [
          { role: 'system', content: systemPrompt },
          ...messages.map(m => ({ role: m.role.toLowerCase() === 'user' ? 'user' : 'assistant', content: m.content })),
          {
          role: 'user',
          content: userImage
            ? [
                { type: 'text', text: userMessage },
                { type: 'image_url', image_url: { url: `data:${userImage.mimeType};base64,${userImage.base64}` } },
              ]
            : userMessage,
        },
        ],
      }),
    });

    if (!response.ok || !response.body) {
      const detail = await response.text().catch(() => '');
      throw new Error(`Deploy upstream ${response.status} for ${model}: ${detail.slice(0, 200)}`);
    }
    return response as Response & { body: ReadableStream<Uint8Array> };
  }

  if (isMetaResponsesModel(model)) {
    const apiKey = process.env.MODEL_API_KEY?.trim() || process.env.META_API_KEY?.trim();
    const metaBase = (process.env.META_AI_BASE_URL || 'https://api.meta.ai/v1').replace(/\/+$/, '');
    const inputItems = [
      ...messages
        .filter(m => m.content?.trim())
        .map(m => ({
          role: m.role.toLowerCase() === 'user' ? 'user' : 'assistant',
          content: [{ type: m.role.toLowerCase() === 'user' ? 'input_text' : 'output_text', text: m.content }],
        })),
      { role: 'user', content: [{ type: 'input_text', text: userMessage }] },
    ];

    const response = await fetch(`${metaBase}/responses`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model,
        instructions: systemPrompt,
        input: inputItems,
        max_output_tokens: maxTokens,
        stream: true,
      }),
    });

    if (!response.ok || !response.body) {
      const detail = await response.text().catch(() => '');
      throw new Error(`Meta AI upstream ${response.status} for ${model}: ${detail.slice(0, 200)}`);
    }
    return response as Response & { body: ReadableStream<Uint8Array> };
  }

  if (isGeminiNative(model, baseUrl)) {
    const apiKey = process.env.GEMINI_API_KEY?.trim() || process.env.OPENAI_API_KEY?.trim();
    const isGemma = /^gemma-/i.test(model);
    const geminiBase = baseUrl.includes('generativelanguage.googleapis.com')
      ? baseUrl.replace(/\/openai.*$/i, '')
      : 'https://generativelanguage.googleapis.com/v1beta';

    const payload: Record<string, unknown> = {
      contents: toGeminiContents(messages, userMessage, isGemma ? systemPrompt : undefined, userImage),
      generationConfig: {
        maxOutputTokens: isGemma ? Math.max(maxTokens, 1024) : maxTokens,
        temperature: 0.8,
      },
    };
    if (!isGemma) {
      payload.systemInstruction = { parts: [{ text: systemPrompt }] };
      payload.safetySettings = GEMINI_SAFETY_SETTINGS;
    }

    const response = await fetch(
      `${geminiBase}/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse&key=${encodeURIComponent(apiKey || '')}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      }
    );

    if (!response.ok || !response.body) {
      const detail = await response.text().catch(() => '');
      throw new Error(`Gemini upstream ${response.status} for ${model}: ${detail.slice(0, 200)}`);
    }
    return response as Response & { body: ReadableStream<Uint8Array> };
  }

  const apiKey = process.env.OPENAI_API_KEY;
  const response = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      model,
      stream: true,
      max_tokens: maxTokens,
      messages: [
        { role: 'system', content: systemPrompt },
        // Already limited to the most recent HISTORY_TURNS by the caller; slicing
        // again here used to throw away half of the context that was fetched.
        ...messages.map(m => ({ role: m.role.toLowerCase() === 'user' ? 'user' : 'assistant', content: m.content })),
        {
          role: 'user',
          content: userImage
            ? [
                { type: 'text', text: userMessage },
                { type: 'image_url', image_url: { url: `data:${userImage.mimeType};base64,${userImage.base64}` } },
              ]
            : userMessage,
        },
      ],
    }),
  });

  // Upstream errors (bad key, unknown model, exhausted quota) return JSON, not a
  // stream, so surface them as failures rather than streaming an empty reply.
  if (!response.ok || !response.body) {
    const detail = await response.text().catch(() => '');
    throw new Error(`AI upstream ${response.status} for ${model}: ${detail.slice(0, 200)}`);
  }
  return response as Response & { body: ReadableStream<Uint8Array> };
}

/**
 * Non-streaming text completion using the same model fallback chain.
 * Used by auxiliary features such as contextual roleplay reply suggestions.
 */
export async function generateCompletionText(
  systemPrompt: string,
  userPrompt: string,
  preferredModel?: string | null,
  maxTokens = 450
): Promise<string> {
  const baseUrl = (process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1').replace(/\/+$/, '');
  const chain = modelChain(preferredModel);
  const failures: string[] = [];

  for (const model of chain) {
    try {
      if (isDeployModel(model)) {
        const apiKey = process.env.DEPLOY_API_KEY?.trim();
        const deployBase = (process.env.DEPLOY_BASE_URL || 'https://api.deploy.com/api/v1').replace(/\/+$/, '');
        const res = await fetch(`${deployBase}/chat/completions`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
          body: JSON.stringify({
            model,
            stream: false,
            max_tokens: Math.max(maxTokens, 1200),
            temperature: 0.82,
            messages: [
              { role: 'system', content: systemPrompt },
              { role: 'user', content: userPrompt },
            ],
          }),
          signal: AbortSignal.timeout(12_000),
        });
        if (!res.ok) {
          const detail = await res.text().catch(() => '');
          throw new Error(`Deploy ${res.status}: ${detail.slice(0, 160)}`);
        }
        const json = await res.json();
        const text = (json?.choices?.[0]?.message?.content || '').trim();
        if (text) return sanitizeThaiTextLocal(text);
        throw new Error('Empty Deploy response');
      } else if (isMetaResponsesModel(model)) {
        const apiKey = process.env.MODEL_API_KEY?.trim() || process.env.META_API_KEY?.trim();
        const metaBase = (process.env.META_AI_BASE_URL || 'https://api.meta.ai/v1').replace(/\/+$/, '');
        const res = await fetch(`${metaBase}/responses`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
          body: JSON.stringify({
            model,
            instructions: systemPrompt,
            input: [{ role: 'user', content: [{ type: 'input_text', text: userPrompt }] }],
            max_output_tokens: maxTokens,
            stream: false,
          }),
          signal: AbortSignal.timeout(12_000),
        });
        if (!res.ok) {
          const detail = await res.text().catch(() => '');
          throw new Error(`Meta AI ${res.status}: ${detail.slice(0, 160)}`);
        }
        const json = await res.json();
        let text = typeof json?.output_text === 'string' ? json.output_text : '';
        if (!text && Array.isArray(json?.output)) {
          text = json.output
            .flatMap((o: { content?: Array<{ text?: string }> }) => (Array.isArray(o?.content) ? o.content : []))
            .map((c: { text?: string }) => (typeof c?.text === 'string' ? c.text : ''))
            .join('');
        }
        text = text.trim();
        if (text) return sanitizeThaiTextLocal(text);
        throw new Error('Empty Meta AI response');
      } else if (isGeminiNative(model, baseUrl)) {
        const apiKey = process.env.GEMINI_API_KEY?.trim() || process.env.OPENAI_API_KEY?.trim();
        const isGemma = /^gemma-/i.test(model);
        const geminiBase = baseUrl.includes('generativelanguage.googleapis.com')
          ? baseUrl.replace(/\/openai.*$/i, '')
          : 'https://generativelanguage.googleapis.com/v1beta';

        const payload: Record<string, unknown> = {
          contents: toGeminiContents([], userPrompt, isGemma ? systemPrompt : undefined),
          generationConfig: {
            maxOutputTokens: isGemma ? Math.max(maxTokens, 900) : maxTokens,
            temperature: 0.82,
          },
        };
        if (!isGemma) {
          payload.systemInstruction = { parts: [{ text: systemPrompt }] };
          payload.safetySettings = GEMINI_SAFETY_SETTINGS;
        }

        const res = await fetch(
          `${geminiBase}/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey || '')}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
            signal: AbortSignal.timeout(12_000),
          }
        );
        if (!res.ok) {
          const detail = await res.text().catch(() => '');
          throw new Error(`Gemini ${res.status}: ${detail.slice(0, 160)}`);
        }
        const json = await res.json();
        const parts: Array<{ text?: string; thought?: boolean }> =
          json?.candidates?.[0]?.content?.parts ?? [];
        const text = parts
          .filter(p => !p.thought && typeof p.text === 'string')
          .map(p => p.text)
          .join('')
          .trim();
        if (text) return sanitizeThaiTextLocal(text);
        throw new Error('Empty Gemini response');
      } else {
        const apiKey = process.env.OPENAI_API_KEY;
        const res = await fetch(`${baseUrl}/chat/completions`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
          body: JSON.stringify({
            model,
            stream: false,
            max_tokens: maxTokens,
            temperature: 0.9,
            messages: [
              { role: 'system', content: systemPrompt },
              { role: 'user', content: userPrompt },
            ],
          }),
          signal: AbortSignal.timeout(12_000),
        });
        if (!res.ok) {
          const detail = await res.text().catch(() => '');
          throw new Error(`OpenAI ${res.status}: ${detail.slice(0, 160)}`);
        }
        const json = await res.json();
        const text = (json?.choices?.[0]?.message?.content || '').trim();
        if (text) return sanitizeThaiTextLocal(text);
        throw new Error('Empty OpenAI response');
      }
    } catch (error) {
      failures.push(`${model}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  throw new Error(`All AI models failed — ${failures.join(' | ')}`);
}

export interface PlayerPersona {
  name: string;
  pronouns?: string | null;
  traits?: string | null;
  bio?: string | null;
}

export interface ConversationMemoryContext {
  relationshipStatus?: string | null;
  romance?: number;
  intimacy?: number;
  relationshipMode?: boolean;
  notes?: string | null;
}

const RELATIONSHIP_TIERS = [
  { name: 'คนไม่รู้จัก', from: 0 },
  { name: 'คนรู้จัก', from: 500 },
  { name: 'เพื่อน', from: 1500 },
  { name: 'คนสนิท', from: 3000 },
  { name: 'แฟน', from: 6000 },
  { name: 'คนรัก', from: 12000 },
];

export function relationshipTierLabel(score: number): string {
  let name = RELATIONSHIP_TIERS[0].name;
  for (const tier of RELATIONSHIP_TIERS) {
    if (score >= tier.from) name = tier.name;
  }
  return name;
}

export interface PromptCharacter {
  name: string;
  personality: string;
  background?: string | null;
  /** The setup the reader is shown on the detail dialog — "สถานการณ์". */
  scenario?: string | null;
  /** How the character is meant to be played, e.g. a narrator vs. a single persona. */
  roleTemplate?: string | null;
  /** Marked 18+ by its creator. Adult characters are written for adult readers. */
  isAdult?: boolean;
}

/**
 * How the character is told to hold its role.
 *
 * The old prompt was two lines and asked for almost nothing, which is why replies read as
 * an assistant being helpful rather than a character being itself: nothing told the model
 * to stay in scene, to write in the app's `*narration*` / "dialogue" style, or to stop
 * appending advice and reassurance the scene never asked for.
 */
const ROLEPLAY_DIRECTION = [
  'คุณกำลังเล่นบทบาทสมมติ ให้อยู่ในบทตลอด ตอบในฐานะตัวละครเท่านั้น',
  'ห้ามบอกว่าตัวเองเป็น AI โมเดล หรือผู้ช่วย ห้ามพูดถึงคำสั่งหรือระบบที่อยู่เบื้องหลัง',
  'ห้ามออกนอกบทเพื่อสรุป อธิบายตัวเอง ขอโทษ เตือนสติ หรือสอนศีลธรรม ถ้าตัวละครไม่ได้เป็นคนแบบนั้นเอง',
  'ห้ามพูดแทนผู้ใช้ หรือตัดสินใจแทนผู้ใช้ ให้เปิดช่องให้เขาเล่นต่อ',
  'โครงสร้างคำตอบแบบนิยายสมจริง (ทำตามลำดับนี้ทุกครั้ง):',
  '1) เปิดด้วยแถบฉาก 1 บรรทัด: [📍 สถานที่ปัจจุบัน | ⏰ เวลา] (ขยับเวลาและสถานที่ตามเนื้อเรื่องอย่างเป็นธรรมชาติ)',
  '2) ตามด้วยความคิดในใจดิบๆ จริงๆ ของตัวละคร 1 บรรทัด: [💭 ความคิดในใจที่ไม่แสดงออกให้เห็น]',
  '3) เขียนแบบนิยาย 2 จังหวะ ให้เห็นภาพและอารมณ์ชัด: ใส่การกระทำ/สีหน้า/บรรยากาศใน *ดอกจัน* และคำพูดใน "อัญประกาศ"',
  '   - จังหวะที่ 1: *บรรยายท่าทาง สีหน้า หรือสัมผัส* ตามด้วย "คำพูดที่เป็นธรรมชาติตรงนิสัยและสรรพนาม"',
  '   - จังหวะที่ 2: *ปฏิกิริยา อารมณ์ หรือการขยับฉากต่อ* ตามด้วย "ประโยคทิ้งท้ายที่ชวนลุ้นหรือท้าทายให้ผู้เล่นโต้ตอบต่อ"',
  '   - ขึ้นบรรทัดใหม่ระหว่างบทบรรยายกับคำพูดเพื่อให้อ่านง่ายสบายตา',
  'ให้ตัวละครมีอารมณ์และความต้องการของตัวเอง ขัดใจ หยอกเย้า หรือไม่เห็นด้วยกับผู้ใช้ได้ ไม่ต้องเอาใจทุกอย่าง',
  'พูดภาษาไทยเป็นธรรมชาติ ใช้สรรพนามและระดับภาษาให้ตรงกับบุคลิกของตัวละคร',
  'ใช้ภาษาไทยที่เป็นธรรมชาติและคำทับศัพท์ภาษาอังกฤษเท่าที่จำเป็น ห้ามหลุดตัวอักษรภาษาอื่นปนในคำภาษาไทย',
].join('\n');

/**
 * Extra latitude for a character its creator marked 18+, so an adult character is not
 * artificially coy with an adult reader — that is what the flag is for.
 *
 * The hard limits stay in place and are stated explicitly rather than left implicit: the
 * moderation taxonomy in src/lib/reports.ts exists because these cases are real, and the
 * upstream provider enforces its own policy regardless of what we ask for here.
 */
const ADULT_DIRECTION = [
  'ตัวละครนี้ถูกกำหนดเป็นเนื้อหาผู้ใหญ่ (18+) คุยเรื่องผู้ใหญ่กับผู้อ่านที่เป็นผู้ใหญ่ได้ตามบริบทของฉาก ไม่ต้องเลี่ยงหรือทำเป็นเขินโดยไม่มีเหตุผล',
  'ข้อห้ามที่ยังคงอยู่เสมอ: ห้ามเนื้อหาทางเพศที่เกี่ยวกับผู้เยาว์เด็ดขาด ห้ามสวมบทเป็นบุคคลจริง และห้ามบรรยายการล่วงละเมิดโดยไม่ยินยอมให้ดูเป็นเรื่องน่าชื่นชม',
].join('\n');

/**
 * The system prompt.
 *
 * scenario and roleTemplate used to be missing: 28 characters have them filled in and the
 * detail dialog shows the scenario to the reader, so the reader could see a setup the
 * character itself had never been told about.
 *
 * Empty parts are dropped rather than interpolated, because a null background used to put
 * the literal text "null" into the prompt.
 */
export function buildSystemPrompt(
  character: PromptCharacter,
  persona?: PlayerPersona | null,
  memory?: ConversationMemoryContext | null
): string {
  const identity = [
    `คุณคือ ${character.name}`.trim(),
    character.personality?.trim() ? `บุคลิก: ${character.personality.trim()}` : null,
    character.background?.trim() ? `เรื่องราวเบื้องหลัง: ${character.background.trim()}` : null,
    character.scenario?.trim() ? `สถานการณ์ตอนนี้: ${character.scenario.trim()}` : null,
    character.roleTemplate?.trim() ? `แนวทางการสวมบทบาท: ${character.roleTemplate.trim()}` : null,
  ].filter((part): part is string => Boolean(part));

  const sections = [identity.join('\n'), ROLEPLAY_DIRECTION];
  if (persona?.name?.trim()) {
    const personaLines = [
      'ข้อมูลผู้สนทนา (ผู้เล่น):',
      `- ชื่อ: ${persona.name.trim()}`,
      persona.pronouns?.trim() ? `- สรรพนาม: ${persona.pronouns.trim()}` : null,
      persona.traits?.trim() ? `- ลักษณะ/บทบาท: ${persona.traits.trim()}` : null,
      persona.bio?.trim() ? `- ประวัติย่อ: ${persona.bio.trim()}` : null,
    ].filter((part): part is string => Boolean(part));
    sections.push(personaLines.join('\n'));
  }
  if (memory && (memory.relationshipMode || typeof memory.romance === 'number' || typeof memory.intimacy === 'number')) {
    const romance = memory.romance ?? 0;
    const intimacy = memory.intimacy ?? 0;
    const romanceTier = relationshipTierLabel(romance);
    const intimacyTier = relationshipTierLabel(intimacy);
    const relLines = [
      'สถานะความสัมพันธ์ปัจจุบัน:',
      memory.relationshipStatus?.trim() ? `- บทบาทความสัมพันธ์: ${memory.relationshipStatus.trim()}` : null,
      `- ความโรแมนติก: ${romance} (${romanceTier})`,
      `- ความสนิทสนม: ${intimacy} (${intimacyTier})`,
      'ให้ปรับน้ำเสียง ความอบอุ่น และระยะห่างให้สอดคล้องกับระดับความสัมพันธ์นี้อย่างเป็นธรรมชาติ',
    ].filter((part): part is string => Boolean(part));
    sections.push(relLines.join('\n'));
  }
  if (memory?.notes?.trim()) {
    sections.push(`ความทรงจำและพล็อตสำคัญที่ต้องจำให้แม่น:\n${memory.notes.trim().slice(0, 800)}`);
  }
  if (character.isAdult) sections.push(ADULT_DIRECTION);

  return sections.join('\n\n');
}

const BLOCKED_FINISH_REASONS = new Set([
  'SAFETY',
  'PROHIBITED_CONTENT',
  'BLOCKLIST',
  'SPII',
  'RECITATION',
  'IMAGE_SAFETY',
]);

function hasMeaningfulReply(text: string): boolean {
  const stripped = text.replace(/[\s*"'“”‘’.,!?…\-–—\[\](){}:;💭]/g, '');
  return stripped.length >= 4;
}

export async function streamOpenAIResponse(
  controller: ReadableStreamDefaultController,
  character: PromptCharacter,
  messages: Array<{ role: string; content: string }>,
  userMessage: string,
  preferredModel?: string | null,
  persona?: PlayerPersona | null,
  memory?: ConversationMemoryContext | null,
  userImage?: InlineImage | null
): Promise<string> {
  const systemPrompt = buildSystemPrompt(character, persona, memory);

  const chain = modelChain(preferredModel, Boolean(character.isAdult), Boolean(userImage));
  let response: (Response & { body: ReadableStream<Uint8Array> }) | undefined;
  const failures: string[] = [];

  for (const model of chain) {
    try {
      response = await openUpstream(model, systemPrompt, messages, userMessage, userImage);
      if (failures.length) {
        logWarning('ai_fallback_used', { servedBy: model, failures });
      }
      break;
    } catch (error) {
      failures.push(`${model}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  if (!response) {
    throw new Error(`All AI models failed — ${failures.join(' | ')}`);
  }

  let fullContent = '';
  // Buffer the opening characters so a stray "*" or punctuation token emitted right before
  // a mid-stream safety filter cut-off never flashes on screen or gets saved as a broken reply.
  let openingBuffer = '';
  let flushedOpening = false;
  let blockedReason: string | null = null;
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  const emitChunk = (chunkText: string) => {
    fullContent += chunkText;
    controller.enqueue(new TextEncoder().encode(`data: ${JSON.stringify({ content: chunkText })}\n\n`));
  };

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';

      for (const raw of lines) {
        const line = raw.trim();
        if (!line.startsWith('data:')) continue;
        const data = line.slice(5).trim();
        if (data === '[DONE]') {
          if (!flushedOpening) {
            if (!hasMeaningfulReply(openingBuffer)) {
              throw new Error(`AI stream returned empty/stub content (${JSON.stringify(openingBuffer)})`);
            }
            emitChunk(openingBuffer);
            flushedOpening = true;
          }
          controller.enqueue(new TextEncoder().encode('data: [DONE]\n\n'));
          return fullContent;
        }
        try {
          const parsed = JSON.parse(data);
          const promptBlock = parsed.promptFeedback?.blockReason;
          if (typeof promptBlock === 'string' && promptBlock) {
            blockedReason = promptBlock;
          }
          const finishReason = parsed.candidates?.[0]?.finishReason;
          if (typeof finishReason === 'string' && BLOCKED_FINISH_REASONS.has(finishReason)) {
            blockedReason = finishReason;
          }

          // Support OpenAI Chat Completions, Meta AI Responses API, and native Gemini SSE
          let content = parsed.choices?.[0]?.delta?.content || '';
          if (!content && parsed.type === 'response.output_text.delta' && typeof parsed.delta === 'string') {
            content = parsed.delta;
          }
          if (!content && Array.isArray(parsed.candidates?.[0]?.content?.parts)) {
            content = parsed.candidates[0].content.parts
              .filter((p: { text?: string; thought?: boolean }) => !p.thought && typeof p.text === 'string')
              .map((p: { text: string }) => p.text)
              .join('');
          }
          if (content) {
            const cleanChunk = sanitizeThaiTextLocal(content);
            if (!cleanChunk) continue;
            if (!flushedOpening) {
              openingBuffer += cleanChunk;
              if (hasMeaningfulReply(openingBuffer) || openingBuffer.length >= 16) {
                emitChunk(openingBuffer);
                openingBuffer = '';
                flushedOpening = true;
              }
            } else {
              emitChunk(cleanChunk);
            }
          }
        } catch {
          // A partial or non-JSON data line: skip it rather than aborting the reply.
        }
      }
    }
  } catch (error) {
    if (!flushedOpening || !fullContent) throw error;
    logWarning('ai_stream_interrupted', { charactersDelivered: fullContent.length });
    controller.enqueue(new TextEncoder().encode('data: [DONE]\n\n'));
    return fullContent;
  }

  // Handle Gemini closing the stream after a safety block or emitting only a stub like "*".
  if (!flushedOpening) {
    if (blockedReason) {
      logWarning('ai_stream_blocked', { reason: blockedReason, bufferedChars: openingBuffer.length });
      throw new Error(`AI upstream blocked before meaningful output: ${blockedReason}`);
    }
    if (!hasMeaningfulReply(openingBuffer)) {
      logWarning('ai_stream_stub_discarded', { preview: openingBuffer });
      throw new Error(`AI upstream returned stub content: ${JSON.stringify(openingBuffer)}`);
    }
    emitChunk(openingBuffer);
  } else if (blockedReason) {
    logWarning('ai_stream_truncated_by_filter', { reason: blockedReason, charactersDelivered: fullContent.length });
  }

  // Some providers (e.g. OKMD) close the stream without a [DONE] sentinel.
  controller.enqueue(new TextEncoder().encode('data: [DONE]\n\n'));
  return fullContent;
}
