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

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn estimates_thai_and_english_tokens() {
        let t = estimate_tokens("สวัสดีครับ Hello world");
        assert!(t >= 5 && t <= 20);
    }
}
