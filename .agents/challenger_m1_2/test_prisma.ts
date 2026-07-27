import { db, prisma } from '../../src/lib/db';

async function runPrismaStressTests() {
  console.log('=== PRISMA SINGLETON & STRESS TEST ===\n');

  // Test 1: Identity verification
  console.log('Test 1: Singleton Identity Verification');
  const globalPrisma = (globalThis as any).prisma;
  const isIdentical = db === prisma && db === globalPrisma;
  console.log(`- db === prisma: ${db === prisma}`);
  console.log(`- db === globalThis.prisma: ${db === globalPrisma}`);
  console.log(`- Singleton Identity Test Passed: ${isIdentical}\n`);

  if (!isIdentical && process.env.NODE_ENV !== 'production') {
    console.error('FAILED: Singleton instance mismatch detected in development mode!');
  }

  // Test 2: Hot-Reload Re-Import Simulation (50 re-imports)
  console.log('Test 2: HMR Re-Import Simulation (50 iterations)');
  let initialInstance = db;
  let reimportMismatches = 0;

  for (let i = 0; i < 50; i++) {
    delete require.cache[require.resolve('../../src/lib/db')];
    const reimported = require('../../src/lib/db').db;
    if (reimported !== initialInstance) {
      reimportMismatches++;
    }
  }

  console.log(`- Re-import Mismatches across 50 simulated HMR cycles: ${reimportMismatches}`);
  console.log(`- HMR Singleton Retention Test Passed: ${reimportMismatches === 0}\n`);

  // Test 3: High-Concurrency Parallel Query Stress Test (500 parallel queries)
  console.log('Test 3: High-Concurrency Parallel Query Stress Test');
  const CONCURRENCY_BURSTS = 10;
  const QUERIES_PER_BURST = 50;
  let totalSuccessfulQueries = 0;
  let totalFailedQueries = 0;
  const startTime = Date.now();

  for (let burst = 1; burst <= CONCURRENCY_BURSTS; burst++) {
    const promises = Array.from({ length: QUERIES_PER_BURST }, async (_, idx) => {
      try {
        // Execute parallel query
        const count = await db.user.count();
        return { success: true, count };
      } catch (err: any) {
        return { success: false, error: err.message };
      }
    });

    const results = await Promise.all(promises);
    const successCount = results.filter(r => r.success).length;
    const failCount = results.filter(r => !r.success).length;

    totalSuccessfulQueries += successCount;
    totalFailedQueries += failCount;
  }

  const duration = Date.now() - startTime;
  console.log(`- Total Parallel Queries Executed: ${CONCURRENCY_BURSTS * QUERIES_PER_BURST}`);
  console.log(`- Successful Queries: ${totalSuccessfulQueries}`);
  console.log(`- Failed Queries: ${totalFailedQueries}`);
  console.log(`- Duration: ${duration} ms (${(totalSuccessfulQueries / (duration / 1000)).toFixed(2)} req/sec)`);
  console.log(`- Concurrency Stress Test Passed: ${totalFailedQueries === 0}\n`);

  // Cleanup
  await db.$disconnect();
  console.log('--- PRISMA STRESS TEST COMPLETE ---');
}

runPrismaStressTests().catch((err) => {
  console.error('Fatal Error during Prisma Stress Test:', err);
  process.exit(1);
});
