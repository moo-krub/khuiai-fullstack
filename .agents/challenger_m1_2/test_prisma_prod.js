process.env.NODE_ENV = 'production';

// Clear module cache
delete require.cache[require.resolve('../../src/lib/db')];

const prodDb1 = require('../../src/lib/db').db;
delete require.cache[require.resolve('../../src/lib/db')];
const prodDb2 = require('../../src/lib/db').db;

console.log('--- PRISMA PRODUCTION MODE TEST ---');
console.log(`- prodDb1 === prodDb2 (when re-imported in prod mode): ${prodDb1 === prodDb2}`);
console.log(`- globalThis.prisma in prod mode: ${globalThis.prisma !== undefined}`);
console.log('--- TEST COMPLETE ---');
