import { generateCompletionText, hasAiCredentials } from '@/lib/chat-stream';
import { sanitizeThaiTextLocal } from '@/lib/rust-engine';
import { logRouteError } from '@/lib/logger';

export interface SuggestionCharacter {
  name: string;
  personality?: string | null;
  scenario?: string | null;
  greeting?: string | null;
}

export function fallbackSuggestions(charName: string): string[] {
  return [
    `*ยิ้มมุมปากพลางขยับเข้าไปใกล้ ${charName} อีกก้าว* "พูดแบบนั้นออกมาแล้ว อย่าเพิ่งเปลี่ยนใจทีหลังล่ะ"`,
    `*สบตา ${charName} นิ่งๆ ด้วยแววตาอ่อนโยน* "ฉันอยู่ตรงนี้แล้ว มีอะไรอยากเล่าให้ฟังไหม?"`,
    `*เอียงคอมองอย่างสงสัยก่อนจะหัวเราะเบาๆ* "แล้วหลังจากนี้เธอคิดจะทำยังไงต่อเหรอ?"`,
  ];
}

export function parseSuggestions(raw: string): string[] {
  const cleaned = raw
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  const jsonStart = cleaned.indexOf('[');
  const jsonEnd = cleaned.lastIndexOf(']');
  if (jsonStart !== -1 && jsonEnd > jsonStart) {
    try {
      const arr = JSON.parse(cleaned.slice(jsonStart, jsonEnd + 1));
      if (Array.isArray(arr)) {
        const valid = arr
          .filter((item): item is string => typeof item === 'string')
          .map((s) => s.trim())
          .filter((s) => s.length >= 6);
        if (valid.length >= 2) return valid.slice(0, 3);
      }
    } catch {
      // fall through to line parser
    }
  }

  const lines = cleaned
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*(?:\d+[.)]|[-*•])\s*/, '').replace(/^["']|["']$/g, '').trim())
    .filter((line) => line.length >= 8 && !line.startsWith('{') && !line.startsWith('['));

  return lines.slice(0, 3);
}

export async function generateRoleplaySuggestions({
  character,
  history,
  personaName,
  notes,
  aiModel,
  logScope,
}: {
  character: SuggestionCharacter;
  history: Array<{ role: string; content: string }>;
  personaName?: string;
  notes?: string | null;
  aiModel?: string | null;
  logScope: string;
}): Promise<{ suggestions: string[]; source: 'ai' | 'fallback' }> {
  if (!hasAiCredentials()) {
    return { suggestions: fallbackSuggestions(character.name), source: 'fallback' };
  }

  const transcript =
    history.length > 0
      ? history
          .map((m) => `${m.role === 'USER' ? personaName || 'ผู้ใช้' : character.name}: ${m.content}`)
          .join('\n')
      : `${character.name}: ${character.greeting || `สวัสดี ฉันคือ ${character.name}`}`;

  const systemPrompt = [
    'คุณคือผู้ช่วยคิด "ตัวเลือกคำตอบสวมบทบาท (Roleplay)" สำหรับผู้เล่นที่จะตอบกลับตัวละครในฉากนี้',
    'สร้างตัวเลือกคำตอบภาษาไทย 3 ตัวเลือกที่แตกต่างอารมณ์กันอย่างชัดเจน:',
    '1) สายรุก / หยอกเย้า / ท้าทายตามบริบทของฉาก',
    '2) สายอ่อนโยน / เอาใจใส่ / โรแมนติก',
    '3) สายเดินเรื่อง / ตั้งคำถามชวนลุ้น / ลึกลับ',
    'กฎสำคัญ:',
    '- แต่ละตัวเลือกต้องเขียนในรูปแบบ: *การกระทำหรือสีหน้าสั้นๆ* "คำพูดที่เป็นธรรมชาติ"',
    '- เขียนในมุมมองของผู้เล่น (ไม่ใช่ตัวละคร) ความยาวกระชับ 1-2 ประโยค (ประมาณ 45-110 ตัวอักษร)',
    '- ให้กลมกลืนกับโทนเรื่อง สรรพนาม และสถานการณ์ล่าสุด',
    '- ใช้ภาษาไทยที่เป็นธรรมชาติ ห้ามหลุดตัวอักษรภาษาอื่นปนในคำภาษาไทย',
    '- ตอบกลับเป็น JSON array ของสตริง 3 รายการเท่านั้น ห้ามมีคำอธิบายอื่น เช่น ["*...* \\"...\\"", "*...* \\"...\\"", "*...* \\"...\\""]',
  ].join('\n');

  const userPrompt = [
    `ตัวละคร: ${character.name}`,
    character.personality ? `บุคลิกตัวละคร: ${character.personality}` : null,
    character.scenario ? `สถานการณ์: ${character.scenario}` : null,
    personaName ? `ชื่อผู้เล่น: ${personaName}` : null,
    notes?.trim() ? `ความทรงจำ/พล็อตสำคัญ: ${notes.trim().slice(0, 400)}` : null,
    '',
    'บทสนทนาล่าสุด:',
    transcript,
    '',
    'สร้างตัวเลือกคำตอบของผู้เล่น 3 ตัวเลือกเป็น JSON array:',
  ]
    .filter((line): line is string => line !== null)
    .join('\n');

  try {
    const raw = await generateCompletionText(systemPrompt, userPrompt, aiModel, 420);
    const parsed = parseSuggestions(raw).map((s) => sanitizeThaiTextLocal(s));
    if (parsed.length >= 2) {
      return { suggestions: parsed, source: 'ai' };
    }
  } catch (error) {
    logRouteError(`${logScope} (ai)`, error);
  }

  return { suggestions: fallbackSuggestions(character.name), source: 'fallback' };
}
