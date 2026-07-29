/**
 * Consistent SQLite backup.
 *
 * Copying dev.db with cp is not a backup once WAL is enabled: transactions that are
 * committed but not yet checkpointed live in dev.db-wal, so the copy silently misses
 * recent writes. VACUUM INTO asks SQLite itself to write one complete, consistent file.
 *
 *   node scripts/backup-db.mjs [label]
 */
import { PrismaClient } from '@prisma/client';
import path from 'node:path';
import { mkdir } from 'node:fs/promises';

const label = process.argv[2] || new Date().toISOString().replace(/[:.]/g, '-');
const outDir = path.join(process.cwd(), 'prisma', 'backups');
await mkdir(outDir, { recursive: true });

// SQLite wants forward slashes in the path literal, on every platform.
const target = path.join(outDir, `dev-${label}.db`).split(path.sep).join('/');

const db = new PrismaClient();
try {
  await db.$executeRawUnsafe(`VACUUM INTO '${target}'`);
  const [users, characters, messages, gifts] = await Promise.all([
    db.user.count(),
    db.character.count(),
    db.message.count(),
    db.gift.count(),
  ]);
  console.log(`สำรองไปที่ ${path.relative(process.cwd(), target)}`);
  console.log(`  users=${users} characters=${characters} messages=${messages} gifts=${gifts}`);
} finally {
  await db.$disconnect();
}
