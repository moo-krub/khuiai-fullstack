use crate::rp_parser::{parse_roleplay, RpKind};

#[derive(Debug, Clone)]
pub struct AffinityReport {
    pub delta_romance: u32,
    pub delta_intimacy: u32,
    pub warmth_score: u32,
    pub mood: &'static str,
    pub mood_th: &'static str,
}

const AFFECTION_CUES: [&str; 17] = [
    "รัก", "ชอบ", "คิดถึง", "ยิ้ม", "กอด", "ห่วง", "จูบ", "น่ารัก", "ขอบคุณ",
    "หัวใจ", "อ้อน", "อบอุ่น", "love", "miss", "hug", "kiss", "smile",
];

const PLAYFUL_CUES: [&str; 10] = [
    "ฮ่า", "555", "แกล้ง", "กวน", "เขิน", "หยอก", "ตลก", "ขำ", "haha", "tease",
];

const DRAMATIC_CUES: [&str; 10] = [
    "โกรธ", "เกลียด", "หนี", "ทรยศ", "เสียใจ", "ร้องไห้", "ห้าม", "เลือด", "ดาบ", "ปืน",
];

const CURIOUS_CUES: [&str; 8] = [
    "ทำไม", "ยังไง", "เหรอ", "ไหม", "อะไร", "เล่า", "?", "why",
];

pub fn analyze_affinity(text: &str) -> AffinityReport {
    let lower = text.to_lowercase();
    let char_len = text.chars().count();

    let mut affection_hits = 0u32;
    for cue in AFFECTION_CUES {
        if lower.contains(cue) {
            affection_hits += 1;
        }
    }

    let mut playful_hits = 0u32;
    for cue in PLAYFUL_CUES {
        if lower.contains(cue) {
            playful_hits += 1;
        }
    }

    let mut dramatic_hits = 0u32;
    for cue in DRAMATIC_CUES {
        if lower.contains(cue) {
            dramatic_hits += 1;
        }
    }

    let mut curious_hits = 0u32;
    for cue in CURIOUS_CUES {
        if lower.contains(cue) {
            curious_hits += 1;
        }
    }

    // Parse roleplay richness to reward expressive narration/dialogue/thoughts.
    let nodes = parse_roleplay(text);
    let mut rp_bonus = 0u32;
    for node in &nodes {
        match node.kind {
            RpKind::Narration | RpKind::Speech => rp_bonus += 2,
            RpKind::Thought => rp_bonus += 3,
            RpKind::Gradient | RpKind::Underline | RpKind::Scene => rp_bonus += 1,
            RpKind::Text => {}
        }
    }
    rp_bonus = rp_bonus.min(8);

    let len_bonus = if char_len > 80 {
        5
    } else if char_len > 40 {
        5
    } else {
        0
    };

    let delta_romance = (6 + affection_hits * 6 + playful_hits * 2).min(24);
    let delta_intimacy = (15 + len_bonus + rp_bonus).min(28);
    let warmth_score = (35 + affection_hits * 18 + playful_hits * 10 + rp_bonus * 3)
        .saturating_sub(dramatic_hits * 12)
        .min(100);

    let (mood, mood_th) = if affection_hits > 0 && affection_hits >= dramatic_hits {
        ("affectionate", "อบอุ่น/โรแมนติก")
    } else if dramatic_hits > 0 {
        ("dramatic", "ดราม่า/เข้มข้น")
    } else if playful_hits > 0 {
        ("playful", "ขี้เล่น/สดใส")
    } else if curious_hits > 0 {
        ("curious", "ชวนคุย/สงสัย")
    } else {
        ("calm", "สงบ/เป็นธรรมชาติ")
    };

    AffinityReport {
        delta_romance,
        delta_intimacy,
        warmth_score,
        mood,
        mood_th,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn detects_affectionate_thai_rp() {
        let r = analyze_affinity("*ยิ้มและกอดเบาๆ* \"คิดถึงมากเลยนะ\"");
        assert_eq!(r.mood, "affectionate");
        assert!(r.delta_romance >= 12);
        assert!(r.delta_intimacy >= 19);
        assert!(r.warmth_score >= 70);
    }

    #[test]
    fn detects_dramatic_scene() {
        let r = analyze_affinity("*ชักดาบขึ้น* \"ห้ามหนีไปไหน!\"");
        assert_eq!(r.mood, "dramatic");
    }

    #[test]
    fn handles_calm_greeting() {
        let r = analyze_affinity("สวัสดีครับ");
        assert_eq!(r.mood, "calm");
        assert_eq!(r.delta_romance, 6);
        assert_eq!(r.delta_intimacy, 15);
    }
}
