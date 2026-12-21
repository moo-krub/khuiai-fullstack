/// UTF-8-safe Thai roleplay text sanitizer for Khui AI.
///
/// Small LLMs occasionally hallucinate stray foreign-script characters inside Thai words
/// (for example Arabic `سة` inside `หัวเราะ` -> `หัวسةเบาๆ`). This module strips those
/// unexpected scripts while preserving Thai, Latin/ASCII, common punctuation/symbols,
/// variation selectors, and Emoji.
pub fn is_allowed_char(ch: char) -> bool {
    let cp = ch as u32;
    matches!(
        cp,
        0x0009..=0x000D // tab, LF, CR
            | 0x0020..=0x007E // printable ASCII
            | 0x00A0..=0x00FF // Latin-1 Supplement (©, °, ×, accented Latin)
            | 0x0E00..=0x0E7F // Thai block
            | 0x2000..=0x2BFF // General punctuation, arrows, box/math/misc symbols, dingbats
            | 0xFE00..=0xFE0F // Emoji variation selectors
            | 0x1F000..=0x1FFFF // Emoji & pictographs
    )
}

pub fn sanitize_thai_rp(input: &str) -> (String, usize) {
    let mut out = String::with_capacity(input.len());
    let mut removed = 0usize;
    let mut last_was_space = false;

    for ch in input.chars() {
        if is_allowed_char(ch) {
            if ch == ' ' {
                // Collapse accidental double spaces only when we stripped something nearby,
                // while preserving intentional indentation / newlines cleanly.
                if last_was_space && removed > 0 {
                    continue;
                }
                last_was_space = true;
            } else {
                last_was_space = false;
            }
            out.push(ch);
        } else {
            removed += 1;
        }
    }

    (out, removed)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn keeps_clean_thai_english_and_emoji() {
        let sample = "สวัสดีครับ Hello world! ✨😊💭 — “โอเคเลย”";
        let (clean, removed) = sanitize_thai_rp(sample);
        assert_eq!(clean, sample);
        assert_eq!(removed, 0);
    }

    #[test]
    fn strips_stray_arabic_inside_thai_word() {
        let sample = "หัวسةเบาๆ";
        let (clean, removed) = sanitize_thai_rp(sample);
        assert_eq!(clean, "หัวเบาๆ");
        assert_eq!(removed, 2);
    }

    #[test]
    fn preserves_roleplay_markup_and_thoughts() {
        let sample = "*ยิ้มบางๆ* \"อย่ารีบไปนักสิ\" [💭 ดีใจที่เธอยังอยู่] /grad{สัญญา}/";
        let (clean, removed) = sanitize_thai_rp(sample);
        assert_eq!(clean, sample);
        assert_eq!(removed, 0);
    }

    #[test]
    fn strips_cyrillic_and_cjk_and_keeps_newlines() {
        let sample = "บรรทัดแรก привет\nบรรทัดสอง 你好";
        let (clean, removed) = sanitize_thai_rp(sample);
        assert_eq!(clean, "บรรทัดแรก \nบรรทัดสอง ");
        assert_eq!(removed, 8);
    }
}
