use std::time::Instant;

use crate::json::extract_string_field;

/// Fast Thai + Latin token estimator for LLM prompt budgeting.
/// Thai script averages ~1.5-2.0 chars/token in Gemini/BPE tokenizers;
/// ASCII/Latin words average ~4 chars/token.
pub fn estimate_tokens(text: &str) -> u64 {
    let mut thai_chars = 0u64;
    let mut other_chars = 0u64;
    for ch in text.chars() {
        let code = ch as u32;
        if (0x0E00..=0x0E7F).contains(&code) {
            thai_chars += 1;
        } else if !ch.is_whitespace() {
            other_chars += 1;
        }
    }
    let thai_tokens = (thai_chars + 1) / 2;
    let other_tokens = (other_chars + 3) / 4;
    (thai_tokens + other_tokens).max(1)
}

pub fn handle_token_estimate(body: &str) -> String {
    let t0 = Instant::now();
    let text = extract_string_field(body, "text").unwrap_or_default();
    let tokens = estimate_tokens(&text);
    let chars = text.chars().count();
    let elapsed_us = t0.elapsed().as_micros() as u64;
    format!(
        r#"{{"estimated_tokens":{},"chars":{},"elapsed_us":{},"engine":"khui-engine-rust"}}"#,
        tokens, chars, elapsed_us
    )
}

/// Smart conversation history trimmer using TSV input:
/// Line 1: `max_tokens=<N>` (default 2500, clamped 200..=32000)
/// Following lines: `<idx>\t<message_text>` in chronological order.
/// Always keeps the latest turns (minimum 2 if present), plus message 0 (opening scene)
/// if budget remains.
pub fn handle_budget_history(body: &str) -> String {
    let t0 = Instant::now();
    let mut max_tokens = 2500u64;
    let mut items: Vec<(usize, u64)> = Vec::new();

    for line in body.lines() {
        if line.is_empty() {
            continue;
        }
        if let Some(val) = line.strip_prefix("max_tokens=") {
            max_tokens = val.trim().parse::<u64>().unwrap_or(2500).clamp(200, 32_000);
            continue;
        }
        if let Some((idx_str, text)) = line.split_once('\t') {
            if let Ok(idx) = idx_str.trim().parse::<usize>() {
                items.push((idx, estimate_tokens(text)));
            }
        }
    }

    let total_items = items.len();
    let mut chosen: Vec<usize> = Vec::with_capacity(total_items);
    let mut used = 0u64;

    // Scan newest -> oldest, always keeping at least the 2 most recent turns.
    for (pos, &(idx, tok)) in items.iter().enumerate().rev() {
        let from_end = total_items - 1 - pos;
        if from_end < 2 || used + tok <= max_tokens {
            chosen.push(idx);
            used += tok;
        } else {
            break;
        }
    }

    // If the opening scene (first item) was not yet included and fits, keep it for continuity.
    if let Some(&(first_idx, first_tok)) = items.first() {
        if !chosen.contains(&first_idx) && used + first_tok <= max_tokens {
            chosen.push(first_idx);
            used += first_tok;
        }
    }

    chosen.sort_unstable();
    let dropped = total_items.saturating_sub(chosen.len());
    let ids_json: Vec<String> = chosen.iter().map(|i| i.to_string()).collect();
    let elapsed_us = t0.elapsed().as_micros() as u64;

    format!(
        r#"{{"keep_indices":[{}],"total_tokens":{},"dropped":{},"elapsed_us":{},"engine":"khui-engine-rust"}}"#,
        ids_json.join(","),
        used,
        dropped,
        elapsed_us
    )
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn estimates_thai_and_english_tokens() {
        let t = estimate_tokens("สวัสดีครับ Hello world");
        assert!(t >= 5 && t <= 20);
    }

    #[test]
    fn trims_old_turns_while_keeping_latest_and_opening() {
        let long_thai = "ก".repeat(300); // ~150 tokens each
        let payload = format!(
            "max_tokens=400\n0\tเปิดฉาก\n1\t{}\n2\t{}\n3\t{}\n4\tล่าสุดหนึ่ง\n5\tล่าสุดสอง\n",
            long_thai, long_thai, long_thai
        );
        let res = handle_budget_history(&payload);
        assert!(res.contains(r#""keep_indices":[0,2,3,4,5]"#));
        assert!(res.contains(r#""dropped":1"#));
    }
}
