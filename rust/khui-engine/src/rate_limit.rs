use std::collections::HashMap;
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::Mutex;
use std::time::{Duration, Instant};

struct WindowState {
    count: u64,
    reset_at: Instant,
}

#[derive(Debug, PartialEq, Eq)]
pub struct RateLimitResult {
    pub allowed: bool,
    pub remaining: u64,
    pub retry_after: u64,
}

/// Process-shared fixed-window rate limiter held in Rust RAM so limits survive
/// Next.js worker restarts/scaling without requiring Redis.
pub struct RateLimiter {
    windows: Mutex<HashMap<String, WindowState>>,
    checks: AtomicU64,
    last_sweep: Mutex<Instant>,
}

impl RateLimiter {
    pub fn new() -> Self {
        Self {
            windows: Mutex::new(HashMap::with_capacity(256)),
            checks: AtomicU64::new(0),
            last_sweep: Mutex::new(Instant::now()),
        }
    }

    pub fn check(&self, key: &str, limit: u64, window_ms: u64) -> RateLimitResult {
        self.checks.fetch_add(1, Ordering::Relaxed);
        let limit = limit.max(1);
        let window_dur = Duration::from_millis(window_ms.max(100));
        let now = Instant::now();

        if let Ok(mut sweep) = self.last_sweep.try_lock() {
            if now.duration_since(*sweep) >= Duration::from_secs(60) {
                *sweep = now;
                if let Ok(mut map) = self.windows.lock() {
                    map.retain(|_, v| v.reset_at > now);
                }
            }
        }

        let Ok(mut map) = self.windows.lock() else {
            return RateLimitResult {
                allowed: true,
                remaining: limit.saturating_sub(1),
                retry_after: 0,
            };
        };

        match map.get_mut(key) {
            Some(entry) if entry.reset_at > now => {
                if entry.count >= limit {
                    let retry_after = entry
                        .reset_at
                        .saturating_duration_since(now)
                        .as_secs()
                        .max(1);
                    RateLimitResult {
                        allowed: false,
                        remaining: 0,
                        retry_after,
                    }
                } else {
                    entry.count += 1;
                    RateLimitResult {
                        allowed: true,
                        remaining: limit.saturating_sub(entry.count),
                        retry_after: 0,
                    }
                }
            }
            _ => {
                map.insert(
                    key.to_string(),
                    WindowState {
                        count: 1,
                        reset_at: now + window_dur,
                    },
                );
                RateLimitResult {
                    allowed: true,
                    remaining: limit.saturating_sub(1),
                    retry_after: 0,
                }
            }
        }
    }

    pub fn reset(&self) {
        if let Ok(mut map) = self.windows.lock() {
            map.clear();
        }
    }

    pub fn total_checks(&self) -> u64 {
        self.checks.load(Ordering::Relaxed)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn enforces_limit_and_resets() {
        let rl = RateLimiter::new();
        assert_eq!(
            rl.check("user:1", 2, 60_000),
            RateLimitResult {
                allowed: true,
                remaining: 1,
                retry_after: 0
            }
        );
        assert_eq!(
            rl.check("user:1", 2, 60_000),
            RateLimitResult {
                allowed: true,
                remaining: 0,
                retry_after: 0
            }
        );
        let blocked = rl.check("user:1", 2, 60_000);
        assert!(!blocked.allowed);
        assert_eq!(blocked.remaining, 0);
        assert!(blocked.retry_after >= 1);

        rl.reset();
        assert!(rl.check("user:1", 2, 60_000).allowed);
    }
}
