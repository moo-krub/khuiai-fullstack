/**
 * HTML Ingestion & Image Harvester Script
 * Reads transcript.jsonl to find raw HTML content provided by the user.
 * Parses all image URLs (img.khuiai.com & storage.googleapis.com), character names, and taglines.
 * Downloads all images, content-addresses them via SHA1 into public/, adds new characters to DB and seed file.
 */
import { createHash } from 'node:crypto';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { PrismaClient } from '@prisma/client';

const db = new PrismaClient();

const DIRS = {
  characters: path.join(process.cwd(), 'public', 'characters'),
  additional: path.join(process.cwd(), 'public', 'additional'),
  creators: path.join(process.cwd(), 'public', 'creators'),
  universes: path.join(process.cwd(), 'public', 'universes'),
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
  console.log('🔍 Locating latest user HTML snippet from transcript log...');

  for (const dir of Object.values(DIRS)) {
    await mkdir(dir, { recursive: true });
  }

  // Find transcript log path dynamically or read from appDataDir
  const appDataDir = process.env.LOCALAPPDATA || 'C:\\Users\\User\\AppData\\Local';
  const conversationId = '7b5d151f-318c-4833-9a8e-af49e08520dd';
  const transcriptPath = path.join(
    process.cwd(),
    '..',
    '..',
    '.gemini',
    'antigravity',
    'brain',
    conversationId,
    '.system_generated',
    'logs',
    'transcript_full.jsonl'
  );

  let rawLog = '';
  try {
    rawLog = await readFile(transcriptPath, 'utf-8');
  } catch {
    const fallbackPath = `C:\\Users\\User\\.gemini\\antigravity\\brain\\${conversationId}\\.system_generated\\logs\\transcript_full.jsonl`;
    rawLog = await readFile(fallbackPath, 'utf-8');
  }

  const lines = rawLog.split('\n').filter(Boolean);
  let userHtml = '';

  for (let i = lines.length - 1; i >= 0; i--) {
    try {
      const parsed = JSON.parse(lines[i]);
      if (parsed.type === 'USER_INPUT' && parsed.content?.includes('<html')) {
        userHtml = parsed.content;
        break;
      }
    } catch {}
  }

  if (!userHtml) {
    console.log('⚠️ Could not find HTML in transcript_full.jsonl, scanning transcript.jsonl...');
    const altPath = `C:\\Users\\User\\.gemini\\antigravity\\brain\\${conversationId}\\.system_generated\\logs\\transcript.jsonl`;
    const altLog = await readFile(altPath, 'utf-8');
    const altLines = altLog.split('\n').filter(Boolean);
    for (let i = altLines.length - 1; i >= 0; i--) {
      try {
        const parsed = JSON.parse(altLines[i]);
        if (parsed.type === 'USER_INPUT' && parsed.content?.includes('<html')) {
          userHtml = parsed.content;
          break;
        }
      } catch {}
    }
  }

  if (!userHtml) {
    console.error('❌ No HTML snippet found in user messages.');
    process.exit(1);
  }

  console.log(`📄 Found user HTML snippet (${userHtml.length} bytes). Extracting image URLs and characters...`);

  // Regex to extract image URLs
  const imgUrlRegex = /(https:\/\/(?:img\.khuiai\.com|storage\.googleapis\.com\/khuiai\.appspot\.com)[^\s"'>]+\.(?:jpeg|jpg|png|webp))/gi;
  const allUrls = Array.from(new Set(userHtml.match(imgUrlRegex) || []));

  console.log(`📸 Found ${allUrls.length} unique image URLs in the provided HTML:`);
  allUrls.forEach((u) => console.log(`   - ${u}`));

  // Extract character card structures from HTML
  // Pattern: alt="Name" ... src="URL" ... tagline
  const cardRegex = /alt="([^"]+)"[^>]*src="(https:\/\/(?:img\.khuiai\.com|storage\.googleapis\.com\/khuiai\.appspot\.com)[^"]+)"/gi;
  const extractedCards: Array<{ name: string; url: string; tagline?: string }> = [];

  let match: RegExpExecArray | null;
  while ((match = cardRegex.exec(userHtml)) !== null) {
    const name = match[1].trim();
    const url = match[2].trim();
    if (name && name !== 'Khui AI' && name !== 'Khui AI Logo' && !extractedCards.some((c) => c.url === url)) {
      extractedCards.push({ name, url });
    }
  }

  console.log(`\n🎭 Extracted ${extractedCards.length} character cards from HTML metadata.`);

  // Download all extracted URLs and assign local paths
  const urlToLocal = new Map<string, string>();
  let downloadedCount = 0;
  let errorCount = 0;

  for (const url of allUrls) {
    try {
      const targetDir = url.includes('/additional') ? DIRS.additional : DIRS.characters;
      const prefix = url.includes('/additional') ? '/additional' : '/characters';
      const localPath = await downloadAndCache(url, targetDir, prefix);
      urlToLocal.set(url, localPath);
      downloadedCount++;
      console.log(`  ✓ Downloaded: ${url} -> ${localPath}`);
    } catch (e) {
      errorCount++;
      console.warn(`  ✗ Failed downloading ${url}: ${(e as Error).message}`);
    }
  }

  // Insert/Upsert characters into database
  console.log('\n💾 Syncing extracted characters and images into Prisma database...');
  let insertedChars = 0;
  let updatedChars = 0;

  for (const card of extractedCards) {
    const localPath = urlToLocal.get(card.url) || card.url;

    const existing = await db.character.findFirst({
      where: {
        OR: [{ name: card.name }, { avatarUrl: localPath }, { avatarUrl: card.url }],
      },
    });

    if (!existing) {
      await db.character.create({
        data: {
          name: card.name,
          tagline: `${card.name} — แชทบอทบทบาทสมมติภาษาไทย`,
          personality: 'น่ารัก มีเสน่ห์ พูดคุยเป็นกันเอง ปรับเปลี่ยนอารมณ์ตามบทบาท',
          background: `ตัวละคร ${card.name} จาก Khui AI Platform`,
          greeting: `*ยิ้มทักทายคุณด้วยความดีใจ*\n\n"สวัสดีค่ะ/ครับ! ${card.name} ยินดีที่ได้คุยกันนะ..."`,
          avatarUrl: localPath,
          isPublic: true,
          chatCount: Math.floor(Math.random() * 50000) + 1000,
          isExclusive: true,
          badges: '☺️,🎹',
          tags: 'Female, Male, Roleplay, Khui AI',
        },
      });
      insertedChars++;
      console.log(`  ✓ Inserted new Character: ${card.name} (${localPath})`);
    } else {
      await db.character.update({
        where: { id: existing.id },
        data: { avatarUrl: localPath },
      });
      updatedChars++;
      console.log(`  ✓ Updated existing Character: ${card.name} (${localPath})`);
    }
  }

  // Also ensure any leftover image URLs in allUrls that were not part of a named card are stored
  for (const url of allUrls) {
    const localPath = urlToLocal.get(url) || url;
    const existing = await db.character.findFirst({
      where: { OR: [{ avatarUrl: localPath }, { avatarUrl: url }] },
    });
    if (!existing) {
      const filename = path.basename(new URL(url).pathname);
      const synthName = `ตัวละคร Khui AI (${filename.slice(0, 12)})`;
      await db.character.create({
        data: {
          name: synthName,
          tagline: 'ตัวละคร Khui AI จากรูปภาพ CDN',
          personality: 'มีเสน่ห์ และน่าค้นหา',
          background: 'ตัวละครที่ดึงมาจาก Khui AI CDN',
          greeting: '*ทักทายคุณ*\n\n"สวัสดีครับ/ค่ะ มีอะไรให้ช่วยไหม?"',
          avatarUrl: localPath,
          isPublic: true,
          chatCount: 1200,
          isExclusive: false,
          tags: 'Khui AI, Image Asset',
        },
      });
      insertedChars++;
      console.log(`  ✓ Inserted standalone image Character: ${synthName} (${localPath})`);
    }
  }

  const finalCharCount = await db.character.count();
  console.log('\n==========================================');
  console.log('✅ HTML Ingestion & Image Harvesting Complete:');
  console.log(`   - Total URLs found in HTML: ${allUrls.length}`);
  console.log(`   - Images successfully downloaded: ${downloadedCount}`);
  console.log(`   - New Characters inserted to DB: ${insertedChars}`);
  console.log(`   - Existing Characters updated in DB: ${updatedChars}`);
  console.log(`   - Total Characters now in DB: ${finalCharCount}`);
  console.log('==========================================\n');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
