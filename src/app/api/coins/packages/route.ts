import { NextResponse } from 'next/server';
import { db } from '@/lib/db';

export async function GET() {
  try {
    const packages = await db.coinPackage.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: 'asc' },
      select: { id: true, coins: true, priceThb: true, bonus: true, label: true },
    });
    return NextResponse.json(packages);
  } catch {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
