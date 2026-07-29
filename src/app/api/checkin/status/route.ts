import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { logRouteError } from '@/lib/logger';
import { getAuthUser } from '@/lib/auth';

function getStreakCoins(streakDay: number): number {
  if (streakDay >= 7) return 50;
  const rewards = [0, 10, 15, 20, 25, 30, 40, 50];
  return rewards[Math.min(streakDay, 7)];
}

export async function GET(request: Request) {
  try {
    const authUser = await getAuthUser(request);
    if (!authUser) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const user = await db.user.findUnique({ where: { id: authUser.userId } });
    if (!user) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const lastCheckin = user.lastCheckin ? new Date(user.lastCheckin) : null;
    lastCheckin?.setHours(0, 0, 0, 0);

    const checkedInToday = lastCheckin?.getTime() === today.getTime();
    const streakDay = user.streakCount;
    const nextCoins = getStreakCoins(streakDay + 1);

    return NextResponse.json({ checkedInToday, streakDay, nextCoins, coins: user.coins });
  } catch (error) {
    logRouteError('GET /api/checkin/status', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
