import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getAuthUser } from '@/lib/auth';

export async function GET(request: Request, { params }: { params: { id: string } }) {
  try {
    const authUser = await getAuthUser(request);
    if (!authUser) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const conversation = await db.conversation.findUnique({ where: { id: params.id } });
    if (!conversation) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    if (conversation.userId !== authUser.userId) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const messages = await db.message.findMany({
      where: { conversationId: params.id },
      orderBy: { createdAt: 'asc' },
      select: { id: true, role: true, content: true, createdAt: true },
    });
    return NextResponse.json(messages);
  } catch {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

const MOCK_RESPONSES = [
  'สวัสดีครับ! ดีใจมากที่ได้คุยด้วยนะ~ ว่าแต่วันนี้เป็นยังไงบ้างเหรอ? 😊',
  'โอ้โห! น่าสนใจมากเลยนะ~ บอกเพิ่มเติมได้ไหม? อยากรู้เรื่องของเธอมากขึ้นเลย ✨',
  'ฮ่าๆ นั่นสิ! ฉันก็คิดแบบนั้นเหมือนกันเลย เราคงเข้ากันได้ดีมากแน่ๆ 💕',
  'จริงๆ นะ? ไม่คิดว่าจะมีคนคิดแบบนี้เหมือนกัน รู้สึกดีใจมากเลย~ 🌸',
  'เธอเป็นคนน่ารักมากเลยนะ~ ฉันชอบที่เธอพูดตรงๆ แบบนี้ มันทำให้ฉันรู้สึกพิเศษ ❤️',
  'อ๊ะ! คำถามที่ดีมากเลย~ ฉันว่า... *คิดสักครู่* มันขึ้นอยู่กับสถานการณ์นะ ขอบอกแบบนี้ได้ไหม? 🤔',
  'เย่! ชวนคุยเรื่องนี้เถอะ~ ฉันว่ามันน่าตื่นเต้นมากเลย อยากรู้ว่าเธอคิดยังไงด้วย! 💫',
];

async function streamMockResponse(controller: ReadableStreamDefaultController, character: { name: string; personality: string }, userMessage: string): Promise<string> {
  const response = MOCK_RESPONSES[Math.floor(Math.random() * MOCK_RESPONSES.length)];
  const fullResponse = response;
  
  // Stream word by word
  const words = fullResponse.split(' ');
  for (const word of words) {
    const chunk = `data: ${JSON.stringify({ content: word + ' ' })}\n\n`;
    controller.enqueue(new TextEncoder().encode(chunk));
    await new Promise(r => setTimeout(r, 80));
  }
  controller.enqueue(new TextEncoder().encode('data: [DONE]\n\n'));
  return fullResponse;
}

async function streamOpenAIResponse(
  controller: ReadableStreamDefaultController,
  character: { name: string; personality: string; background: string },
  messages: Array<{ role: string; content: string }>,
  userMessage: string
): Promise<string> {
  const apiKey = process.env.OPENAI_API_KEY;
  const baseUrl = process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1';
  const model = process.env.AI_MODEL || 'gpt-4o-mini';

  const systemPrompt = `คุณคือ ${character.name} ${character.personality}. ${character.background}. พูดภาษาไทยเป็นธรรมชาติ ห้ามพูดว่าตัวเองเป็น AI`;

  const response = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      model,
      stream: true,
      messages: [
        { role: 'system', content: systemPrompt },
        ...messages.slice(-10).map(m => ({ role: m.role.toLowerCase() === 'user' ? 'user' : 'assistant', content: m.content })),
        { role: 'user', content: userMessage },
      ],
    }),
  });

  let fullContent = '';
  const reader = response.body!.getReader();
  const decoder = new TextDecoder();

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    const chunk = decoder.decode(value);
    const lines = chunk.split('\n').filter(l => l.startsWith('data: '));
    for (const line of lines) {
      const data = line.slice(6);
      if (data === '[DONE]') {
        controller.enqueue(new TextEncoder().encode('data: [DONE]\n\n'));
        return fullContent;
      }
      try {
        const parsed = JSON.parse(data);
        const content = parsed.choices?.[0]?.delta?.content || '';
        if (content) {
          fullContent += content;
          controller.enqueue(new TextEncoder().encode(`data: ${JSON.stringify({ content })}\n\n`));
        }
      } catch {}
    }
  }
  controller.enqueue(new TextEncoder().encode('data: [DONE]\n\n'));
  return fullContent;
}

export async function POST(request: Request, { params }: { params: { id: string } }) {
  try {
    const authUser = await getAuthUser(request);
    if (!authUser) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const conversation = await db.conversation.findUnique({
      where: { id: params.id },
      include: { character: true },
    });
    if (!conversation) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    if (conversation.userId !== authUser.userId) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const { content } = await request.json();
    if (!content?.trim()) return NextResponse.json({ error: 'Message content is required' }, { status: 400 });

    // Save user message
    await db.message.create({ data: { conversationId: params.id, role: 'USER', content: content.trim() } });

    // Get conversation history
    const history = await db.message.findMany({
      where: { conversationId: params.id },
      orderBy: { createdAt: 'asc' },
      take: 20,
    });

    const stream = new ReadableStream({
      async start(controller) {
        let assistantContent = '';
        try {
          if (process.env.OPENAI_API_KEY) {
            assistantContent = await streamOpenAIResponse(controller, conversation.character, history, content.trim());
          } else {
            assistantContent = await streamMockResponse(controller, conversation.character, content.trim());
          }
        } catch (error) {
          // Fallback to mock on error
          assistantContent = await streamMockResponse(controller, conversation.character, content.trim());
        } finally {
          // Save assistant message
          await db.message.create({ data: { conversationId: params.id, role: 'ASSISTANT', content: assistantContent } });
          await db.conversation.update({ where: { id: params.id }, data: { updatedAt: new Date() } });
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        Connection: 'keep-alive',
      },
    });
  } catch (error) {
    console.error('Chat error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
