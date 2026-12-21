import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { logRouteError } from '@/lib/logger';
import { getAuthUser } from '@/lib/auth';
import { invalidateRustCatalogCache, recommendCharactersWithRust, rustKvDelete } from '@/lib/rust-engine';

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const authUser = await getAuthUser(request);
    const character = await db.character.findUnique({
      where: { id },
      include: {
        creator: { select: { id: true, username: true, displayName: true, avatarUrl: true } },
        // Everything the detail view shows: the picture gallery it pages through, the
        // per-emotion portraits, and the secondary cast.
        images: { orderBy: { sortOrder: 'asc' }, select: { id: true, url: true, sortOrder: true } },
        emojis: { orderBy: { sortOrder: 'asc' }, select: { id: true, emotion: true, url: true } },
        supportCast: {
          orderBy: { sortOrder: 'asc' },
          select: { id: true, name: true, avatarUrl: true, description: true },
        },
      },
    });
    if (!character) return NextResponse.json({ error: 'Character not found' }, { status: 404 });

    if (!character.isPublic && character.creatorId !== authUser?.userId) {
      return NextResponse.json({ error: 'Private character access forbidden' }, { status: 403 });
    }

    // Whether *this* viewer has liked or bookmarked it, so the buttons render in the
    // right state. Anonymous viewers get false rather than a query.
    const [liked, bookmarked] = authUser
      ? await Promise.all([
          db.characterLike.findUnique({
            where: { userId_characterId: { userId: authUser.userId, characterId: character.id } },
            select: { id: true },
          }),
          db.characterBookmark.findUnique({
            where: { userId_characterId: { userId: authUser.userId, characterId: character.id } },
            select: { id: true },
          }),
        ])
      : [null, null];

    const moreFromCreator = character.creatorId
      ? await db.character.findMany({
          where: {
            creatorId: character.creatorId,
            isPublic: true,
            id: { not: character.id },
          },
          orderBy: { chatCount: 'desc' },
          take: 6,
          select: {
            id: true,
            name: true,
            tagline: true,
            avatarUrl: true,
            chatCount: true,
            isAdult: true,
            isExclusive: true,
          },
        })
      : [];

    const recIds = await recommendCharactersWithRust(character.id, character.tags, 6);
    const similarRaw = recIds.length > 0
      ? await db.character.findMany({
          where: { id: { in: recIds }, isPublic: true },
          select: {
            id: true,
            name: true,
            tagline: true,
            avatarUrl: true,
            chatCount: true,
            isAdult: true,
            isExclusive: true,
          },
        })
      : [];
    const similarCharacters = recIds
      .map((recId) => similarRaw.find((c) => c.id === recId))
      .filter((c): c is NonNullable<typeof c> => Boolean(c));

    const payload = {
      ...character,
      moreFromCreator,
      similarCharacters,
      viewer: { hasLiked: Boolean(liked), hasBookmarked: Boolean(bookmarked) },
    };

    return NextResponse.json({ character: payload, ...payload });
  } catch (error) {
    logRouteError('GET /api/characters/[id]', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const authUser = await getAuthUser(request);
    if (!authUser) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const character = await db.character.findUnique({ where: { id } });
    if (!character) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    if (character.creatorId !== authUser.userId) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const body = await request.json();
    const { name, personality, background, greeting, avatarUrl, avatar_url, isPublic, is_public } = body;
    const finalAvatar = avatarUrl !== undefined ? avatarUrl : avatar_url;
    const finalPublic = isPublic !== undefined ? isPublic : is_public;
    // These three were accepted on create but not on edit, so a creator could never change
    // them afterwards — including the 18+ mark, which is what unlocks the adult direction
    // in the system prompt.
    const rawAdult = body.isAdult ?? body.is_adult;
    const finalAdult = typeof rawAdult === 'boolean' ? rawAdult : undefined;
    const rawScenario = body.scenario;
    const rawRoleTemplate = body.roleTemplate ?? body.role_template;

    const updated = await db.character.update({
      where: { id },
      data: {
        ...(name && { name }),
        ...(personality && { personality }),
        ...(background !== undefined && { background }),
        ...(greeting !== undefined && { greeting }),
        ...(finalAvatar !== undefined && { avatarUrl: finalAvatar }),
        ...(finalPublic !== undefined && { isPublic: finalPublic }),
        ...(finalAdult !== undefined && { isAdult: finalAdult }),
        ...(typeof rawScenario === 'string' && { scenario: rawScenario }),
        ...(typeof rawRoleTemplate === 'string' && { roleTemplate: rawRoleTemplate }),
      },
    });
    invalidateRustCatalogCache();
    rustKvDelete('rankings:weekly');
    return NextResponse.json({ character: updated, ...updated });
  } catch (error) {
    logRouteError('PUT /api/characters/[id]', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const authUser = await getAuthUser(request);
    if (!authUser) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const character = await db.character.findUnique({ where: { id } });
    if (!character) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    if (character.creatorId !== authUser.userId) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    await db.character.delete({ where: { id } });
    invalidateRustCatalogCache();
    rustKvDelete('rankings:weekly');
    return NextResponse.json({ success: true });
  } catch (error) {
    logRouteError('DELETE /api/characters/[id]', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
