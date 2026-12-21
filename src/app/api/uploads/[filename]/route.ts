import { readFile } from 'node:fs/promises';
import path from 'node:path';

export const runtime = 'nodejs';

const FILENAME_REGEX = /^([a-f0-9]{16})\.(jpg|png|webp)$/i;

const MIME_BY_EXT: Record<string, string> = {
  jpg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
};

/**
 * Dynamically serves runtime-uploaded images stored in `public/uploads/`.
 * Next.js production (`next start`) snapshots `public/` at build time, so files
 * uploaded while the server is running would otherwise return 404.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ filename: string }> }
) {
  const { filename } = await params;
  const match = filename.match(FILENAME_REGEX);
  if (!match) {
    return new Response('Invalid filename', { status: 400 });
  }

  const ext = match[2].toLowerCase();
  const mime = MIME_BY_EXT[ext];
  if (!mime) {
    return new Response('Unsupported type', { status: 415 });
  }

  try {
    const filePath = path.join(process.cwd(), 'public', 'uploads', `${match[1]}.${ext}`);
    const buf = await readFile(filePath);
    return new Response(buf, {
      status: 200,
      headers: {
        'Content-Type': mime,
        'Cache-Control': 'public, max-age=31536000, immutable',
      },
    });
  } catch {
    return new Response('Not found', { status: 404 });
  }
}
