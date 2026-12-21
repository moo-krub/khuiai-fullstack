import { parseRoleplay } from '@/lib/rp-markup';

const RUST_ENGINE_URL = process.env.RUST_ENGINE_URL || 'http://127.0.0.1:4001';
const RUST_TIMEOUT_MS = 250;

export const BENCH_SAMPLE =
  '*คิรินถอดเสื้อโค้ทกลิ่นสนคลุมไหล่ให้คุณเบาๆ ก่อนจะยิ้มอย่างอบอุ่น* "หายใจเข้าลึกๆ นะครับ… ไม่ต้องกลัว ผมอยู่ตรงนี้" [💭 กลิ่นของเธอทำให้ใจผมเต้นแรงขึ้นทุกที] /grad{คำสัญญาใต้แสงดาว}/';

export interface RustHealth {
  online: boolean;
  engine: string;
  version?: string;
  uptimeMs?: number;
  requestsServed?: number;
  indexedCharacters?: number;
  cacheHits?: number;
  kvKeys?: number;
  kvHits?: number;
  rateLimitChecks?: number;
  poolThreads?: number;
}

export interface AffinityResult {
  deltaRomance: number;
  deltaIntimacy: number;
  warmthScore: number;
  mood: string;
  moodTh: string;
  elapsedUs: number;
  engine: 'rust' | 'ts-fallback';
}

export interface BenchmarkResult {
  iterations: number;
  rustOnline: boolean;
  rustUs: number | null;
  rustOpsPerSec: number | null;
  jsUs: number;
  jsOpsPerSec: number;
  speedup: number | null;
  nodeCount: number;
}

const AFFECTION_REGEX = /รัก|ชอบ|คิดถึง|ยิ้ม|กอด|ห่วง|จูบ|น่ารัก|ขอบคุณ|หัวใจ|อ้อน|อบอุ่น|love|miss|hug|kiss|smile/i;

function fallbackAffinity(text: string): AffinityResult {
  const t0 = performance.now();
  const warm = AFFECTION_REGEX.test(text);
  const deltaRomance = warm ? 12 : 6;
  const deltaIntimacy = 15 + (text.length > 40 ? 5 : 0);
  return {
    deltaRomance,
    deltaIntimacy,
    warmthScore: warm ? 72 : 42,
    mood: warm ? 'affectionate' : 'calm',
    moodTh: warm ? 'อบอุ่น/โรแมนติก' : 'สงบ/เป็นธรรมชาติ',
    elapsedUs: Math.round((performance.now() - t0) * 1000),
    engine: 'ts-fallback',
  };
}

export async function getRustEngineHealth(): Promise<RustHealth> {
  try {
    const res = await fetch(`${RUST_ENGINE_URL}/health`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(RUST_TIMEOUT_MS),
    });
    if (!res.ok) return { online: false, engine: 'ts-fallback' };
    const data = await res.json();
    return {
      online: true,
      engine: data.engine || 'khui-engine-rust',
      version: data.version || '0.4.0',
      uptimeMs: typeof data.uptime_ms === 'number' ? data.uptime_ms : 0,
      requestsServed: typeof data.requests_served === 'number' ? data.requests_served : 0,
      indexedCharacters: typeof data.indexed_characters === 'number' ? data.indexed_characters : 0,
      cacheHits: typeof data.cache_hits === 'number' ? data.cache_hits : 0,
      kvKeys: typeof data.kv_keys === 'number' ? data.kv_keys : 0,
      kvHits: typeof data.kv_hits === 'number' ? data.kv_hits : 0,
      rateLimitChecks: typeof data.rate_limit_checks === 'number' ? data.rate_limit_checks : 0,
      poolThreads: typeof data.pool_threads === 'number' ? data.pool_threads : 0,
    };
  } catch {
    return { online: false, engine: 'ts-fallback' };
  }
}

export async function analyzeAffinityWithRust(text: string): Promise<AffinityResult> {
  try {
    const res = await fetch(`${RUST_ENGINE_URL}/analyze-affinity`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text }),
      cache: 'no-store',
      signal: AbortSignal.timeout(RUST_TIMEOUT_MS),
    });
    if (!res.ok) return fallbackAffinity(text);
    const data = await res.json();
    return {
      deltaRomance: Number(data.delta_romance) || 6,
      deltaIntimacy: Number(data.delta_intimacy) || 15,
      warmthScore: Number(data.warmth_score) || 40,
      mood: String(data.mood || 'calm'),
      moodTh: String(data.mood_th || 'สงบ/เป็นธรรมชาติ'),
      elapsedUs: Number(data.elapsed_us) || 0,
      engine: 'rust',
    };
  } catch {
    return fallbackAffinity(text);
  }
}

export async function getRustCatalogCache(): Promise<string | null> {
  try {
    const res = await fetch(`${RUST_ENGINE_URL}/catalog/cache`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(120),
    });
    if (!res.ok) return null;
    return await res.text();
  } catch {
    return null;
  }
}

export function primeRustCatalog(
  jsonPayload: string,
  rows: Array<{
    id: string;
    name: string;
    tagline?: string | null;
    tags?: string | null;
    chatCount: number;
    questCount: number;
    createdAt: Date | string;
    isAdult: boolean;
    isExclusive: boolean;
  }>,
): void {
  // Fire-and-forget into Rust RAM cache & search index
  fetch(`${RUST_ENGINE_URL}/catalog/cache`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: jsonPayload,
    signal: AbortSignal.timeout(500),
  }).catch(() => {});

  const tsv = rows
    .map((r) => {
      const clean = (v?: string | null) => (v ?? '').replace(/[\t\r\n]+/g, ' ');
      const ts = Math.floor(new Date(r.createdAt).getTime() / 1000) || 0;
      return `${r.id}\t${clean(r.name)}\t${clean(r.tagline)}\t${clean(r.tags)}\t${r.chatCount}\t${r.questCount}\t${ts}\t${r.isAdult ? 1 : 0}\t${r.isExclusive ? 1 : 0}`;
    })
    .join('\n');

  fetch(`${RUST_ENGINE_URL}/catalog/sync`, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    body: tsv,
    signal: AbortSignal.timeout(500),
  }).catch(() => {});
}

export function invalidateRustCatalogCache(): void {
  fetch(`${RUST_ENGINE_URL}/catalog/cache`, {
    method: 'DELETE',
    signal: AbortSignal.timeout(200),
  }).catch(() => {});
}

export async function rustKvGet(key: string): Promise<string | null> {
  try {
    const res = await fetch(`${RUST_ENGINE_URL}/kv/${encodeURIComponent(key)}`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(100),
    });
    if (!res.ok) return null;
    return await res.text();
  } catch {
    return null;
  }
}

export function rustKvSet(key: string, jsonPayload: string, ttlSecs = 60): void {
  fetch(`${RUST_ENGINE_URL}/kv/${encodeURIComponent(key)}?ttl=${Math.max(5, Math.round(ttlSecs))}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: jsonPayload,
    signal: AbortSignal.timeout(300),
  }).catch(() => {});
}

export function rustKvDelete(key: string): void {
  fetch(`${RUST_ENGINE_URL}/kv/${encodeURIComponent(key)}`, {
    method: 'DELETE',
    signal: AbortSignal.timeout(200),
  }).catch(() => {});
}

function estimateTokensLocal(text: string): number {
  let thai = 0;
  let other = 0;
  for (const ch of text) {
    const code = ch.charCodeAt(0);
    if (code >= 0x0e00 && code <= 0x0e7f) thai += 1;
    else if (!/\s/.test(ch)) other += 1;
  }
  return Math.max(1, Math.ceil(thai / 2) + Math.ceil(other / 4));
}

export async function budgetHistoryWithRust<T extends { role: string; content: string }>(
  messages: T[],
  maxTokens = 2500,
): Promise<{ messages: T[]; totalTokens: number; dropped: number; engine: 'rust' | 'ts-fallback' }> {
  if (messages.length <= 2) {
    const total = messages.reduce((sum, m) => sum + estimateTokensLocal(m.content), 0);
    return { messages, totalTokens: total, dropped: 0, engine: 'rust' };
  }

  try {
    const lines = [
      `max_tokens=${Math.max(200, Math.round(maxTokens))}`,
      ...messages.map((m, i) => `${i}\t${m.content.replace(/[\r\n\t]+/g, ' ')}`),
    ];
    const res = await fetch(`${RUST_ENGINE_URL}/budget-history`, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
      body: lines.join('\n'),
      cache: 'no-store',
      signal: AbortSignal.timeout(150),
    });
    if (!res.ok) throw new Error('rust budget-history unavailable');
    const data = await res.json();
    const indices: number[] = Array.isArray(data.keep_indices) ? data.keep_indices : [];
    const kept = indices.filter((i) => i >= 0 && i < messages.length).map((i) => messages[i]);
    if (kept.length === 0) throw new Error('empty budget result');
    return {
      messages: kept,
      totalTokens: Number(data.total_tokens) || 0,
      dropped: Number(data.dropped) || messages.length - kept.length,
      engine: 'rust',
    };
  } catch {
    // TS fallback: keep newest turns within budget (minimum last 2)
    let used = 0;
    const chosen: number[] = [];
    for (let i = messages.length - 1; i >= 0; i--) {
      const tok = estimateTokensLocal(messages[i].content);
      const fromEnd = messages.length - 1 - i;
      if (fromEnd < 2 || used + tok <= maxTokens) {
        chosen.push(i);
        used += tok;
      } else break;
    }
    chosen.sort((a, b) => a - b);
    const kept = chosen.map((i) => messages[i]);
    return { messages: kept, totalTokens: used, dropped: messages.length - kept.length, engine: 'ts-fallback' };
  }
}

export async function recommendCharactersWithRust(
  characterId: string,
  tags?: string | null,
  limit = 6,
  safeMode = false,
): Promise<string[]> {
  try {
    const res = await fetch(`${RUST_ENGINE_URL}/catalog/recommend`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        character_id: characterId,
        tags: tags ?? '',
        limit,
        safe_mode: safeMode,
      }),
      cache: 'no-store',
      signal: AbortSignal.timeout(120),
    });
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data.ids) ? data.ids.filter((id: unknown): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

// Keep Thai, ASCII/Latin, Latin-1 Supplement, general punctuation/symbols, variation selectors, and Emoji.
const DISALLOWED_SCRIPT_REGEX =
  /[^\u0009-\u000D\u0020-\u007E\u00A0-\u00FF\u0E00-\u0E7F\u2000-\u2BFF\uFE00-\uFE0F\u{1F000}-\u{1FFFF}]/gu;

/**
 * Zero-latency local Thai roleplay sanitizer for streaming chunks.
 * Strips stray hallucinated foreign scripts (e.g. Arabic/Cyrillic/CJK) inside Thai text.
 */
export function sanitizeThaiTextLocal(text: string): string {
  if (!text) return '';
  let removed = 0;
  const cleaned = text.replace(DISALLOWED_SCRIPT_REGEX, () => {
    removed += 1;
    return '';
  });
  return removed > 0 ? cleaned.replace(/ {2,}/g, ' ') : cleaned;
}

export async function sanitizeThaiTextWithRust(
  text: string,
): Promise<{ text: string; removed: number; engine: 'rust' | 'ts-fallback' }> {
  if (!text) return { text: '', removed: 0, engine: 'rust' };
  try {
    const res = await fetch(`${RUST_ENGINE_URL}/sanitize-rp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text }),
      cache: 'no-store',
      signal: AbortSignal.timeout(RUST_TIMEOUT_MS),
    });
    if (!res.ok) {
      const local = sanitizeThaiTextLocal(text);
      return { text: local, removed: text.length - local.length, engine: 'ts-fallback' };
    }
    const data = await res.json();
    return {
      text: typeof data.text === 'string' ? data.text : text,
      removed: Number(data.removed) || 0,
      engine: 'rust',
    };
  } catch {
    const local = sanitizeThaiTextLocal(text);
    return { text: local, removed: text.length - local.length, engine: 'ts-fallback' };
  }
}

export async function benchmarkRustVsJs(iterations = 10_000): Promise<BenchmarkResult> {
  const iters = Math.min(50_000, Math.max(500, Math.round(iterations)));

  // JS side (same Thai RP sample, same parseRoleplay + affinity heuristic)
  const t0 = performance.now();
  let nodeCount = 0;
  let checksum = 0;
  for (let i = 0; i < iters; i++) {
    const nodes = parseRoleplay(BENCH_SAMPLE);
    const aff = AFFECTION_REGEX.test(BENCH_SAMPLE) ? 12 : 6;
    nodeCount = nodes.length;
    checksum = (checksum + aff) | 0;
  }
  const jsUs = Math.max(1, Math.round((performance.now() - t0) * 1000));
  const jsOpsPerSec = Math.round(iters / (jsUs / 1_000_000));
  void checksum;

  // Rust side
  try {
    const res = await fetch(`${RUST_ENGINE_URL}/bench`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ iterations: iters }),
      cache: 'no-store',
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) {
      return {
        iterations: iters,
        rustOnline: false,
        rustUs: null,
        rustOpsPerSec: null,
        jsUs,
        jsOpsPerSec,
        speedup: null,
        nodeCount,
      };
    }
    const data = await res.json();
    const rustUs = Math.max(1, Number(data.total_us) || 1);
    const rustOpsPerSec = Number(data.ops_per_sec) || Math.round(iters / (rustUs / 1_000_000));
    const speedup = Number((jsUs / rustUs).toFixed(2));
    return {
      iterations: iters,
      rustOnline: true,
      rustUs,
      rustOpsPerSec,
      jsUs,
      jsOpsPerSec,
      speedup,
      nodeCount: Number(data.node_count) || nodeCount,
    };
  } catch {
    return {
      iterations: iters,
      rustOnline: false,
      rustUs: null,
      rustOpsPerSec: null,
      jsUs,
      jsOpsPerSec,
      speedup: null,
      nodeCount,
    };
  }
}
