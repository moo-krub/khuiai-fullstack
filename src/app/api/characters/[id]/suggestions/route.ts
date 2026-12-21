import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getAuthUser } from '@/lib/auth';
import { checkRateLimitWithRust } from '@/lib/rate-limit';
import { logRouteError } from '@/lib/logger';
import { fallbackSuggestions, generateRoleplaySuggestions } from '@/lib/suggestions';

/**
 * Draft-mode reply suggestions for a character BEFORE any conversation is created.
 * Prevents ghost 0-message conversations when users merely preview a character's chat screen.
 */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const authUser = await getAuthUser(request);
    if (!authUser) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const character = await db.character.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        personality: true,
        scenario: true,
        greeting: true,
        isPublic: true,
        creatorId: true,
      },
    });
    if (!character) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    if (!character.isPublic && character.creatorId !== authUser.userId) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const rate = await checkRateLimitWithRust(`suggest:min:${authUser.userId}`, 30, 60_000);
    if (!rate.allowed) {
      return NextResponse.json({
        suggestions: fallbackSuggestions(character.name),
        source: 'fallback',
      });
    }

    const body = await request.json().catch(() => ({}));
    const personaName = typeof body?.persona?.name === 'string' ? body.persona.name.trim().slice(0, 60) : '';

    const result = await generateRoleplaySuggestions({
      character,
      history: [],
      personaName,
      logScope: 'POST /api/characters/[id]/suggestions',
    });

    return NextResponse.json(result);
  } catch (error) {
    logRouteError('POST /api/characters/[id]/suggestions', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
