/**
 * Pulls every remote universe cover into public/universes/ and rewrites the row
 * to the local path, so nothing on the explore page hotlinks a CDN we don't own.
 * Content-addressed by sha1, so the same artwork is stored once.
 *
 * Run: npm run images:universes
 */
import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { PrismaClient } from '@prisma/client';

const db = new PrismaClient();
const OUT_DIR = path.join(process.cwd(), 'public', 'universes');

async function main() {
  await mkdir(OUT_DIR, { recursive: true });

  const universes = await db.universe.findMany({
    where: { imageUrl: { startsWith: 'http' } },
    select: { id: true, name: true, imageUrl: true },
  });

  const byUrl = new Map<string, string>();   // remote url  -> local path
  const byHash = new Map<string, string>();  // file digest -> local path
  let saved = 0;
  let deduped = 0;
  let failed = 0;

  for (const u of universes) {
    const url = u.imageUrl!;
    const cached = byUrl.get(url);
    if (cached) {
      await db.universe.update({ where: { id: u.id }, data: { imageUrl: cached } });
      deduped++;
      continue;
    }

    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const buf = Buffer.from(await res.arrayBuffer());
      const digest = createHash('sha1').update(buf).digest('hex');

      let local = byHash.get(digest);
      if (local) {
        deduped++;
      } else {
        const ext = path.extname(new URL(url).pathname) || '.jpeg';
        const name = `${digest.slice(0, 16)}${ext}`;
        await writeFile(path.join(OUT_DIR, name), buf);
        local = `/universes/${name}`;
        byHash.set(digest, local);
        saved++;
      }

      byUrl.set(url, local);
      await db.universe.update({ where: { id: u.id }, data: { imageUrl: local } });
    } catch (e) {
      failed++;
      console.warn(`✗ ${u.name}: ${(e as Error).message}`);
    }
  }

  console.log(`Saved ${saved} unique files (${deduped} duplicates collapsed, ${failed} failed) in public/universes/`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
