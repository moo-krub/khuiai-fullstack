use std::fmt::Write as _;

/// Minimal, UTF-8-safe JSON string escaper with zero external dependencies.
pub fn escape_json_str(input: &str) -> String {
    let mut out = String::with_capacity(input.len() + 2);
    for ch in input.chars() {
        match ch {
            '"' => out.push_str("\\\""),
            '\\' => out.push_str("\\\\"),
            '\n' => out.push_str("\\n"),
            '\r' => out.push_str("\\r"),
            '\t' => out.push_str("\\t"),
            c if (c as u32) < 0x20 => {
                let _ = write!(out, "\\u{:04x}", c as u32);
            }
            c => out.push(c),
        }
    }
    out
}

/// Extracts a string field value from a flat JSON object body (handles `\uXXXX`, `\"`, `\n`, Thai UTF-8).
pub fn extract_string_field(body: &str, key: &str) -> Option<String> {
    let needle = format!("\"{}\"", key);
    let mut search_from = 0;

    while let Some(pos) = body[search_from..].find(&needle) {
        let abs = search_from + pos + needle.len();
        let rest = body[abs..].trim_start();
        if let Some(after_colon) = rest.strip_prefix(':') {
            let val = after_colon.trim_start();
            if let Some(after_quote) = val.strip_prefix('"') {
                return parse_json_string(after_quote);
            }
            return None;
        }
        search_from = abs;
    }
    None
}

fn parse_json_string(s: &str) -> Option<String> {
    let mut out = String::new();
    let mut chars = s.chars();
    while let Some(ch) = chars.next() {
        match ch {
            '"' => return Some(out),
            '\\' => {
                let esc = chars.next()?;
                match esc {
                    '"' => out.push('"'),
                    '\\' => out.push('\\'),
                    '/' => out.push('/'),
                    'b' => out.push('\u{0008}'),
                    'f' => out.push('\u{000C}'),
                    'n' => out.push('\n'),
                    'r' => out.push('\r'),
                    't' => out.push('\t'),
                    'u' => {
                        let mut hex = String::with_capacity(4);
                        for _ in 0..4 {
                            hex.push(chars.next()?);
                        }
                        if let Ok(code) = u32::from_str_radix(&hex, 16) {
                            if (0xD800..=0xDBFF).contains(&code) {
                                // UTF-16 surrogate pair
                                if chars.next() == Some('\\') && chars.next() == Some('u') {
                                    let mut low_hex = String::with_capacity(4);
                                    for _ in 0..4 {
                                        low_hex.push(chars.next()?);
                                    }
                                    if let Ok(low) = u32::from_str_radix(&low_hex, 16) {
                                        let cp = 0x10000
                                            + ((code - 0xD800) << 10)
                                            + (low.saturating_sub(0xDC00));
                                        if let Some(c) = char::from_u32(cp) {
                                            out.push(c);
                                        }
                                    }
                                }
                            } else if let Some(c) = char::from_u32(code) {
                                out.push(c);
                            }
                        }
                    }
                    other => out.push(other),
                }
            }
            c => out.push(c),
        }
    }
    None
}

/// Extracts an unsigned integer field from a flat JSON object body.
pub fn extract_u64_field(body: &str, key: &str) -> Option<u64> {
    let needle = format!("\"{}\"", key);
    let pos = body.find(&needle)?;
    let rest = body[pos + needle.len()..].trim_start();
    let val = rest.strip_prefix(':')?.trim_start();
    let digits: String = val.chars().take_while(|c| c.is_ascii_digit()).collect();
    digits.parse::<u64>().ok()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn extracts_thai_and_escaped_text() {
        let raw = r#"{"text": "*ยิ้มเบาๆ* \"สวัสดี\"\n[💭 ดีใจจัง]"}"#;
        let parsed = extract_string_field(raw, "text").unwrap();
        assert_eq!(parsed, "*ยิ้มเบาๆ* \"สวัสดี\"\n[💭 ดีใจจัง]");
    }

    #[test]
    fn extracts_unicode_surrogate_emoji() {
        let raw = r#"{"text": "[\uD83D\uDCAD \u0E23\u0E31\u0E01]"}"#;
        let parsed = extract_string_field(raw, "text").unwrap();
        assert_eq!(parsed, "[💭 รัก]");
    }

    #[test]
    fn extracts_iterations() {
        let raw = r#"{"iterations": 10000}"#;
        assert_eq!(extract_u64_field(raw, "iterations"), Some(10000));
    }
}
