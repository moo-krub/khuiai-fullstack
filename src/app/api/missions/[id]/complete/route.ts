import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { logRouteError } from '@/lib/logger';
import { getAuthUser } from '@/lib/auth';
import { isUniqueViolation } from '@/lib/user-identity';

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const authUser = await getAuthUser(request);
    if (!authUser) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const mission = await db.mission.findUnique({ where: { id } });
    if (!mission) return NextResponse.json({ error: 'Mission not found' }, { status: 404 });

    // Claim the mission before paying out. A conditional update, then a create
    // guarded by the (userId, missionId) unique index, means exactly one request
    // can transition the row to completed — check-then-write used to let
    // concurrent requests each collect the reward.
    const claimed = await db.userMission.updateMany({
      where: { userId: authUser.userId, missionId: id, isCompleted: false },
      data: { isCompleted: true, completedAt: new Date() },
    });

    if (claimed.count === 0) {
      try {
        await db.userMission.create({
          data: { userId: authUser.userId, missionId: id, isCompleted: true, completedAt: new Date() },
        });
      } catch (error) {
        if (isUniqueViolation(error)) {
          return NextResponse.json({ error: 'Mission already completed' }, { status: 409 });
        }
        throw error;
      }
    }

    await db.$transaction([
      db.user.update({ where: { id: authUser.userId }, data: { coins: { increment: mission.rewardCoins } } }),
      db.coinTransaction.create({
        data: { userId: authUser.userId, amount: mission.rewardCoins, type: 'EARNED', description: `ภารกิจ: ${mission.title}` },
      }),
    ]);

    const user = await db.user.findUnique({ where: { id: authUser.userId }, select: { coins: true } });
    return NextResponse.json({ success: true, coinsEarned: mission.rewardCoins, newBalance: user?.coins });
  } catch (error) {
    logRouteError('POST /api/missions/[id]/complete', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
