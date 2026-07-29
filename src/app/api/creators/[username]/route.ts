import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { logRouteError } from '@/lib/logger';
import { formatUser } from '@/lib/user-identity';

export const dynamic = 'force-dynamic';

/**
 * A creator's public profile, addressed by @handle the way the chat panel links to it
 * (/profile/{username}). Only public characters are listed: a creator's private drafts
 * are not part of their public page.
 */
export async function GET(_request: Request, { params }: { params: { username: string } }) {
  try {
    const creator = await db.user.findUnique({
      where: { username: params.username },
      select: {
        id: true,
        username: true,
        displayName: true,
        avatarUrl: true,
        tier: true,
        followerCount: true,
        characterCount: true,
        messageCount: true,
        chatCount: true,
        createdAt: true,
      },
    });
    if (!creator) return NextResponse.json({ error: 'Creator not found' }, { status: 404 });

    const characters = await db.character.findMany({
      where: { creatorId: creator.id, isPublic: true },
      orderBy: { chatCount: 'desc' },
      take: 60,
      select: {
        id: true,
        name: true,
        tagline: true,
        avatarUrl: true,
        chatCount: true,
        likeCount: true,
        messageCount: true,
        tags: true,
        isAdult: true,
      },
    });

    // The cached counter on the user row can drift; the public page shows what is
    // actually visible.
    const publicCharacterCount = await db.character.count({
      where: { creatorId: creator.id, isPublic: true },
    });

    return NextResponse.json({
      creator: { ...formatUser(creator), publicCharacterCount },
      characters,
    });
  } catch (error) {
    logRouteError('GET /api/creators/[username]', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
