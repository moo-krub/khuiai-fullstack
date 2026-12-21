import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { logRouteError } from '@/lib/logger';
import { getAuthUser } from '@/lib/auth';

export const dynamic = 'force-dynamic';

function questRarity(rewardCoins: number): 'SSR' | 'SR' | 'R' {
  if (rewardCoins >= 250) return 'SSR';
  if (rewardCoins >= 100) return 'SR';
  return 'R';
}

/**
 * Dream Collection endpoint:
 * Returns collectible character quests (with rarity & unlock state) and the caller's bookmarks.
 */
export async function GET(request: Request) {
  try {
    const authUser = await getAuthUser(request);
    if (!authUser) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const [activeQuests, progressRows, bookmarkRows] = await Promise.all([
      db.characterQuest.findMany({
        where: { isActive: true, character: { isPublic: true } },
        orderBy: [{ rewardCoins: 'desc' }, { sortOrder: 'asc' }],
        take: 60,
        select: {
          id: true,
          title: true,
          description: true,
          rewardCoins: true,
          sortOrder: true,
          character: {
            select: {
              id: true,
              name: true,
              tagline: true,
              avatarUrl: true,
              isAdult: true,
              tags: true,
            },
          },
        },
      }),
      db.userCharacterQuest.findMany({
        where: { userId: authUser.userId, isCompleted: true },
        select: { questId: true, completedAt: true },
      }),
      db.characterBookmark.findMany({
        where: { userId: authUser.userId, character: { isPublic: true } },
        orderBy: { createdAt: 'desc' },
        select: {
          createdAt: true,
          character: {
            select: {
              id: true,
              name: true,
              tagline: true,
              personality: true,
              avatarUrl: true,
              chatCount: true,
              isExclusive: true,
              isAdult: true,
              badges: true,
              tags: true,
              _count: { select: { quests: true } },
            },
          },
        },
      }),
    ]);

    const completedMap = new Map(progressRows.map((p) => [p.questId, p.completedAt]));

    const quests = activeQuests.map((q) => ({
      id: q.id,
      title: q.title,
      description: q.description,
      rewardCoins: q.rewardCoins,
      rarity: questRarity(q.rewardCoins),
      isCompleted: completedMap.has(q.id),
      completedAt: completedMap.get(q.id) ?? null,
      character: q.character,
    }));

    const bookmarks = bookmarkRows.map((b) => {
      const { _count, ...rest } = b.character;
      return {
        ...rest,
        questCount: _count.quests,
        bookmarkedAt: b.createdAt,
      };
    });

    const unlockedCount = quests.filter((q) => q.isCompleted).length;
    const ssrCount = quests.filter((q) => q.rarity === 'SSR' && q.isCompleted).length;

    return NextResponse.json({
      quests,
      bookmarks,
      stats: {
        unlockedCount,
        totalCount: quests.length,
        bookmarkCount: bookmarks.length,
        ssrCount,
      },
    });
  } catch (error) {
    logRouteError('GET /api/collections', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
