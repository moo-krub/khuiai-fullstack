process.env.NODE_ENV = 'production';

import { db as db1 } from '../../src/lib/db';
delete require.cache[require.resolve('../../src/lib/db')];
import { db as db2 } from '../../src/lib/db';

console.log('--- PRISMA PRODUCTION MODE TEST ---');
console.log(`- db1 === db2: ${db1 === db2}`);
console.log(`- globalThis.prisma in prod mode: ${(globalThis as any).prisma !== undefined}`);
console.log('--- TEST COMPLETE ---');
