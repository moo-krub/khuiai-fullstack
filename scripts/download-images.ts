/**
 * Downloads every remote character avatar into public/characters/ and rewrites
 * the database to point at the local copy. Identical files (same sha1) are
 * stored once and shared, so duplicated artwork stops being fetched twice.
 *
 * Run: npm run images:download
 */
import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { PrismaClient } from '@prisma/client';

const db = new PrismaClient();
const OUT_DIR = path.join(process.cwd(), 'public', 'characters');

function extFor(contentType: string | null, url: string) {
  if (contentType?.includes('png')) return '.png';
  if (contentType?.includes('webp')) return '.webp';
  if (contentType?.includes('gif')) return '.gif';
  const guess = path.extname(new URL(url).pathname);
  return guess || '.jpg';
}

async function main() {
  await mkdir(OUT_DIR, { recursive: true });

  const characters = await db.character.findMany({
    where: { avatarUrl: { startsWith: 'http' } },
    select: { id: true, name: true, avatarUrl: true },
  });

  console.log(`Downloading ${characters.length} images...`);

  /** remote url -> local path (avoids re-fetching the same url) */
  const byUrl = new Map<string, string>();
  /** file sha1 -> local path (collapses identical artwork under different urls) */
  const byHash = new Map<string, string>();
  let downloaded = 0;
  let deduped = 0;
  let failed = 0;

  for (const c of characters) {
    const url = c.avatarUrl!;
    let local = byUrl.get(url);

    if (!local) {
      try {
        const res = await fetch(url);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const buf = Buffer.from(await res.arrayBuffer());
        const hash = createHash('sha1').update(buf).digest('hex').slice(0, 16);

        const existing = byHash.get(hash);
        if (existing) {
          local = existing;
          deduped++;
        } else {
          const file = `${hash}${extFor(res.headers.get('content-type'), url)}`;
          await writeFile(path.join(OUT_DIR, file), buf);
          local = `/characters/${file}`;
          byHash.set(hash, local);
          downloaded++;
        }
        byUrl.set(url, local);
      } catch (err) {
        failed++;
        console.warn(`  ✗ ${c.name}: ${(err as Error).message}`);
        continue;
      }
    }

    await db.character.update({ where: { id: c.id }, data: { avatarUrl: local } });
    console.log(`  ✓ ${c.name} → ${local}`);
  }

  console.log(
    `\nSaved ${downloaded} unique files (${deduped} duplicate${deduped === 1 ? '' : 's'} collapsed, ${failed} failed) in public/characters/`,
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
