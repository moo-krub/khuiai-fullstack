/// Exact UTF-8-safe Rust port of Khui AI's roleplay markup parser (`src/lib/rp-markup.ts`).
///
/// Rules (checked in exact priority order):
/// - `/grad{...}/`      -> gradient
/// - `/underline{...}/` -> underline
/// - `[💭...]`          -> thought (strips leading `💭` and whitespace)
/// - `*...*`            -> narration
/// - `"..."`            -> speech
///
/// Unclosed delimiters remain literal text, and empty pairs (`**`, `""`) are ignored.

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum RpKind {
    Text,
    Narration,
    Speech,
    Gradient,
    Underline,
    Thought,
    Scene,
}

impl RpKind {
    pub fn as_str(&self) -> &'static str {
        match self {
            RpKind::Text => "text",
            RpKind::Narration => "narration",
            RpKind::Speech => "speech",
            RpKind::Gradient => "gradient",
            RpKind::Underline => "underline",
            RpKind::Thought => "thought",
            RpKind::Scene => "scene",
        }
    }
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct RpNode {
    pub kind: RpKind,
    pub value: String,
}

struct Rule {
    open: &'static str,
    close: &'static str,
    kind: RpKind,
    strip_thought: bool,
}

const RULES: [Rule; 6] = [
    Rule { open: "/grad{", close: "}/", kind: RpKind::Gradient, strip_thought: false },
    Rule { open: "/underline{", close: "}/", kind: RpKind::Underline, strip_thought: false },
    Rule { open: "[📍", close: "]", kind: RpKind::Scene, strip_thought: false },
    Rule { open: "[💭", close: "]", kind: RpKind::Thought, strip_thought: true },
    Rule { open: "*", close: "*", kind: RpKind::Narration, strip_thought: false },
    Rule { open: "\"", close: "\"", kind: RpKind::Speech, strip_thought: false },
];

pub fn parse_roleplay(input: &str) -> Vec<RpNode> {
    let mut nodes = Vec::new();
    let mut plain = String::new();
    let mut i = 0usize;
    let len = input.len();

    'outer: while i < len {
        let rest = &input[i..];

        for rule in &RULES {
            if !rest.starts_with(rule.open) {
                continue;
            }
            let from = i + rule.open.len();
            let Some(rel_end) = input[from..].find(rule.close) else {
                continue;
            };
            let end = from + rel_end;
            let mut slice = &input[from..end];
            if rule.strip_thought {
                slice = slice.strip_prefix('💭').unwrap_or(slice).trim_start();
            } else if rule.kind == RpKind::Scene {
                slice = slice.strip_prefix('📍').unwrap_or(slice).trim_start();
            }
            let trimmed = slice.trim();
            if trimmed.is_empty() {
                continue;
            }

            if !plain.is_empty() {
                nodes.push(RpNode {
                    kind: RpKind::Text,
                    value: std::mem::take(&mut plain),
                });
            }
            nodes.push(RpNode {
                kind: rule.kind.clone(),
                value: trimmed.to_string(),
            });
            i = end + rule.close.len();
            continue 'outer;
        }

        let ch = rest.chars().next().unwrap();
        plain.push(ch);
        i += ch.len_utf8();
    }

    if !plain.is_empty() {
        nodes.push(RpNode {
            kind: RpKind::Text,
            value: plain,
        });
    }

    nodes
}

pub fn plain_text(input: &str) -> String {
    let mut buf = String::new();
    for node in parse_roleplay(input) {
        buf.push_str(&node.value);
    }
    collapse_whitespace(&buf)
}

pub fn spoken_text(input: &str) -> String {
    let mut buf = String::new();
    for node in parse_roleplay(input) {
        if node.kind == RpKind::Thought || node.kind == RpKind::Scene {
            continue;
        }
        if !buf.is_empty() {
            buf.push(' ');
        }
        buf.push_str(&node.value);
    }
    collapse_whitespace(&buf)
}

fn collapse_whitespace(s: &str) -> String {
    s.split_whitespace().collect::<Vec<_>>().join(" ")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_narration_and_dialogue_in_thai() {
        let input = "*เขายืนพิงกำแพง* \"กลับดึกจังนะ\"";
        let nodes = parse_roleplay(input);
        assert_eq!(nodes.len(), 3);
        assert_eq!(nodes[0], RpNode { kind: RpKind::Narration, value: "เขายืนพิงกำแพง".into() });
        assert_eq!(nodes[1], RpNode { kind: RpKind::Text, value: " ".into() });
        assert_eq!(nodes[2], RpNode { kind: RpKind::Speech, value: "กลับดึกจังนะ".into() });
    }

    #[test]
    fn parses_rich_markup_and_thoughts() {
        let input = "/grad{แสงทอง}/ /underline{สัญญา}/ [💭 รักนะ]";
        let nodes = parse_roleplay(input);
        assert_eq!(nodes[0].kind, RpKind::Gradient);
        assert_eq!(nodes[0].value, "แสงทอง");
        assert_eq!(nodes[2].kind, RpKind::Underline);
        assert_eq!(nodes[2].value, "สัญญา");
        assert_eq!(nodes[4].kind, RpKind::Thought);
        assert_eq!(nodes[4].value, "รักนะ");
        assert_eq!(spoken_text(input), "แสงทอง สัญญา");
        assert_eq!(plain_text(input), "แสงทอง สัญญา รักนะ");
    }

    #[test]
    fn keeps_unclosed_and_empty_markers_literal() {
        assert_eq!(parse_roleplay("*ไม่ปิด"), vec![RpNode { kind: RpKind::Text, value: "*ไม่ปิด".into() }]);
        assert_eq!(parse_roleplay("****"), vec![RpNode { kind: RpKind::Text, value: "****".into() }]);
        assert_eq!(parse_roleplay("\"\""), vec![RpNode { kind: RpKind::Text, value: "\"\"".into() }]);
    }

    #[test]
    fn parses_scene_header_and_excludes_from_spoken_text() {
        let input = "[📍 โรงอาหาร | ⏰ 12:20 น.] *ยิ้ม* \"มาแล้วเหรอ\"";
        let nodes = parse_roleplay(input);
        assert_eq!(nodes[0].kind, RpKind::Scene);
        assert_eq!(nodes[0].value, "โรงอาหาร | ⏰ 12:20 น.");
        assert_eq!(spoken_text(input), "ยิ้ม มาแล้วเหรอ");
    }
}
