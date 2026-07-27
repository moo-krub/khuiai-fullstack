import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { db } from '@/lib/db';
import { signToken } from '@/lib/auth';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const email = body.email;
    const password = body.password;
    const username = body.username || body.name || (email ? email.split('@')[0] : undefined);

    if (!username || !email || !password) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    const existing = await db.user.findFirst({
      where: { OR: [{ email }, { username }] },
    });
    if (existing) {
      return NextResponse.json({ error: 'Email or username already in use' }, { status: 409 });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await db.user.create({
      data: { username, email, passwordHash, coins: 100, tier: 'ROOKIE' },
      select: { id: true, username: true, email: true, avatarUrl: true, tier: true, coins: true, streakCount: true, createdAt: true },
    });

    const token = await signToken({ userId: user.id, email: user.email });
    return NextResponse.json({ user: { ...user, name: user.username }, token }, { status: 201 });
  } catch (error) {
    console.error('Register error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
