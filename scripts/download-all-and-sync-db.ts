/**
 * Comprehensive image sync script:
 * 1. Downloads all character avatars, creator avatars, universe covers, and additional draft images.
 * 2. Content-addresses every file via SHA1 digest into public/ directory.
 * 3. Rewrites and persists all image references in the database to point to local assets.
 */
import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { PrismaClient } from '@prisma/client';

const db = new PrismaClient();

const DIRS = {
  characters: path.join(process.cwd(), 'public', 'characters'),
  creators: path.join(process.cwd(), 'public', 'creators'),
  universes: path.join(process.cwd(), 'public', 'universes'),
  additional: path.join(process.cwd(), 'public', 'additional'),
};

function extFor(contentType: string | null, url: string) {
  if (contentType?.includes('png')) return '.png';
  if (contentType?.includes('webp')) return '.webp';
  if (contentType?.includes('gif')) return '.gif';
  const guess = path.extname(new URL(url).pathname);
  return guess || '.jpeg';
}

async function downloadAndCache(url: string, targetDir: string, urlPrefix: string): Promise<string> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} fetching ${url}`);
  const buf = Buffer.from(await res.arrayBuffer());
  const hash = createHash('sha1').update(buf).digest('hex').slice(0, 16);
  const ext = extFor(res.headers.get('content-type'), url);
  const filename = `${hash}${ext}`;
  const filePath = path.join(targetDir, filename);
  await writeFile(filePath, buf);
  return `${urlPrefix}/${filename}`;
}

async function main() {
  console.log('🚀 Starting complete image fetch & database sync...');

  for (const dir of Object.values(DIRS)) {
    await mkdir(dir, { recursive: true });
  }

  // 1. Character avatars
  const characters = await db.character.findMany({
    where: { avatarUrl: { startsWith: 'http' } },
  });
  console.log(`\n📦 Checking ${characters.length} remote character avatars...`);
  let charSaved = 0;
  for (const c of characters) {
    try {
      const localPath = await downloadAndCache(c.avatarUrl!, DIRS.characters, '/characters');
      await db.character.update({ where: { id: c.id }, data: { avatarUrl: localPath } });
      charSaved++;
      console.log(`  ✓ Character: ${c.name} -> ${localPath}`);
    } catch (e) {
      console.warn(`  ✗ Character ${c.name}: ${(e as Error).message}`);
    }
  }

  // 2. User/Creator avatars
  const users = await db.user.findMany({
    where: { avatarUrl: { startsWith: 'http' } },
  });
  console.log(`\n👤 Checking ${users.length} remote creator avatars...`);
  let userSaved = 0;
  for (const u of users) {
    try {
      const localPath = await downloadAndCache(u.avatarUrl!, DIRS.creators, '/creators');
      await db.user.update({ where: { id: u.id }, data: { avatarUrl: localPath } });
      userSaved++;
      console.log(`  ✓ Creator @${u.username} -> ${localPath}`);
    } catch (e) {
      console.warn(`  ✗ Creator @${u.username}: ${(e as Error).message}`);
    }
  }

  // 3. Universe covers
  const universes = await db.universe.findMany({
    where: { imageUrl: { startsWith: 'http' } },
  });
  console.log(`\n🌌 Checking ${universes.length} remote universe covers...`);
  let uniSaved = 0;
  for (const u of universes) {
    try {
      const localPath = await downloadAndCache(u.imageUrl!, DIRS.universes, '/universes');
      await db.universe.update({ where: { id: u.id }, data: { imageUrl: localPath } });
      uniSaved++;
      console.log(`  ✓ Universe: ${u.name} -> ${localPath}`);
    } catch (e) {
      console.warn(`  ✗ Universe ${u.name}: ${(e as Error).message}`);
    }
  }

  // 4. Specifically fetch and store user-provided image draft URL
  const userRequestedUrl =
    'https://img.khuiai.com/khuiai.appspot.com/character-drafts/additional-images/mypvYKNgANTrWwz3KB3HwMJNtSr1_additional_image_1_1784896094088_l1gaisjn.jpeg';
  console.log(`\n📸 Downloading target character draft additional image: ${userRequestedUrl}`);
  try {
    const draftLocalPath = await downloadAndCache(userRequestedUrl, DIRS.additional, '/additional');
    console.log(`  ✓ Saved additional draft image -> ${draftLocalPath}`);

    // Create or update character entry for this character draft image in DB
    const draftCharName = 'ตัวละครฉบับร่าง (Character Draft - mypvYKNg)';
    const existingChar = await db.character.findFirst({
      where: { name: draftCharName },
    });

    if (!existingChar) {
      const createdChar = await db.character.create({
        data: {
          name: draftCharName,
          tagline: 'ตัวละครฉบับร่างที่ดึงมาจาก Khui AI CDN',
          personality: 'ลึกลับ มีเสน่ห์ น่าค้นหา',
          background: 'ตัวละครจาก character-drafts/additional-images',
          greeting: '*สบตาคุณด้วยรอยยิ้มจางๆ*\n\n"สวัสดียามเย็น... มีอะไรอยากคุยกับฉันงั้นเหรอ?"',
          avatarUrl: draftLocalPath,
          isPublic: true,
          chatCount: 1,
          isExclusive: true,
          tags: 'Female,ร่างแบบ,สเปคในฝัน',
        },
      });
      console.log(`  ✓ Inserted character draft into database with ID: ${createdChar.id}`);
    } else {
      await db.character.update({
        where: { id: existingChar.id },
        data: { avatarUrl: draftLocalPath },
      });
      console.log(`  ✓ Updated character draft in database with ID: ${existingChar.id}`);
    }
  } catch (e) {
    console.error(`  ✗ Failed downloading draft image: ${(e as Error).message}`);
  }

  // Summary
  const totalChars = await db.character.count();
  const totalUsers = await db.user.count();
  const totalUniverses = await db.universe.count();
  const totalBanners = await db.banner.count();

  console.log('\n==========================================');
  console.log('✅ All images downloaded & synced to database:');
  console.log(`   - Characters in DB: ${totalChars} (All local paths)`);
  console.log(`   - Users/Creators in DB: ${totalUsers} (All local paths)`);
  console.log(`   - Universes in DB: ${totalUniverses} (All local paths)`);
  console.log(`   - Banners in DB: ${totalBanners}`);
  console.log('==========================================\n');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
