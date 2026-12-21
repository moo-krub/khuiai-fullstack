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
      version: data.version || '0.1.0',
      uptimeMs: typeof data.uptime_ms === 'number' ? data.uptime_ms : 0,
      requestsServed: typeof data.requests_served === 'number' ? data.requests_served : 0,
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
