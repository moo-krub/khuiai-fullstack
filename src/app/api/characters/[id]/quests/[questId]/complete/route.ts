import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { logRouteError } from '@/lib/logger';
import { getAuthUser } from '@/lib/auth';
import { isUniqueViolation } from '@/lib/user-identity';

/**
 * Collect a character quest's reward, once.
 *
 * Claiming is separated from paying out, and the claim is a conditional update backed by
 * the (userId, questId) unique index. The platform-wide missions originally used
 * check-then-write here and concurrent requests each collected the reward; this avoids
 * repeating that.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string; questId: string }> }
) {
  try {
    const { id, questId } = await params;
    const authUser = await getAuthUser(request);
    if (!authUser) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const quest = await db.characterQuest.findUnique({
      where: { id: questId },
      select: { id: true, characterId: true, title: true, rewardCoins: true, isActive: true },
    });
    if (!quest || quest.characterId !== id) {
      return NextResponse.json({ error: 'Quest not found' }, { status: 404 });
    }
    if (!quest.isActive) return NextResponse.json({ error: 'Quest is not active' }, { status: 409 });

    const claimed = await db.userCharacterQuest.updateMany({
      where: { userId: authUser.userId, questId: quest.id, isCompleted: false },
      data: { isCompleted: true, completedAt: new Date() },
    });

    if (claimed.count === 0) {
      try {
        await db.userCharacterQuest.create({
          data: { userId: authUser.userId, questId: quest.id, isCompleted: true, completedAt: new Date() },
        });
      } catch (error) {
        if (isUniqueViolation(error)) {
          return NextResponse.json({ error: 'Quest already completed' }, { status: 409 });
        }
        throw error;
      }
    }

    const [user] = await db.$transaction([
      db.user.update({
        where: { id: authUser.userId },
        data: { coins: { increment: quest.rewardCoins } },
        select: { coins: true },
      }),
      db.coinTransaction.create({
        data: {
          userId: authUser.userId,
          amount: quest.rewardCoins,
          type: 'EARNED',
          description: `ภารกิจตัวละคร: ${quest.title}`,
        },
      }),
    ]);

    return NextResponse.json({
      success: true,
      coinsEarned: quest.rewardCoins,
      newBalance: user.coins,
    });
  } catch (error) {
    logRouteError('POST /api/characters/[id]/quests/[questId]/complete', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
