/**
 * Seeds the 232 ranked & top Tunwalai Dream Chat characters into Khui AI.
 *
 * Run: npx tsx prisma/seed-tunwalai.ts
 */
import fs from 'node:fs';
import path from 'node:path';
import { PrismaClient } from '@prisma/client';

const db = new PrismaClient();

interface TunwalaiTag {
  name?: string;
  value?: string;
}

interface TunwalaiUserRole {
  name?: string;
  description?: string;
}

interface TunwalaiCharacter {
  id: string;
  name: string;
  tagline?: string | null;
  bio?: string | null;
  roleDescription?: string | null;
  greeting?: string | null;
  tags?: TunwalaiTag[] | null;
  defaultUserRole?: TunwalaiUserRole[] | null;
  chatCount?: number | null;
  likeCount?: number | null;
  messageCount?: number | null;
  isMatureContent?: boolean | null;
}

function resolveLocalAvatar(id: string, avatarsDir: string): string | null {
  for (const ext of ['.jpg', '.jpeg', '.png', '.webp', '.gif']) {
    const candidate = path.join(avatarsDir, `${id}${ext}`);
    if (fs.existsSync(candidate)) {
      return `/avatars/tunwalai/${id}${ext}`;
    }
  }
  return null;
}

async function main() {
  const dataPath = path.join(process.cwd(), 'prisma', 'data', 'tunwalai-characters.json');
  const avatarsDir = path.join(process.cwd(), 'public', 'avatars', 'tunwalai');

  const raw = fs.readFileSync(dataPath, 'utf-8');
  const characters: TunwalaiCharacter[] = JSON.parse(raw);

  console.log(`Seeding ${characters.length} Tunwalai characters...`);

  let upserted = 0;
  for (const c of characters) {
    const avatarUrl = resolveLocalAvatar(c.id, avatarsDir);
    const tags = (c.tags ?? [])
      .map((t) => t.name || t.value || '')
      .filter(Boolean)
      .join(',');

    const userRoles = (c.defaultUserRole ?? [])
      .map((ur) => `${ur.name || '{{user}}'}: ${ur.description || ''}`.trim())
      .filter(Boolean)
      .join('\n\n');

    const personality = (c.roleDescription || c.bio || c.tagline || c.name).trim();
    const background = (c.bio || c.roleDescription || c.tagline || c.name).trim();

    await db.character.upsert({
      where: { id: c.id },
      update: {
        name: c.name,
        tagline: c.tagline ?? null,
        personality,
        background,
        greeting: c.greeting ?? null,
        avatarUrl,
        isPublic: true,
        chatCount: c.chatCount ?? 0,
        likeCount: c.likeCount ?? 0,
        messageCount: c.messageCount ?? 0,
        tags: tags || null,
        roleTemplate: userRoles || null,
        scenario: c.roleDescription ?? null,
        isAdult: Boolean(c.isMatureContent),
      },
      create: {
        id: c.id,
        name: c.name,
        tagline: c.tagline ?? null,
        personality,
        background,
        greeting: c.greeting ?? null,
        avatarUrl,
        isPublic: true,
        chatCount: c.chatCount ?? 0,
        likeCount: c.likeCount ?? 0,
        messageCount: c.messageCount ?? 0,
        tags: tags || null,
        roleTemplate: userRoles || null,
        scenario: c.roleDescription ?? null,
        isAdult: Boolean(c.isMatureContent),
      },
    });
    upserted++;
  }

  console.log(`Done! Upserted ${upserted} characters.`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await db.$disconnect();
  });
