import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { logRouteError } from '@/lib/logger';
import { getAuthUser } from '@/lib/auth';

export async function GET(request: Request, { params }: { params: { id: string } }) {
  try {
    const authUser = await getAuthUser(request);
    const character = await db.character.findUnique({
      where: { id: params.id },
      include: { creator: { select: { id: true, username: true, avatarUrl: true } } },
    });
    if (!character) return NextResponse.json({ error: 'Character not found' }, { status: 404 });

    if (!character.isPublic && character.creatorId !== authUser?.userId) {
      return NextResponse.json({ error: 'Private character access forbidden' }, { status: 403 });
    }

    return NextResponse.json({ character, ...character });
  } catch (error) {
    logRouteError('GET /api/characters/[id]', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function PUT(request: Request, { params }: { params: { id: string } }) {
  try {
    const authUser = await getAuthUser(request);
    if (!authUser) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const character = await db.character.findUnique({ where: { id: params.id } });
    if (!character) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    if (character.creatorId !== authUser.userId) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const body = await request.json();
    const { name, personality, background, greeting, avatarUrl, avatar_url, isPublic, is_public } = body;
    const finalAvatar = avatarUrl !== undefined ? avatarUrl : avatar_url;
    const finalPublic = isPublic !== undefined ? isPublic : is_public;

    const updated = await db.character.update({
      where: { id: params.id },
      data: {
        ...(name && { name }),
        ...(personality && { personality }),
        ...(background !== undefined && { background }),
        ...(greeting !== undefined && { greeting }),
        ...(finalAvatar !== undefined && { avatarUrl: finalAvatar }),
        ...(finalPublic !== undefined && { isPublic: finalPublic }),
      },
    });
    return NextResponse.json({ character: updated, ...updated });
  } catch (error) {
    logRouteError('PUT /api/characters/[id]', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(request: Request, { params }: { params: { id: string } }) {
  try {
    const authUser = await getAuthUser(request);
    if (!authUser) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const character = await db.character.findUnique({ where: { id: params.id } });
    if (!character) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    if (character.creatorId !== authUser.userId) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    await db.character.delete({ where: { id: params.id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    logRouteError('DELETE /api/characters/[id]', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
