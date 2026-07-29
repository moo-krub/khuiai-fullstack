import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { logRouteError } from '@/lib/logger';
import { getAuthUser } from '@/lib/auth';

export async function POST(request: Request) {
  try {
    const authUser = await getAuthUser(request);
    if (!authUser) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await request.json();
    const characterId = body.characterId || body.character_id;
    if (!characterId) return NextResponse.json({ error: 'characterId is required' }, { status: 400 });

    const character = await db.character.findUnique({
      where: { id: characterId },
      select: { id: true, name: true, isPublic: true, creatorId: true },
    });
    if (!character) return NextResponse.json({ error: 'Character not found' }, { status: 404 });
    // GET /api/characters/:id already refuses private characters to non-owners.
    // Without the same check here, anyone holding the id could open a chat and
    // read the creator's private personality back through the AI's replies.
    if (!character.isPublic && character.creatorId !== authUser.userId) {
      return NextResponse.json({ error: 'Private character access forbidden' }, { status: 403 });
    }

    // Get or create conversation
    let conversation = await db.conversation.findFirst({
      where: { userId: authUser.userId, characterId },
      orderBy: { updatedAt: 'desc' },
    });

    if (!conversation) {
      conversation = await db.conversation.create({
        data: {
          userId: authUser.userId,
          characterId,
          title: `แชทกับ ${character.name}`,
        },
      });
      // Increment chat count
      await db.character.update({ where: { id: characterId }, data: { chatCount: { increment: 1 } } });
    }

    return NextResponse.json({ conversation }, { status: 201 });
  } catch (error) {
    logRouteError('POST /api/conversations', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
