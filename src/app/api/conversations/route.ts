import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getAuthUser } from '@/lib/auth';

export async function POST(request: Request) {
  try {
    const authUser = await getAuthUser(request);
    if (!authUser) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await request.json();
    const characterId = body.characterId || body.character_id;
    if (!characterId) return NextResponse.json({ error: 'characterId is required' }, { status: 400 });

    const character = await db.character.findUnique({ where: { id: characterId } });
    if (!character) return NextResponse.json({ error: 'Character not found' }, { status: 404 });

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
  } catch {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
