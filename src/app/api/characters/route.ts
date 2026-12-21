import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { logRouteError } from '@/lib/logger';
import { getAuthUser } from '@/lib/auth';
import { getRustCatalogCache, invalidateRustCatalogCache, primeRustCatalog } from '@/lib/rust-engine';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const search = (searchParams.get('search') || '').trim();

    if (!search) {
      const cached = await getRustCatalogCache();
      if (cached) {
        return new Response(cached, {
          status: 200,
          headers: {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'public, max-age=30, stale-while-revalidate=120',
            'X-Khui-Engine': 'rust-ram-cache',
          },
        });
      }
    }

    const characters = await db.character.findMany({
      where: {
        isPublic: true,
        ...(search && { name: { contains: search } }),
      },
      orderBy: { chatCount: 'desc' },
      take: 500,
      select: {
        id: true,
        name: true,
        tagline: true,
        personality: true,
        avatarUrl: true,
        creatorId: true,
        isPublic: true,
        chatCount: true,
        isExclusive: true,
        isAdult: true,
        badges: true,
        tags: true,
        relationshipStatus: true,
        initialRomance: true,
        initialIntimacy: true,
        createdAt: true,
        _count: { select: { quests: true } },
      },
    });

    const payload = characters.map(({ _count, personality, ...rest }) => ({
      ...rest,
      // Keep list payload lean for fast JSON parse & paint (detail dialog fetches full profile)
      personality: personality.length > 140 ? `${personality.slice(0, 140)}…` : personality,
      questCount: _count.quests,
    }));

    const json = JSON.stringify(payload);
    if (!search) {
      primeRustCatalog(json, payload);
    }

    return new Response(json, {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'public, max-age=30, stale-while-revalidate=120',
        'X-Khui-Engine': 'sqlite-primed-rust',
      },
    });
  } catch (error) {
    logRouteError('GET /api/characters', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const authUser = await getAuthUser(request);
    if (!authUser) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await request.json();
    const { name, tagline, personality, background, greeting, tags, badges, isExclusive } = body;
    // Clients send snake_case for these two (matching avatar_url / package_id
    // elsewhere in the API). Reading only the camelCase form silently published
    // characters their creator had asked to keep private.
    const avatarUrl = body.avatarUrl ?? body.avatar_url;
    const isPublic = body.isPublic ?? body.is_public;
    // Detail-view fields, snake_case accepted alongside camelCase like the rest.
    const roleTemplate = body.roleTemplate ?? body.role_template ?? null;
    const scenario = body.scenario ?? null;
    const isAdult = (body.isAdult ?? body.is_adult) === true;
    const relationshipStatus = body.relationshipStatus ?? body.relationship_status ?? null;
    // Not a percentage: the live chat page shows a romance value of 1100 with its bar
    // about half filled, so the fill is relative to the current status tier's band.
    // Clamping to 100 here was wrong. Only reject negatives and absurd values.
    const MAX_METER = 1_000_000;
    const clampMeter = (value: unknown) =>
      typeof value === 'number' && Number.isFinite(value)
        ? Math.min(MAX_METER, Math.max(0, Math.round(value)))
        : 0;
    const initialRomance = clampMeter(body.initialRomance ?? body.initial_romance);
    const initialIntimacy = clampMeter(body.initialIntimacy ?? body.initial_intimacy);
    if (!name || !personality) {
      return NextResponse.json({ error: 'Name and personality are required' }, { status: 400 });
    }
    if (personality.length > 1000) {
      return NextResponse.json({ error: 'Personality too long (max 1000 chars)' }, { status: 400 });
    }

    const character = await db.character.create({
      data: {
        name,
        tagline: tagline || null,
        personality,
        background: background || '',
        greeting: greeting || `สวัสดีครับ/ค่ะ! ฉันคือ${name} ยินดีที่ได้รู้จักนะ`,
        avatarUrl: avatarUrl || null,
        creatorId: authUser.userId,
        isPublic: isPublic !== false,
        tags: tags || null,
        badges: badges || null,
        isExclusive: isExclusive === true,
        roleTemplate,
        scenario,
        isAdult,
        relationshipStatus,
        initialRomance,
        initialIntimacy,
      },
    });
    invalidateRustCatalogCache();
    return NextResponse.json({ character }, { status: 201 });
  } catch (error) {
    logRouteError('POST /api/characters', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
