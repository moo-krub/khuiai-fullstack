import { NextResponse } from 'next/server';
import { getRustEngineHealth } from '@/lib/rust-engine';

export const dynamic = 'force-dynamic';

export async function GET() {
  const health = await getRustEngineHealth();
  return NextResponse.json({
    ...health,
    port: 4001,
    nextVersion: '16.5.3',
    reactVersion: '19.3.1',
  });
}
