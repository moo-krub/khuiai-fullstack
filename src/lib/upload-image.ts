import { readFile } from 'node:fs/promises';
import path from 'node:path';
import type { InlineImage } from '@/lib/chat-stream';

const UPLOAD_URL_REGEX = /^\/uploads\/([a-f0-9]{16})\.(jpg|png|webp)$/i;

const MIME_BY_EXT: Record<string, string> = {
  jpg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
};

export function isValidUploadedImageUrl(value: unknown): value is string {
  return typeof value === 'string' && UPLOAD_URL_REGEX.test(value.trim());
}

/**
 * Safely loads a content-addressed image uploaded via `POST /api/upload`
 * into an inline base64 payload for multimodal AI vision.
 * Strictly validates filename format to prevent path traversal.
 */
export async function loadUploadedImage(imageUrl?: string | null): Promise<InlineImage | null> {
  if (!isValidUploadedImageUrl(imageUrl)) return null;
  const cleaned = imageUrl.trim();
  const match = cleaned.match(UPLOAD_URL_REGEX);
  if (!match) return null;

  const ext = match[2].toLowerCase();
  const mimeType = MIME_BY_EXT[ext];
  if (!mimeType) return null;

  try {
    const filePath = path.join(process.cwd(), 'public', 'uploads', `${match[1]}.${ext}`);
    const buf = await readFile(filePath);
    return {
      mimeType,
      base64: buf.toString('base64'),
    };
  } catch {
    return null;
  }
}
