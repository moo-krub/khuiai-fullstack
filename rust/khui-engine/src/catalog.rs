use std::sync::RwLock;
use std::time::Instant;

use crate::json::{escape_json_str, extract_string_field, extract_u64_field};

#[derive(Clone, Debug)]
pub struct IndexedCharacter {
    pub id: String,
    pub name_lower: String,
    pub tagline_lower: String,
    pub tags: Vec<String>,
    pub chat_count: u64,
    pub quest_count: u64,
    pub created_ts: u64,
    pub is_adult: bool,
    pub is_exclusive: bool,
}

pub struct CatalogIndex {
    items: RwLock<Vec<IndexedCharacter>>,
    cached_json: RwLock<Option<(Instant, String)>>,
}

impl CatalogIndex {
    pub fn new() -> Self {
        Self {
            items: RwLock::new(Vec::new()),
            cached_json: RwLock::new(None),
        }
    }

    pub fn count(&self) -> usize {
        self.items.read().map(|g| g.len()).unwrap_or(0)
    }

    /// Store raw pre-serialized JSON response with TTL so GET /api/characters can be served from Rust RAM in <0.5ms.
    pub fn set_cached_json(&self, json: String) {
        if let Ok(mut guard) = self.cached_json.write() {
            *guard = Some((Instant::now(), json));
        }
    }

    pub fn get_cached_json(&self, max_age_secs: u64) -> Option<String> {
        let guard = self.cached_json.read().ok()?;
        let (ts, data) = guard.as_ref()?;
        if ts.elapsed().as_secs() <= max_age_secs {
            Some(data.clone())
        } else {
            None
        }
    }

    pub fn invalidate_cache(&self) {
        if let Ok(mut guard) = self.cached_json.write() {
            *guard = None;
        }
    }

    /// Sync index from a compact newline-delimited payload:
    /// `id\tname\ttagline\ttags_csv\tchat_count\tquest_count\tcreated_ts\tis_adult(0/1)\tis_exclusive(0/1)`
    pub fn sync_tsv(&self, tsv: &str) -> (usize, u64) {
        let t0 = Instant::now();
        let mut parsed = Vec::with_capacity(512);
        for line in tsv.lines() {
            if line.is_empty() {
                continue;
            }
            let mut cols = line.split('\t');
            let Some(id) = cols.next() else { continue };
            if id.is_empty() {
                continue;
            }
            let name = cols.next().unwrap_or("");
            let tagline = cols.next().unwrap_or("");
            let tags_csv = cols.next().unwrap_or("");
            let chat_count = cols.next().and_then(|s| s.parse::<u64>().ok()).unwrap_or(0);
            let quest_count = cols.next().and_then(|s| s.parse::<u64>().ok()).unwrap_or(0);
            let created_ts = cols.next().and_then(|s| s.parse::<u64>().ok()).unwrap_or(0);
            let is_adult = cols.next().unwrap_or("0") == "1";
            let is_exclusive = cols.next().unwrap_or("0") == "1";

            let tags: Vec<String> = tags_csv
                .split(',')
                .map(|t| t.trim().to_lowercase())
                .filter(|t| !t.is_empty())
                .collect();

            parsed.push(IndexedCharacter {
                id: id.to_string(),
                name_lower: name.to_lowercase(),
                tagline_lower: tagline.to_lowercase(),
                tags,
                chat_count,
                quest_count,
                created_ts,
                is_adult,
                is_exclusive,
            });
        }
        let count = parsed.len();
        if let Ok(mut guard) = self.items.write() {
            *guard = parsed;
        }
        (count, t0.elapsed().as_micros() as u64)
    }

    pub fn search_from_json(&self, body: &str) -> String {
        let t0 = Instant::now();
        let query = extract_string_field(body, "query")
            .unwrap_or_default()
            .trim()
            .to_lowercase();
        let tags_csv = extract_string_field(body, "tags").unwrap_or_default();
        let sort = extract_string_field(body, "sort").unwrap_or_else(|| "popular".to_string());
        let safe_mode = extract_u64_field(body, "safe_mode").unwrap_or(0) == 1
            || body.contains("\"safe_mode\":true");
        let exclusive_only = extract_u64_field(body, "exclusive_only").unwrap_or(0) == 1
            || body.contains("\"exclusive_only\":true");
        let limit = extract_u64_field(body, "limit").unwrap_or(36).clamp(1, 500) as usize;
        let offset = extract_u64_field(body, "offset").unwrap_or(0) as usize;

        let req_tags: Vec<String> = tags_csv
            .split(',')
            .map(|t| t.trim().to_lowercase())
            .filter(|t| !t.is_empty())
            .collect();

        let guard = match self.items.read() {
            Ok(g) => g,
            Err(_) => {
                return r#"{"ids":[],"total":0,"elapsed_us":0,"engine":"khui-engine-rust"}"#
                    .to_string();
            }
        };

        let mut scored: Vec<(u64, &IndexedCharacter)> = Vec::with_capacity(guard.len());

        for ch in guard.iter() {
            if safe_mode && ch.is_adult {
                continue;
            }
            if exclusive_only && !ch.is_exclusive {
                continue;
            }
            if !req_tags.is_empty() && !req_tags.iter().all(|rt| ch.tags.iter().any(|t| t == rt)) {
                continue;
            }

            let mut score = 0u64;
            if !query.is_empty() {
                if ch.name_lower == query {
                    score = 1000;
                } else if ch.name_lower.starts_with(&query) {
                    score = 600;
                } else if ch.name_lower.contains(&query) {
                    score = 400;
                } else if ch.tagline_lower.contains(&query) {
                    score = 200;
                } else if ch.tags.iter().any(|t| t.contains(&query)) {
                    score = 150;
                } else {
                    continue;
                }
            }
            scored.push((score, ch));
        }

        match sort.as_str() {
            "new" => scored.sort_unstable_by(|a, b| {
                b.0.cmp(&a.0)
                    .then_with(|| b.1.created_ts.cmp(&a.1.created_ts))
                    .then_with(|| b.1.chat_count.cmp(&a.1.chat_count))
            }),
            "quests" => scored.sort_unstable_by(|a, b| {
                b.0.cmp(&a.0)
                    .then_with(|| b.1.quest_count.cmp(&a.1.quest_count))
                    .then_with(|| b.1.chat_count.cmp(&a.1.chat_count))
            }),
            _ => scored.sort_unstable_by(|a, b| {
                b.0.cmp(&a.0)
                    .then_with(|| b.1.chat_count.cmp(&a.1.chat_count))
            }),
        }

        let total = scored.len();
        let ids_json: Vec<String> = scored
            .into_iter()
            .skip(offset)
            .take(limit)
            .map(|(_, ch)| format!(r#""{}""#, escape_json_str(&ch.id)))
            .collect();

        let elapsed_us = t0.elapsed().as_micros() as u64;
        format!(
            r#"{{"ids":[{}],"total":{},"elapsed_us":{},"engine":"khui-engine-rust"}}"#,
            ids_json.join(","),
            total,
            elapsed_us
        )
    }

    /// Weighted Jaccard tag-similarity recommender over the in-memory character catalog.
    pub fn recommend_from_json(&self, body: &str) -> String {
        let t0 = Instant::now();
        let source_id = extract_string_field(body, "character_id").unwrap_or_default();
        let tags_csv = extract_string_field(body, "tags").unwrap_or_default();
        let safe_mode = extract_u64_field(body, "safe_mode").unwrap_or(0) == 1
            || body.contains("\"safe_mode\":true");
        let limit = extract_u64_field(body, "limit").unwrap_or(6).clamp(1, 20) as usize;

        let guard = match self.items.read() {
            Ok(g) => g,
            Err(_) => {
                return r#"{"ids":[],"elapsed_us":0,"engine":"khui-engine-rust"}"#.to_string();
            }
        };

        let mut source_tags: Vec<String> = guard
            .iter()
            .find(|c| c.id == source_id)
            .map(|c| c.tags.clone())
            .unwrap_or_default();

        if source_tags.is_empty() && !tags_csv.is_empty() {
            source_tags = tags_csv
                .split(',')
                .map(|t| t.trim().to_lowercase())
                .filter(|t| !t.is_empty())
                .collect();
        }

        let mut scored: Vec<(u64, u64, &IndexedCharacter)> = Vec::with_capacity(guard.len());
        for ch in guard.iter() {
            if ch.id == source_id {
                continue;
            }
            if safe_mode && ch.is_adult {
                continue;
            }

            let overlap = if !source_tags.is_empty() && !ch.tags.is_empty() {
                ch.tags
                    .iter()
                    .filter(|t| source_tags.iter().any(|st| st == *t))
                    .count() as u64
            } else {
                0
            };

            let union = (source_tags.len() + ch.tags.len()) as u64 - overlap;
            let jaccard = if union > 0 {
                (overlap * 1000) / union
            } else {
                0
            };
            let popularity_boost = ch.chat_count.min(100_000) / 500;
            let total_score = jaccard + popularity_boost;

            scored.push((total_score, ch.chat_count, ch));
        }

        scored.sort_unstable_by(|a, b| b.0.cmp(&a.0).then_with(|| b.1.cmp(&a.1)));

        let ids_json: Vec<String> = scored
            .into_iter()
            .take(limit)
            .map(|(_, _, ch)| format!(r#""{}""#, escape_json_str(&ch.id)))
            .collect();

        let elapsed_us = t0.elapsed().as_micros() as u64;
        format!(
            r#"{{"ids":[{}],"elapsed_us":{},"engine":"khui-engine-rust"}}"#,
            ids_json.join(","),
            elapsed_us
        )
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn indexes_and_filters_thai_characters() {
        let idx = CatalogIndex::new();
        let tsv = "c1\tคิริน อัลฟ่า\tบอดี้การ์ดกลิ่นสน\tอัลฟ่า,โรแมนติก\t15800\t3\t1700000000\t0\t1\nc2\tหลงเหว่ย\tเจ้าพ่อฮ่องกง\tมาเฟีย,18+\t16900\t3\t1700000100\t1\t1\n";
        let (count, _) = idx.sync_tsv(tsv);
        assert_eq!(count, 2);

        let res = idx.search_from_json(r#"{"query":"คิริน","safe_mode":true}"#);
        assert!(res.contains(r#""c1""#));
        assert!(!res.contains(r#""c2""#));

        let safe_all = idx.search_from_json(r#"{"safe_mode":true,"sort":"popular"}"#);
        assert!(safe_all.contains(r#""total":1"#));
    }

    #[test]
    fn recommends_similar_thai_characters_and_respects_safe_mode() {
        let idx = CatalogIndex::new();
        let tsv = [
            "c1\tคิริน\tอัลฟ่าอบอุ่น\tอัลฟ่า,โรแมนติก,ดราม่า\t10000\t3\t1700000000\t0\t1",
            "c2\tเรย์\tอีนิกม่า\tอัลฟ่า,โรแมนติก\t8000\t2\t1700000010\t0\t1",
            "c3\tหลงเหว่ย\tมาเฟีย18+\tมาเฟีย,18+\t20000\t1\t1700000020\t1\t1",
        ]
        .join("\n");
        idx.sync_tsv(&tsv);

        let rec = idx.recommend_from_json(r#"{"character_id":"c1","safe_mode":true,"limit":2}"#);
        assert!(rec.contains(r#""c2""#));
        assert!(!rec.contains(r#""c1""#));
        assert!(!rec.contains(r#""c3""#));
    }
}
