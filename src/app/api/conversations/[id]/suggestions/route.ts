import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getAuthUser } from '@/lib/auth';
import { checkRateLimitWithRust } from '@/lib/rate-limit';
import { logRouteError } from '@/lib/logger';
import { fallbackSuggestions, generateRoleplaySuggestions } from '@/lib/suggestions';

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

    const rate = await checkRateLimitWithRust(`suggest:min:${authUser.userId}`, 30, 60_000);
    if (!rate.allowed) {
      return NextResponse.json({
        suggestions: fallbackSuggestions(conversation.character.name),
        source: 'fallback',
      });
    }

    const body = await request.json().catch(() => ({}));
    const personaName = typeof body?.persona?.name === 'string' ? body.persona.name.trim().slice(0, 60) : '';

    const recent = await db.message.findMany({
      where: { conversationId: id },
      orderBy: { createdAt: 'desc' },
      take: 6,
      select: { role: true, content: true },
    });

    const result = await generateRoleplaySuggestions({
      character: conversation.character,
      history: recent.reverse(),
      personaName,
      notes: conversation.notes,
      aiModel: conversation.aiModel,
      logScope: 'POST /api/conversations/[id]/suggestions',
    });

    return NextResponse.json(result);
  } catch (error) {
    logRouteError('POST /api/conversations/[id]/suggestions', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
