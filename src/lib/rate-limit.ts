/**
 * Fixed-window rate limiting, held in this process's memory.
 *
 * Chat replies are billed against a shared daily provider quota, so one account
 * looping the endpoint could drain the whole platform's budget for the day. Uploads
 * write to disk. Both need a ceiling.
 *
 * Being per-process, this is correct for the single-instance deployment the app runs
 * today; behind several instances each would allow the full quota, so a shared store
 * (Redis, or a database table) has to replace the map before scaling out.
 */

type Window = { count: number; resetAt: number };

const windows = new Map<string, Window>();
let lastSweep = 0;

/** Drop expired entries occasionally so the map cannot grow without bound. */
function sweep(now: number) {
  if (now - lastSweep < 60_000) return;
  lastSweep = now;
  for (const [key, window] of windows) {
    if (window.resetAt <= now) windows.delete(key);
  }
}

export type RateLimitResult = {
  allowed: boolean;
  remaining: number;
  /** Seconds until the window resets — suitable for a Retry-After header. */
  retryAfter: number;
};

export function checkRateLimit(key: string, limit: number, windowMs: number): RateLimitResult {
  const now = Date.now();
  sweep(now);

  const existing = windows.get(key);
  if (!existing || existing.resetAt <= now) {
    windows.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, remaining: limit - 1, retryAfter: 0 };
  }

  if (existing.count >= limit) {
    return { allowed: false, remaining: 0, retryAfter: Math.ceil((existing.resetAt - now) / 1000) };
  }

  existing.count += 1;
  return { allowed: true, remaining: limit - existing.count, retryAfter: 0 };
}

/**
 * Process-shared rate limiter backed by the Rust Core Engine (`POST /rate-limit/check`),
 * with zero-latency fallback to the local in-process map if Rust is offline.
 */
export async function checkRateLimitWithRust(
  key: string,
  limit: number,
  windowMs: number,
): Promise<RateLimitResult> {
  const baseUrl = process.env.RUST_ENGINE_URL || 'http://127.0.0.1:4001';
  try {
    const res = await fetch(`${baseUrl}/rate-limit/check`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key, limit, window_ms: windowMs }),
      cache: 'no-store',
      signal: AbortSignal.timeout(80),
    });
    if (!res.ok) return checkRateLimit(key, limit, windowMs);
    const data = await res.json();
    if (typeof data.allowed === 'boolean') {
      return {
        allowed: data.allowed,
        remaining: Number(data.remaining) || 0,
        retryAfter: Number(data.retry_after) || 0,
      };
    }
  } catch {
    // fallback seamlessly to local memory limiter
  }
  return checkRateLimit(key, limit, windowMs);
}

/** Only for tests — lets a suite start from a clean window. */
export function resetRateLimits() {
  windows.clear();
}
