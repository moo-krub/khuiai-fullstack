/**
 * Pulls remote creator avatars into public/creators/ and rewrites each user row
 * to the local path. Content-addressed by sha1 so one photo is stored once.
 *
 * Run: npm run images:creators
 */
import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { PrismaClient } from '@prisma/client';

const db = new PrismaClient();
const OUT_DIR = path.join(process.cwd(), 'public', 'creators');

async function main() {
  await mkdir(OUT_DIR, { recursive: true });

  const users = await db.user.findMany({
    where: { avatarUrl: { startsWith: 'http' } },
    select: { id: true, username: true, avatarUrl: true },
  });

  const byUrl = new Map<string, string>();
  const byHash = new Map<string, string>();
  let saved = 0;
  let deduped = 0;
  let failed = 0;

  for (const u of users) {
    const url = u.avatarUrl!;
    const cached = byUrl.get(url);
    if (cached) {
      await db.user.update({ where: { id: u.id }, data: { avatarUrl: cached } });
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
        // These CDN paths have no extension; sniff the magic bytes instead.
        const ext = buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) ? '.png' : '.jpg';
        const name = `${digest.slice(0, 16)}${ext}`;
        await writeFile(path.join(OUT_DIR, name), buf);
        local = `/creators/${name}`;
        byHash.set(digest, local);
        saved++;
      }
      byUrl.set(url, local);
      await db.user.update({ where: { id: u.id }, data: { avatarUrl: local } });
    } catch (e) {
      failed++;
      console.warn(`✗ @${u.username}: ${(e as Error).message}`);
    }
  }

  console.log(`Saved ${saved} unique files (${deduped} duplicates collapsed, ${failed} failed) in public/creators/`);
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => db.$disconnect());
