import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { db } from '@/lib/db';
import { signToken } from '@/lib/auth';
import { allocateHandle, formatUser, isUniqueViolation } from '@/lib/user-identity';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = body.password;
    // An explicit `username` is a handle the user picked; `name` is a display name.
    const requestedHandle = typeof body.username === 'string' ? body.username.trim() : '';
    const displayName =
      typeof body.displayName === 'string'
        ? body.displayName.trim()
        : typeof body.name === 'string'
          ? body.name.trim()
          : '';

    if (!email || !password || (!requestedHandle && !displayName)) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    if (await db.user.findUnique({ where: { email }, select: { id: true } })) {
      return NextResponse.json({ error: 'Email already in use' }, { status: 409 });
    }

    let username: string;
    if (requestedHandle) {
      // The user asked for this handle, so a collision is an error rather than
      // something to silently rename around.
      if (await db.user.findUnique({ where: { username: requestedHandle }, select: { id: true } })) {
        return NextResponse.json({ error: 'Username already in use' }, { status: 409 });
      }
      username = requestedHandle;
    } else {
      // Derive from the email local-part, which is already unique, so two people
      // sharing a display name never blocks a signup.
      username = await allocateHandle(email.split('@')[0]);
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await db.user.create({
      data: {
        username,
        displayName: displayName || null,
        email,
        passwordHash,
        coins: 100,
        tier: 'ROOKIE',
      },
      select: {
        id: true,
        username: true,
        displayName: true,
        email: true,
        avatarUrl: true,
        tier: true,
        coins: true,
        streakCount: true,
        createdAt: true,
      },
    });

    const token = await signToken({ userId: user.id, email: user.email });
    return NextResponse.json({ user: formatUser(user), token }, { status: 201 });
  } catch (error) {
    // Concurrent signups can both pass the checks above and collide at insert time.
    if (isUniqueViolation(error)) {
      return NextResponse.json({ error: 'Email or username already in use' }, { status: 409 });
    }
    console.error('Register error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
