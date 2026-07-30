import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { logRouteError } from '@/lib/logger';
import { getAuthUser } from '@/lib/auth';
import { checkRateLimit } from '@/lib/rate-limit';
import {
  CONTACT_TYPES,
  COPYRIGHT_RELATIONSHIPS,
  IMAGE_REASONS,
  MAX_DETAILS,
  REPORT_CATEGORIES,
  REPORT_RATE_LIMIT,
  REPORT_RATE_WINDOW_MS,
  REPORT_TARGET_TYPES,
  isReportCategory,
  isReportTargetType,
} from '@/lib/reports';

const oneOf = (list: readonly string[], value: unknown) =>
  typeof value === 'string' && list.includes(value) ? value : undefined;

/** The reporter's own filings. Nobody else's reports are visible here. */
export async function GET(request: Request) {
  try {
    const authUser = await getAuthUser(request);
    if (!authUser) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const reports = await db.report.findMany({
      where: { reporterId: authUser.userId },
      orderBy: { createdAt: 'desc' },
      take: 100,
      select: {
        id: true,
        targetType: true,
        targetId: true,
        category: true,
        imageReason: true,
        details: true,
        // A copyright claim's evidence is part of the filing; without these the reporter
        // could not see what they had actually submitted.
        workTitle: true,
        relationship: true,
        sourceLink: true,
        status: true,
        createdAt: true,
      },
    });

    return NextResponse.json(reports);
  } catch (error) {
    logRouteError('GET /api/reports', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

/**
 * File a report. A platform carrying adult user-generated content has to have a way to
 * hear about illegal material, so this stays deliberately easy to reach — but a second
 * report from the same person about the same thing updates the first rather than
 * stacking up, so one determined account cannot manufacture the appearance of many
 * complaints.
 */
export async function POST(request: Request) {
  try {
    const authUser = await getAuthUser(request);
    if (!authUser) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await request.json();
    const targetType = (body.targetType ?? body.target_type ?? '').toString().toUpperCase();
    const targetId = typeof (body.targetId ?? body.target_id) === 'string' ? (body.targetId ?? body.target_id).trim() : '';
    const category = body.category;
    const details = typeof body.details === 'string' ? body.details.trim() : '';

    if (!isReportTargetType(targetType)) {
      return NextResponse.json(
        { error: `targetType must be one of ${REPORT_TARGET_TYPES.join(', ')}` },
        { status: 400 }
      );
    }
    if (!targetId) return NextResponse.json({ error: 'targetId is required' }, { status: 400 });
    if (!isReportCategory(category)) {
      return NextResponse.json(
        { error: `category must be one of ${REPORT_CATEGORIES.join(', ')}` },
        { status: 400 }
      );
    }
    // Every category except "other" already says what the complaint is, and demanding a
    // written explanation on top of it is friction that suppresses reports of exactly the
    // content a platform most needs to hear about. "other" carries no information on its
    // own, so it still has to be explained.
    if (category === 'other' && !details) {
      return NextResponse.json({ error: 'details is required for the "other" category' }, { status: 400 });
    }
    if (details.length > MAX_DETAILS) {
      return NextResponse.json({ error: `details must be ${MAX_DETAILS} characters or fewer` }, { status: 400 });
    }

    // Refuse a report against something that does not exist, so the queue stays about
    // real content. Only the types this app actually stores are checked.
    if (targetType === 'CHARACTER') {
      const exists = await db.character.findUnique({ where: { id: targetId }, select: { id: true } });
      if (!exists) return NextResponse.json({ error: 'Character not found' }, { status: 404 });
    } else if (targetType === 'USER') {
      const exists = await db.user.findUnique({ where: { id: targetId }, select: { id: true } });
      if (!exists) return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    const limit = checkRateLimit(`report:${authUser.userId}`, REPORT_RATE_LIMIT, REPORT_RATE_WINDOW_MS);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: 'ส่งรายงานถี่เกินไป กรุณารอสักครู่' },
        { status: 429, headers: { 'Retry-After': String(limit.retryAfter) } }
      );
    }

    const data = {
      reporterId: authUser.userId,
      targetType,
      targetId,
      category,
      details,
      imageReason: category === 'inappropriateImage' ? oneOf(IMAGE_REASONS, body.imageReason ?? body.image_reason) ?? null : null,
      // Only a copyright claim carries provenance; the other categories leave it null.
      workTitle:
        category === 'copyright'
          ? typeof (body.workTitle ?? body.work_title) === 'string'
            ? (body.workTitle ?? body.work_title).trim()
            : null
          : null,
      relationship: category === 'copyright' ? oneOf(COPYRIGHT_RELATIONSHIPS, body.relationship) ?? null : null,
      sourceLink:
        category === 'copyright'
          ? typeof (body.sourceLink ?? body.source_link) === 'string'
            ? (body.sourceLink ?? body.source_link).trim()
            : null
          : null,
      contactType: oneOf(CONTACT_TYPES, body.contactType ?? body.contact_type) ?? null,
      contactValue: typeof (body.contactValue ?? body.contact_value) === 'string' ? (body.contactValue ?? body.contact_value).trim() : null,
    };

    // One report per person per target: a repeat is treated as an update.
    const existing = await db.report.findFirst({
      where: { reporterId: authUser.userId, targetType, targetId },
      select: { id: true },
    });

    const report = existing
      ? await db.report.update({
          where: { id: existing.id },
          data: { ...data, status: 'OPEN' },
          select: { id: true, status: true, createdAt: true },
        })
      : await db.report.create({
          data,
          select: { id: true, status: true, createdAt: true },
        });

    return NextResponse.json(
      { success: true, report, updated: Boolean(existing) },
      { status: existing ? 200 : 201 }
    );
  } catch (error) {
    logRouteError('POST /api/reports', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
