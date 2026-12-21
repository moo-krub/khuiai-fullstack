import { PrismaClient } from '@prisma/client';

/**
 * Global declaration to prevent multiple PrismaClient instances
 * during Next.js Hot Module Replacement (HMR) in development mode.
 */
const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
  prismaPragmas: Promise<void> | undefined;
};

export const db =
  globalForPrisma.prisma ??
  new PrismaClient({
    log:
      process.env.PRISMA_LOG_QUERIES === '1'
        ? ['query', 'error', 'warn']
        : ['error', 'warn'],
  });

/**
 * SQLite defaults are too strict for concurrent writers.
 *
 * With the rollback journal, a single writer locks the whole database and other
 * connections fail immediately rather than waiting, so genuinely concurrent requests
 * — six simultaneous check-ins, say — can all lose. WAL lets readers continue during
 * a write, and busy_timeout makes a blocked writer wait its turn instead of erroring
 * out. Without these, the daily check-in awarded nothing at all under contention on
 * Linux, while happening to serialise cleanly on Windows.
 *
 * Applied once per client and awaited by nothing: the pragmas are per-connection
 * settings that SQLite honours for subsequent statements on that connection.
 */
function applyPragmas(client: PrismaClient): Promise<void> {
  return (async () => {
    try {
      // $queryRaw, not $executeRaw: PRAGMA returns a row, and SQLite rejects a
      // statement that yields results when run through execute.
      await client.$queryRawUnsafe('PRAGMA journal_mode = WAL;');
      await client.$queryRawUnsafe('PRAGMA busy_timeout = 8000;');
      await client.$queryRawUnsafe('PRAGMA synchronous = NORMAL;');
    } catch (error) {
      // A non-SQLite datasource simply will not have these; that is not fatal.
      console.warn(
        JSON.stringify({
          level: 'warn',
          message: 'sqlite_pragmas_failed',
          error: error instanceof Error ? error.message : String(error),
        })
      );
    }
  })();
}

export const pragmasReady = globalForPrisma.prismaPragmas ?? applyPragmas(db);

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = db;
  globalForPrisma.prismaPragmas = pragmasReady;
}

export const prisma = db;

export default db;
