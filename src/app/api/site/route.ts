import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { logRouteError } from '@/lib/logger';
import { rustKvGet, rustKvSet } from '@/lib/rust-engine';

/**
 * Reads live data, so it must not be statically prerendered — Next otherwise
 * freezes the build-time response and serves it forever.
 */
export const dynamic = 'force-dynamic';

/**
 * Everything the shell and explore page need to render, in one round trip:
 * banners, the tag catalog, card badges and the configured rails.
 */
export async function GET() {
  try {
    const cached = await rustKvGet('site:config');
    if (cached) {
      return new Response(cached, {
        status: 200,
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'public, max-age=60, stale-while-revalidate=120',
          'X-Khui-Engine': 'rust-kv-cache',
        },
      });
    }

    const [banners, tags, badges, sections] = await Promise.all([
      db.banner.findMany({ where: { isActive: true }, orderBy: { sortOrder: 'asc' } }),
      db.tag.findMany({ orderBy: { sortOrder: 'asc' } }),
      db.badge.findMany({ orderBy: { sortOrder: 'asc' } }),
      db.homeSection.findMany({ where: { isActive: true }, orderBy: { sortOrder: 'asc' } }),
    ]);

    const payload = JSON.stringify({
      banners: {
        hero: banners.filter((b) => b.placement === 'HERO'),
        sidebar: banners.filter((b) => b.placement === 'SIDEBAR'),
      },
      tags,
      badges,
      sections,
    });
    rustKvSet('site:config', payload, 120);
    return new Response(payload, {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'public, max-age=60, stale-while-revalidate=120',
        'X-Khui-Engine': 'sqlite-primed-rust',
      },
    });
  } catch (error) {
    logRouteError('GET /api/site', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
