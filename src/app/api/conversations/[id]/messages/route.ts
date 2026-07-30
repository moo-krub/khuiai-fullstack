import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { logRouteError, logWarning } from '@/lib/logger';
import { getAuthUser } from '@/lib/auth';
import { checkRateLimit } from '@/lib/rate-limit';
import {
  HISTORY_TURNS, CHAT_LIMIT, CHAT_WINDOW_MS, CHAT_DAILY_LIMIT, DAY_MS,
  streamMockResponse, streamOpenAIResponse,
} from '@/lib/chat-stream';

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
      select: { id: true, role: true, content: true, likedAt: true, imageUrl: true, createdAt: true },
    });
    return NextResponse.json(messages);
  } catch (error) {
    logRouteError('GET /api/conversations/[id]/messages', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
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

    // Checked after validation so a malformed request does not consume quota.
    const burst = checkRateLimit(`chat:min:${authUser.userId}`, CHAT_LIMIT, CHAT_WINDOW_MS);
    if (!burst.allowed) {
      return NextResponse.json(
        { error: 'ส่งข้อความเร็วเกินไป กรุณารอสักครู่' },
        { status: 429, headers: { 'Retry-After': String(burst.retryAfter) } }
      );
    }
    const daily = checkRateLimit(`chat:day:${authUser.userId}`, CHAT_DAILY_LIMIT, DAY_MS);
    if (!daily.allowed) {
      return NextResponse.json(
        { error: 'คุณคุยครบโควตาของวันนี้แล้ว พรุ่งนี้มาคุยกันต่อนะ' },
        { status: 429, headers: { 'Retry-After': String(daily.retryAfter) } }
      );
    }

    const userMessage = await db.message.create({
      data: { conversationId: params.id, role: 'USER', content: content.trim() },
    });

    // Take the most RECENT turns: ordering ascending with `take` returned the
    // oldest 20 messages instead, so past 20 messages a character was still being
    // told only how the conversation opened and never learned what was just said.
    // The message saved above is excluded because it is appended separately —
    // including it sent the user's line to the model twice.
    const recent = await db.message.findMany({
      where: { conversationId: params.id, id: { not: userMessage.id } },
      orderBy: { createdAt: 'desc' },
      take: HISTORY_TURNS,
      select: { role: true, content: true },
    });
    const history = recent.reverse();

    const stream = new ReadableStream({
      async start(controller) {
        let assistantContent = '';
        try {
          if (process.env.OPENAI_API_KEY) {
            assistantContent = await streamOpenAIResponse(
              controller,
              conversation.character,
              history,
              content.trim(),
              conversation.aiModel
            );
          } else {
            assistantContent = await streamMockResponse(controller, conversation.character, content.trim());
          }
        } catch (error) {
          // Every model in the chain refused before sending a token, so keep the
          // conversation alive with the scripted Thai reply.
          logRouteError('POST /api/conversations/[id]/messages', error);
          assistantContent = await streamMockResponse(controller, conversation.character, content.trim());
        } finally {
          // Save assistant message
          await db.message.create({ data: { conversationId: params.id, role: 'ASSISTANT', content: assistantContent } });
          await db.conversation.update({ where: { id: params.id }, data: { updatedAt: new Date() } });
          // Two messages were stored this turn. The detail header reads this counter
          // on every card, so it is kept on the character rather than counted each time.
          await db.character.update({
            where: { id: conversation.characterId },
            data: { messageCount: { increment: 2 } },
          });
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
    logRouteError('POST /api/conversations/[id]/messages', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
