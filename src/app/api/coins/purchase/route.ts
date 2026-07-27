import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getAuthUser } from '@/lib/auth';

const COIN_PACKAGES: Record<string, { coins: number; bonus: number; priceThb: number }> = {
  '1': { coins: 100, bonus: 0, priceThb: 29 },
  '2': { coins: 300, bonus: 30, priceThb: 79 },
  '3': { coins: 500, bonus: 70, priceThb: 119 },
  '4': { coins: 1000, bonus: 200, priceThb: 199 },
  '5': { coins: 3000, bonus: 700, priceThb: 499 },
  '6': { coins: 10000, bonus: 3000, priceThb: 1499 },
};

export async function POST(request: Request) {
  try {
    const authUser = await getAuthUser(request);
    if (!authUser) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { packageId } = await request.json();
    const pkg = COIN_PACKAGES[packageId];
    if (!pkg) return NextResponse.json({ error: 'Invalid package ID' }, { status: 400 });

    const totalCoins = pkg.coins + pkg.bonus;
    const [user] = await db.$transaction([
      db.user.update({ where: { id: authUser.userId }, data: { coins: { increment: totalCoins } } }),
      db.coinTransaction.create({ data: { userId: authUser.userId, amount: totalCoins, type: 'PURCHASE', description: `ซื้อ ${pkg.coins} + ${pkg.bonus} bonus coins` } }),
    ]);

    return NextResponse.json({ success: true, newBalance: user.coins });
  } catch {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
