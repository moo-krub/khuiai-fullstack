import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { NextResponse } from 'next/server';
import { getAuthUser } from '@/lib/auth';
import { logRouteError } from '@/lib/logger';
import { checkRateLimit } from '@/lib/rate-limit';

export const runtime = 'nodejs';

/** Keep in sync with SPEC.maxMB in components/creator/image-upload.tsx. */
const MAX_BYTES = 5 * 1024 * 1024;
const EXT_BY_TYPE: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

const UPLOAD_DIR = path.join(process.cwd(), 'public', 'uploads');

/** Uploads land on disk, so cap how fast one account can fill it. */
const UPLOAD_LIMIT = Number(process.env.UPLOAD_RATE_LIMIT) || 20;
const UPLOAD_WINDOW_MS = Number(process.env.UPLOAD_RATE_WINDOW_MS) || 600_000;

/** Magic-byte check so a renamed .txt can't slip through on Content-Type alone. */
function looksLikeImage(buf: Buffer) {
  if (buf.length < 12) return false;
  const jpg = buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  const png = buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  const webp = buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP';
  return jpg || png || webp;
}

export async function POST(request: Request) {
  try {
    const authUser = await getAuthUser(request);
    if (!authUser) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const limit = checkRateLimit(`upload:${authUser.userId}`, UPLOAD_LIMIT, UPLOAD_WINDOW_MS);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: 'อัปโหลดถี่เกินไป กรุณารอสักครู่' },
        { status: 429, headers: { 'Retry-After': String(limit.retryAfter) } }
      );
    }

    const form = await request.formData();
    const file = form.get('file');
    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'ไม่พบไฟล์ที่อัปโหลด' }, { status: 400 });
    }

    const ext = EXT_BY_TYPE[file.type];
    if (!ext) {
      return NextResponse.json({ error: 'รองรับเฉพาะไฟล์ JPG, PNG และ WebP' }, { status: 415 });
    }
    if (file.size > MAX_BYTES) {
      return NextResponse.json({ error: 'ไฟล์ใหญ่เกิน 5 MB' }, { status: 413 });
    }

    const buf = Buffer.from(await file.arrayBuffer());
    if (!looksLikeImage(buf)) {
      return NextResponse.json({ error: 'ไฟล์เสียหรือไม่ใช่รูปภาพจริง' }, { status: 415 });
    }

    // Content-addressed: re-uploading the same picture reuses one file.
    const name = `${createHash('sha1').update(buf).digest('hex').slice(0, 16)}${ext}`;

    await mkdir(UPLOAD_DIR, { recursive: true });
    await writeFile(path.join(UPLOAD_DIR, name), buf);

    return NextResponse.json({ url: `/uploads/${name}`, size: file.size });
  } catch (error) {
    logRouteError('POST /api/upload', error);
    return NextResponse.json({ error: 'อัปโหลดไม่สำเร็จ' }, { status: 500 });
  }
}
