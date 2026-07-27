import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getAuthUser } from '@/lib/auth';

export async function POST(request: Request, { params }: { params: { id: string } }) {
  try {
    const authUser = await getAuthUser(request);
    if (!authUser) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const mission = await db.mission.findUnique({ where: { id: params.id } });
    if (!mission) return NextResponse.json({ error: 'Mission not found' }, { status: 404 });

    const existing = await db.userMission.findUnique({
      where: { userId_missionId: { userId: authUser.userId, missionId: params.id } },
    });
    if (existing?.isCompleted) {
      return NextResponse.json({ error: 'Mission already completed' }, { status: 409 });
    }

    await db.$transaction([
      db.userMission.upsert({
        where: { userId_missionId: { userId: authUser.userId, missionId: params.id } },
        update: { isCompleted: true, completedAt: new Date() },
        create: { userId: authUser.userId, missionId: params.id, isCompleted: true, completedAt: new Date() },
      }),
      db.user.update({ where: { id: authUser.userId }, data: { coins: { increment: mission.rewardCoins } } }),
      db.coinTransaction.create({
        data: { userId: authUser.userId, amount: mission.rewardCoins, type: 'EARNED', description: `ภารกิจ: ${mission.title}` },
      }),
    ]);

    const user = await db.user.findUnique({ where: { id: authUser.userId }, select: { coins: true } });
    return NextResponse.json({ success: true, coinsEarned: mission.rewardCoins, newBalance: user?.coins });
  } catch {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
