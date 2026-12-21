import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { logRouteError } from '@/lib/logger';
import { getAuthUser } from '@/lib/auth';
import { rustKvDelete, rustKvGet, rustKvSet } from '@/lib/rust-engine';

export async function GET(request: Request) {
  try {
    const cached = await rustKvGet('leaderboard:gifts');
    if (cached) {
      return new Response(cached, {
        status: 200,
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'public, max-age=20, stale-while-revalidate=40',
          'X-Khui-Engine': 'rust-kv-cache',
        },
      });
    }

    const gifts = await db.gift.groupBy({
      by: ['characterId'],
      _sum: { amount: true },
      _count: { id: true },
      orderBy: { _sum: { amount: 'desc' } },
      take: 10,
    });

    const characterIds = gifts.map(g => g.characterId);
    const characters = await db.character.findMany({
      where: { id: { in: characterIds } },
      select: { id: true, name: true, avatarUrl: true },
    });

    const result = gifts.map((g, index) => {
      const char = characters.find(c => c.id === g.characterId);
      return {
        rank: index + 1,
        characterId: g.characterId,
        name: char?.name || 'Unknown',
        avatarUrl: char?.avatarUrl || null,
        giftAmount: g._sum.amount || 0,
        giftCount: g._count.id,
      };
    });

    const payload = JSON.stringify(result);
    rustKvSet('leaderboard:gifts', payload, 30);
    return new Response(payload, {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'public, max-age=20, stale-while-revalidate=40',
        'X-Khui-Engine': 'sqlite-primed-rust',
      },
    });
  } catch (error) {
    logRouteError('GET /api/leaderboard/gifts', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const authUser = await getAuthUser(request);
    if (!authUser) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { characterId, amount, giftType } = await request.json();
    if (!characterId || !amount || amount <= 0) {
      return NextResponse.json({ error: 'Invalid gift data' }, { status: 400 });
    }

    const user = await db.user.findUnique({ where: { id: authUser.userId } });
    if (!user || user.coins < amount) {
      return NextResponse.json({ error: 'Insufficient coins' }, { status: 400 });
    }

    await db.$transaction([
      db.gift.create({ data: { senderId: authUser.userId, characterId, amount, giftType: giftType || 'rose' } }),
      db.user.update({ where: { id: authUser.userId }, data: { coins: { decrement: amount } } }),
      db.coinTransaction.create({ data: { userId: authUser.userId, amount: -amount, type: 'SPENT', description: `ส่ง gift` } }),
    ]);

    const updatedUser = await db.user.findUnique({ where: { id: authUser.userId }, select: { coins: true } });
    rustKvDelete('leaderboard:gifts');
    rustKvDelete('rankings:weekly');
    return NextResponse.json({ success: true, newBalance: updatedUser?.coins });
  } catch (error) {
    logRouteError('POST /api/leaderboard/gifts', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
