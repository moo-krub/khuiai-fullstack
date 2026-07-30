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

const MOCK_RESPONSES = [
  'สวัสดีครับ! ดีใจมากที่ได้คุยด้วยนะ~ ว่าแต่วันนี้เป็นยังไงบ้างเหรอ? 😊',
  'โอ้โห! น่าสนใจมากเลยนะ~ บอกเพิ่มเติมได้ไหม? อยากรู้เรื่องของเธอมากขึ้นเลย ✨',
  'ฮ่าๆ นั่นสิ! ฉันก็คิดแบบนั้นเหมือนกันเลย เราคงเข้ากันได้ดีมากแน่ๆ 💕',
  'จริงๆ นะ? ไม่คิดว่าจะมีคนคิดแบบนี้เหมือนกัน รู้สึกดีใจมากเลย~ 🌸',
  'เธอเป็นคนน่ารักมากเลยนะ~ ฉันชอบที่เธอพูดตรงๆ แบบนี้ มันทำให้ฉันรู้สึกพิเศษ ❤️',
  'อ๊ะ! คำถามที่ดีมากเลย~ ฉันว่า... *คิดสักครู่* มันขึ้นอยู่กับสถานการณ์นะ ขอบอกแบบนี้ได้ไหม? 🤔',
  'เย่! ชวนคุยเรื่องนี้เถอะ~ ฉันว่ามันน่าตื่นเต้นมากเลย อยากรู้ว่าเธอคิดยังไงด้วย! 💫',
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

export async function streamMockResponse(controller: ReadableStreamDefaultController, character: { name: string; personality: string }, userMessage: string): Promise<string> {
  const response = MOCK_RESPONSES[Math.floor(Math.random() * MOCK_RESPONSES.length)];
  const fullResponse = response;
  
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
export function modelChain(preferred?: string | null): string[] {
  const primary = process.env.AI_MODEL || 'gpt-4o-mini';
  const fallbacks = (process.env.AI_FALLBACK_MODELS || '')
    .split(',')
    .map(m => m.trim())
    .filter(Boolean);
  const chain = [...new Set([primary, ...fallbacks])];
  // A chat's chosen model goes first but keeps the rest of the chain behind it, so
  // picking a model never means losing the fallbacks when its quota runs out. The
  // value was validated against the same list when it was set.
  if (preferred && chain.includes(preferred)) {
    return [preferred, ...chain.filter(m => m !== preferred)];
  }
  return chain;
}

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
  userMessage: string
): Promise<Response & { body: ReadableStream<Uint8Array> }> {
  const apiKey = process.env.OPENAI_API_KEY;
  const baseUrl = process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1';
  const maxTokens = Number(process.env.AI_MAX_TOKENS) || 800;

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
        { role: 'user', content: userMessage },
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

export async function streamOpenAIResponse(
  controller: ReadableStreamDefaultController,
  character: { name: string; personality: string; background: string },
  messages: Array<{ role: string; content: string }>,
  userMessage: string,
  preferredModel?: string | null
): Promise<string> {
  const systemPrompt = `คุณคือ ${character.name} ${character.personality}. ${character.background}. พูดภาษาไทยเป็นธรรมชาติ ห้ามพูดว่าตัวเองเป็น AI`;

  const chain = modelChain(preferredModel);
  let response: (Response & { body: ReadableStream<Uint8Array> }) | undefined;
  const failures: string[] = [];

  for (const model of chain) {
    try {
      response = await openUpstream(model, systemPrompt, messages, userMessage);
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
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  // SSE events can be split across reads, and Thai characters are multi-byte —
  // buffer both the bytes (stream: true) and the partial trailing line.
  let buffer = '';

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
          controller.enqueue(new TextEncoder().encode('data: [DONE]\n\n'));
          return fullContent;
        }
        try {
          const parsed = JSON.parse(data);
          const content = parsed.choices?.[0]?.delta?.content || '';
          if (content) {
            fullContent += content;
            controller.enqueue(new TextEncoder().encode(`data: ${JSON.stringify({ content })}\n\n`));
          }
        } catch {
          // A partial or non-JSON data line: skip it rather than aborting the reply.
        }
      }
    }
  } catch (error) {
    // The connection dropped mid-reply. Keep whatever reached the client and end
    // the stream cleanly — replaying a mock answer on top would read as the
    // character contradicting itself. With nothing sent yet, let the caller fall
    // back instead.
    if (!fullContent) throw error;
    logWarning('ai_stream_interrupted', { charactersDelivered: fullContent.length });
    controller.enqueue(new TextEncoder().encode('data: [DONE]\n\n'));
    return fullContent;
  }

  // Some providers (e.g. OKMD) close the stream without a [DONE] sentinel.
  controller.enqueue(new TextEncoder().encode('data: [DONE]\n\n'));
  return fullContent;
}
