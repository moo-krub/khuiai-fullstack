use std::collections::HashMap;
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::RwLock;
use std::time::{Duration, Instant};

struct CacheEntry {
    value: String,
    expires_at: Instant,
}

/// Multi-key TTL RAM cache held in Rust memory (`RwLock<HashMap>`) to absorb
/// heavy SQLite read endpoints (`/api/rankings`, `/api/site`, `/api/leaderboard/gifts`).
pub struct KvCache {
    store: RwLock<HashMap<String, CacheEntry>>,
    hits: AtomicU64,
}

impl KvCache {
    pub fn new() -> Self {
        Self {
            store: RwLock::new(HashMap::with_capacity(64)),
            hits: AtomicU64::new(0),
        }
    }

    pub fn get(&self, key: &str) -> Option<String> {
        let now = Instant::now();
        let guard = self.store.read().ok()?;
        let entry = guard.get(key)?;
        if now < entry.expires_at {
            self.hits.fetch_add(1, Ordering::Relaxed);
            Some(entry.value.clone())
        } else {
            None
        }
    }

    pub fn set(&self, key: String, value: String, ttl_secs: u64) {
        let ttl = ttl_secs.clamp(5, 3600);
        let now = Instant::now();
        if let Ok(mut guard) = self.store.write() {
            if guard.len() > 128 {
                guard.retain(|_, v| now < v.expires_at);
            }
            guard.insert(
                key,
                CacheEntry {
                    value,
                    expires_at: now + Duration::from_secs(ttl),
                },
            );
        }
    }

    pub fn delete(&self, key: &str) {
        if let Ok(mut guard) = self.store.write() {
            if let Some(prefix) = key.strip_suffix('*') {
                guard.retain(|k, _| !k.starts_with(prefix));
            } else {
                guard.remove(key);
            }
        }
    }

    pub fn stats(&self) -> (usize, u64) {
        let now = Instant::now();
        let active = self
            .store
            .read()
            .map(|g| g.values().filter(|v| now < v.expires_at).count())
            .unwrap_or(0);
        (active, self.hits.load(Ordering::Relaxed))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn stores_gets_and_invalidates_by_prefix() {
        let cache = KvCache::new();
        cache.set("rankings:weekly".into(), r#"{"ok":1}"#.into(), 60);
        cache.set("rankings:monthly".into(), r#"{"ok":2}"#.into(), 60);
        cache.set("site:config".into(), r#"{"ok":3}"#.into(), 60);

        assert_eq!(cache.get("rankings:weekly").as_deref(), Some(r#"{"ok":1}"#));
        assert_eq!(cache.stats(), (3, 1));

        cache.delete("rankings:*");
        assert!(cache.get("rankings:weekly").is_none());
        assert!(cache.get("rankings:monthly").is_none());
        assert_eq!(cache.get("site:config").as_deref(), Some(r#"{"ok":3}"#));
    }

    #[test]
    fn deletes_exact_key() {
        let cache = KvCache::new();
        cache.set("leaderboard:gifts".into(), "[]".into(), 30);
        cache.delete("leaderboard:gifts");
        assert!(cache.get("leaderboard:gifts").is_none());
    }
}
