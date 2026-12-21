import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getAuthUser } from '@/lib/auth';
import { checkRateLimit } from '@/lib/rate-limit';
import { logRouteError } from '@/lib/logger';
import { generateCompletionText, hasAiCredentials } from '@/lib/chat-stream';
import { sanitizeThaiTextLocal } from '@/lib/rust-engine';

function fallbackSuggestions(charName: string): string[] {
  return [
    `*ยิ้มมุมปากพลางขยับเข้าไปใกล้ ${charName} อีกก้าว* "พูดแบบนั้นออกมาแล้ว อย่าเพิ่งเปลี่ยนใจทีหลังล่ะ"`,
    `*สบตา ${charName} นิ่งๆ ด้วยแววตาอ่อนโยน* "ฉันอยู่ตรงนี้แล้ว มีอะไรอยากเล่าให้ฟังไหม?"`,
    `*เอียงคอมองอย่างสงสัยก่อนจะหัวเราะเบาๆ* "แล้วหลังจากนี้เธอคิดจะทำยังไงต่อเหรอ?"`,
  ];
}

function parseSuggestions(raw: string): string[] {
  const cleaned = raw
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  // Try direct JSON array parse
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

  // Fallback: split numbered or bulleted lines
  const lines = cleaned
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*(?:\d+[.)]|[-*•])\s*/, '').replace(/^["']|["']$/g, '').trim())
    .filter((line) => line.length >= 8 && !line.startsWith('{') && !line.startsWith('['));

  return lines.slice(0, 3);
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const authUser = await getAuthUser(request);
    if (!authUser) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const conversation = await db.conversation.findUnique({
      where: { id },
      include: { character: true },
    });
    if (!conversation) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    if (conversation.userId !== authUser.userId) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const rate = checkRateLimit(`suggest:min:${authUser.userId}`, 30, 60_000);
    if (!rate.allowed) {
      return NextResponse.json({
        suggestions: fallbackSuggestions(conversation.character.name),
        source: 'fallback',
      });
    }

    const body = await request.json().catch(() => ({}));
    const personaName = typeof body?.persona?.name === 'string' ? body.persona.name.trim().slice(0, 60) : '';

    if (!hasAiCredentials()) {
      return NextResponse.json({
        suggestions: fallbackSuggestions(conversation.character.name),
        source: 'fallback',
      });
    }

    const recent = await db.message.findMany({
      where: { conversationId: id },
      orderBy: { createdAt: 'desc' },
      take: 6,
      select: { role: true, content: true },
    });
    const history = recent.reverse();

    const char = conversation.character;
    const transcript =
      history.length > 0
        ? history
            .map((m) => `${m.role === 'USER' ? personaName || 'ผู้ใช้' : char.name}: ${m.content}`)
            .join('\n')
        : `${char.name}: ${char.greeting || `สวัสดี ฉันคือ ${char.name}`}`;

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
      '- ตอบกลับเป็น JSON array ของสตริง 3 รายการเท่านั้น ห้ามมีคำอธิบายอื่น เช่น ["*...* \"...\"", "*...* \"...\"", "*...* \"...\""]',
    ].join('\n');

    const userPrompt = [
      `ตัวละคร: ${char.name}`,
      char.personality ? `บุคลิกตัวละคร: ${char.personality}` : null,
      char.scenario ? `สถานการณ์: ${char.scenario}` : null,
      personaName ? `ชื่อผู้เล่น: ${personaName}` : null,
      conversation.notes?.trim() ? `ความทรงจำ/พล็อตสำคัญ: ${conversation.notes.trim().slice(0, 400)}` : null,
      '',
      'บทสนทนาล่าสุด:',
      transcript,
      '',
      'สร้างตัวเลือกคำตอบของผู้เล่น 3 ตัวเลือกเป็น JSON array:',
    ]
      .filter((line): line is string => line !== null)
      .join('\n');

    try {
      const raw = await generateCompletionText(systemPrompt, userPrompt, conversation.aiModel, 420);
      const parsed = parseSuggestions(raw).map((s) => sanitizeThaiTextLocal(s));
      if (parsed.length >= 2) {
        return NextResponse.json({ suggestions: parsed, source: 'ai' });
      }
    } catch (error) {
      logRouteError('POST /api/conversations/[id]/suggestions (ai)', error);
    }

    return NextResponse.json({
      suggestions: fallbackSuggestions(char.name),
      source: 'fallback',
    });
  } catch (error) {
    logRouteError('POST /api/conversations/[id]/suggestions', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
