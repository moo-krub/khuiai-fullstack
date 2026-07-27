import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getAuthUser } from '@/lib/auth';

export async function GET(request: Request) {
  try {
    const authUser = await getAuthUser(request);
    if (!authUser) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const user = await db.user.findUnique({
      where: { id: authUser.userId },
      select: { id: true, username: true, email: true, avatarUrl: true, tier: true, coins: true, streakCount: true, lastCheckin: true, createdAt: true },
    });
    if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });
    const formattedUser = { ...user, name: user.username, avatar_url: user.avatarUrl };
    return NextResponse.json({ user: formattedUser, ...formattedUser });
  } catch {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const authUser = await getAuthUser(request);
    if (!authUser) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await request.json();
    const username = body.username || body.name;
    const avatarUrl = body.avatarUrl || body.avatar_url;

    const user = await db.user.update({
      where: { id: authUser.userId },
      data: {
        ...(username && { username }),
        ...(avatarUrl !== undefined && { avatarUrl }),
      },
      select: { id: true, username: true, email: true, avatarUrl: true, tier: true, coins: true, streakCount: true, createdAt: true },
    });
    const formattedUser = { ...user, name: user.username, avatar_url: user.avatarUrl };
    return NextResponse.json({ user: formattedUser, ...formattedUser });
  } catch {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
