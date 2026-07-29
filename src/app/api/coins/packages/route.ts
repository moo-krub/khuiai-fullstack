import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { logRouteError } from '@/lib/logger';

/**
 * Reads live data, so it must not be statically prerendered — Next otherwise
 * freezes the build-time response and serves it forever.
 */
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const packages = await db.coinPackage.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: 'asc' },
      select: { id: true, coins: true, priceThb: true, bonus: true, label: true },
    });
    return NextResponse.json(packages);
  } catch (error) {
    logRouteError('GET /api/coins/packages', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
