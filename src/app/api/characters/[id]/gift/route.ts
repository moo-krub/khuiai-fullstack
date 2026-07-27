import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getAuthUser } from '@/lib/auth';

export async function POST(request: Request, { params }: { params: { id: string } }) {
  try {
    const authUser = await getAuthUser(request);
    if (!authUser) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await request.json();
    const amount = body.giftAmount || body.amount || 10;
    const giftType = body.giftType || body.type || 'rose';

    const character = await db.character.findUnique({ where: { id: params.id } });
    if (!character) return NextResponse.json({ error: 'Character not found' }, { status: 404 });

    const user = await db.user.findUnique({ where: { id: authUser.userId } });
    if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });

    if (user.coins < amount) {
      return NextResponse.json({ error: 'Insufficient coins balance' }, { status: 400 });
    }

    // Deduct coins & record gift
    const [gift] = await db.$transaction([
      db.gift.create({
        data: {
          senderId: user.id,
          characterId: character.id,
          amount,
          giftType,
        },
      }),
      db.user.update({
        where: { id: user.id },
        data: { coins: { decrement: amount } },
      }),
      db.coinTransaction.create({
        data: {
          userId: user.id,
          amount: -amount,
          type: 'SPENT',
          description: `ส่งของขวัญ ${giftType} ให้ ${character.name}`,
        },
      }),
    ]);

    return NextResponse.json({ success: true, gift }, { status: 201 });
  } catch (error) {
    console.error('Gift error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
