import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { logRouteError, logWarning } from '@/lib/logger';
import { getAuthUser } from '@/lib/auth';
import { checkRateLimitWithRust } from '@/lib/rate-limit';
import {
  HISTORY_TURNS, CHAT_LIMIT, CHAT_WINDOW_MS, CHAT_DAILY_LIMIT, DAY_MS,
  hasAiCredentials, streamMockResponse, streamOpenAIResponse, type PlayerPersona,
} from '@/lib/chat-stream';
import { analyzeAffinityWithRust, budgetHistoryWithRust, sanitizeThaiTextWithRust } from '@/lib/rust-engine';
import { isValidUploadedImageUrl, loadUploadedImage } from '@/lib/upload-image';

function sanitizePersona(raw: unknown): PlayerPersona | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const name = typeof obj.name === 'string' ? obj.name.trim().slice(0, 60) : '';
  if (!name) return null;
  return {
    name,
    pronouns: typeof obj.pronouns === 'string' ? obj.pronouns.trim().slice(0, 40) : null,
    traits: typeof obj.traits === 'string' ? obj.traits.trim().slice(0, 200) : null,
    bio: typeof obj.bio === 'string' ? obj.bio.trim().slice(0, 400) : null,
  };
}

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const authUser = await getAuthUser(request);
    if (!authUser) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const conversation = await db.conversation.findUnique({ where: { id } });
    if (!conversation) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    if (conversation.userId !== authUser.userId) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const messages = await db.message.findMany({
      where: { conversationId: id },
      orderBy: { createdAt: 'asc' },
      select: { id: true, role: true, content: true, likedAt: true, imageUrl: true, createdAt: true },
    });
    return NextResponse.json(messages);
  } catch (error) {
    logRouteError('GET /api/conversations/[id]/messages', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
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
    if (conversation.userId !== authUser.userId) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const { content: rawContent, imageUrl: rawImageUrl, persona: rawPersona } = await request.json();
    const textContent = typeof rawContent === 'string' ? rawContent.trim() : '';
    const imageUrl =
      rawImageUrl === undefined || rawImageUrl === null || rawImageUrl === ''
        ? null
        : isValidUploadedImageUrl(rawImageUrl)
          ? rawImageUrl.trim()
          : undefined;
    if (imageUrl === undefined) {
      return NextResponse.json({ error: 'Invalid image URL' }, { status: 400 });
    }
    if (!textContent && !imageUrl) {
      return NextResponse.json({ error: 'Message content or image is required' }, { status: 400 });
    }
    const storedContent = textContent || '(ส่งรูปภาพ)';
    const modelPromptText = textContent
      ? imageUrl
        ? `${textContent}\n(แนบรูปภาพมาให้คุณดูด้วย ช่วยสังเกตรายละเอียดในรูปแล้วตอบกลับในบทบาท)`
        : textContent
      : 'ผู้เล่นส่งรูปภาพนี้ให้คุณดู ช่วยมองรายละเอียดในรูปแล้วตอบกลับในบทบาทของตัวละครอย่างเป็นธรรมชาติ';
    const userImage = await loadUploadedImage(imageUrl);
    const persona = sanitizePersona(rawPersona);

    // Checked after validation so a malformed request does not consume quota.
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

    const userMessage = await db.message.create({
      data: { conversationId: id, role: 'USER', content: storedContent, imageUrl },
    });

    // Take the most RECENT turns: ordering ascending with `take` returned the
    // oldest 20 messages instead, so past 20 messages a character was still being
    // told only how the conversation opened and never learned what was just said.
    // The message saved above is excluded because it is appended separately —
    // including it sent the user's line to the model twice.
    const recent = await db.message.findMany({
      where: { conversationId: id, id: { not: userMessage.id } },
      orderBy: { createdAt: 'desc' },
      take: HISTORY_TURNS,
      select: { role: true, content: true },
    });
    const budgeted = await budgetHistoryWithRust(
      recent.reverse(),
      Number(process.env.AI_HISTORY_TOKEN_BUDGET) || 2500
    );
    const history = budgeted.messages;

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
              persona,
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
            assistantContent = await streamMockResponse(controller, conversation.character, storedContent);
          }
        } catch (error) {
          // Every model in the chain refused before sending a token, so keep the
          // conversation alive with the scripted Thai reply.
          logRouteError('POST /api/conversations/[id]/messages', error);
          assistantContent = await streamMockResponse(controller, conversation.character, storedContent);
        } finally {
          // Sanitize via Rust Engine v0.3.0 before persisting to SQLite
          const sanitized = await sanitizeThaiTextWithRust(assistantContent);
          await db.message.create({ data: { conversationId: id, role: 'ASSISTANT', content: sanitized.text } });
          const clean = storedContent;
          const affinity = conversation.relationshipMode ? await analyzeAffinityWithRust(clean) : null;
          await db.conversation.update({
            where: { id },
            data: {
              updatedAt: new Date(),
              ...(affinity && {
                romance: { increment: affinity.deltaRomance },
                intimacy: { increment: affinity.deltaIntimacy },
              }),
            },
          });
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
