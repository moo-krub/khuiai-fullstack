import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { logRouteError } from '@/lib/logger';
import { getAuthUser } from '@/lib/auth';
import { checkRateLimitWithRust } from '@/lib/rate-limit';
import {
  HISTORY_TURNS, CHAT_LIMIT, CHAT_WINDOW_MS, CHAT_DAILY_LIMIT, DAY_MS,
  hasAiCredentials, streamMockResponse, streamOpenAIResponse,
} from '@/lib/chat-stream';
import { budgetHistoryWithRust, sanitizeThaiTextWithRust } from '@/lib/rust-engine';
import { loadUploadedImage } from '@/lib/upload-image';

/**
 * Ask for a different reply.
 *
 * The target may be either the reply to replace, or the reader's own line to answer again
 * — the edit flow needs the second form, because after rewording a message its old answer
 * is gone and a fresh one has to be generated without creating a duplicate message.
 *
 * Either way the superseded reply is deleted before the new one streams, so the history
 * the model sees never contains the answer it is being asked to replace — otherwise it
 * tends to repeat itself, or worse, react to its own discarded line as if the reader had
 * said it.
 *
 * A regeneration costs a full model call, so it goes through the same burst and daily
 * limits as a new message. Without that, a reader holding down "regenerate" could spend
 * the platform's shared daily quota without ever sending a message.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string; messageId: string }> }
) {
  try {
    const { id, messageId } = await params;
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

    const target = await db.message.findUnique({
      where: { id: messageId },
      select: { id: true, conversationId: true, role: true, createdAt: true },
    });
    if (!target || target.conversationId !== id) {
      return NextResponse.json({ error: 'Message not found' }, { status: 404 });
    }
    // Given a reply, the line being answered is the most recent user message before it.
    // Given a user message, that message *is* the line being answered.
    const prompt =
      target.role === 'USER'
        ? await db.message.findUnique({
            where: { id: target.id },
            select: { id: true, content: true, imageUrl: true, createdAt: true },
          })
        : await db.message.findFirst({
            where: { conversationId: id, role: 'USER', createdAt: { lt: target.createdAt } },
            orderBy: { createdAt: 'desc' },
            select: { id: true, content: true, imageUrl: true, createdAt: true },
          });
    if (!prompt) {
      return NextResponse.json({ error: 'Nothing to reply to' }, { status: 400 });
    }

    const burst = await checkRateLimitWithRust(`chat:min:${authUser.userId}`, CHAT_LIMIT, CHAT_WINDOW_MS);
    if (!burst.allowed) {
      return NextResponse.json(
        { error: 'ส่งข้อความเร็วเกินไป กรุณารอสักครู่' },
        { status: 429, headers: { 'Retry-After': String(burst.retryAfter) } }
      );
    }
    const daily = await checkRateLimitWithRust(`chat:day:${authUser.userId}`, CHAT_DAILY_LIMIT, DAY_MS);
    if (!daily.allowed) {
      return NextResponse.json(
        { error: 'คุณคุยครบโควตาของวันนี้แล้ว พรุ่งนี้มาคุยกันต่อนะ' },
        { status: 429, headers: { 'Retry-After': String(daily.retryAfter) } }
      );
    }

    // Everything after the line being answered goes: the old reply, and any later
    // exchange that branched off it and would otherwise be spliced onto a reply it no
    // longer follows from. The reader's own line is kept.
    await db.message.deleteMany({
      where: { conversationId: id, createdAt: { gt: prompt.createdAt } },
    });

    const recent = await db.message.findMany({
      where: { conversationId: id, id: { not: prompt.id } },
      orderBy: { createdAt: 'desc' },
      take: HISTORY_TURNS,
      select: { role: true, content: true },
    });
    const budgeted = await budgetHistoryWithRust(
      recent.reverse(),
      Number(process.env.AI_HISTORY_TOKEN_BUDGET) || 2500
    );
    const history = budgeted.messages;
    const userImage = await loadUploadedImage(prompt.imageUrl);
    const modelPromptText =
      prompt.imageUrl && prompt.content === '(ส่งรูปภาพ)'
        ? 'ผู้เล่นส่งรูปภาพนี้ให้คุณดู ช่วยมองรายละเอียดในรูปแล้วตอบกลับในบทบาทของตัวละครอย่างเป็นธรรมชาติ'
        : prompt.content;

    const stream = new ReadableStream({
      async start(controller) {
        let assistantContent = '';
        try {
          if (hasAiCredentials()) {
            assistantContent = await streamOpenAIResponse(
              controller,
              conversation.character,
              history,
              modelPromptText,
              conversation.aiModel,
              null,
              {
                relationshipStatus: conversation.relationshipStatus,
                romance: conversation.romance,
                intimacy: conversation.intimacy,
                relationshipMode: conversation.relationshipMode,
                notes: conversation.notes,
              },
              userImage
            );
          } else {
            assistantContent = await streamMockResponse(controller, conversation.character, prompt.content);
          }
        } catch (error) {
          logRouteError('POST /api/conversations/[id]/messages/[messageId]/regenerate', error);
          assistantContent = await streamMockResponse(controller, conversation.character, prompt.content);
        } finally {
          const sanitized = await sanitizeThaiTextWithRust(assistantContent);
          await db.message.create({
            data: { conversationId: id, role: 'ASSISTANT', content: sanitized.text },
          });
          await db.conversation.update({ where: { id }, data: { updatedAt: new Date() } });
          // One message replaced one message, so the character's counter does not move.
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
    logRouteError('POST /api/conversations/[id]/messages/[messageId]/regenerate', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
