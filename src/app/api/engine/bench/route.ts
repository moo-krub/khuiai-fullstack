import { NextResponse } from 'next/server';
import { benchmarkRustVsJs } from '@/lib/rust-engine';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  let iterations = 10_000;
  try {
    const body = await request.json();
    if (typeof body?.iterations === 'number' && Number.isFinite(body.iterations)) {
      iterations = body.iterations;
    }
  } catch {
    // default 10,000
  }
  const result = await benchmarkRustVsJs(iterations);
  return NextResponse.json(result);
}
