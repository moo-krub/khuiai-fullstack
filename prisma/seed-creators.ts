/**
 * Seeds the creator leaderboard shown under the "ครีเอเตอร์" tab.
 * Avatars start as remote URLs; `npm run images:creators` pulls them into
 * public/creators/ and rewrites each row to the local path.
 *
 * Run: npm run db:seed:creators
 */
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const db = new PrismaClient();
const CDN = 'https://img.khuiai.com/khuiai.appspot.com/photoURLs/';

interface Seed {
  username: string;
  displayName: string;
  followers: number;
  characters: number;
  /** Chat + message activity across their characters and universes. */
  messages: number;
  chats: number;
  universeMessages: number;
  universeChats: number;
  weeklyGain: number;
  tier: string;
  avatar: string;
}

const CREATORS: Seed[] = [
  { username: 'Maya04', displayName: '𝐌𝐚𝐲𝐚[𝐗]', followers: 12400, characters: 88, messages: 512000, chats: 41200, universeMessages: 96000, universeChats: 7300, weeklyGain: 540, tier: 'MYTHIC', avatar: 'ON8Pzn839XdUEoYQ0XWeIZhQ1Zc2/7e79a9a6-baa5-4b97-8244-30eb4784e0ba' },
  { username: 'Xunny', displayName: '*₊𝑉𝑖𝑣𝑖𝑒𝑛𝑛𝑒˚❀', followers: 11600, characters: 71, messages: 604100, chats: 38900, universeMessages: 71000, universeChats: 5600, weeklyGain: 420, tier: 'LEGEND', avatar: 'mzA4kZzptaeeDAeNHrhgI3Vgfcw2/f8c4d3f7-68ae-4333-89aa-2f3b336f649e' },
  { username: 'PiNEARE_', displayName: '哥哥 𝜗𝜚˚⋆', followers: 11100, characters: 101, messages: 408700, chats: 35400, universeMessages: 64000, universeChats: 4900, weeklyGain: 380, tier: 'LEGEND', avatar: 'hr21okaZ9BMmBNYrtmoHi1qYTrR2/47ae6263-8749-49ef-986d-6a9098193bc2' },
  { username: 'SakuraLoveSex', displayName: 'Sakura | ซากุระ 🌸.', followers: 10800, characters: 124, messages: 372000, chats: 31800, universeMessages: 58000, universeChats: 4400, weeklyGain: 350, tier: 'EPIC', avatar: 'QxHEtJVPJaTTvGoLyGR6bFNcJ0x1/9b4cb6e2-1876-4234-aad3-e043780ce3e2' },
  { username: 'WIPCREAM', displayName: 'หมีมิ้นต์ตัวฟ้า ୨ৎ', followers: 9400, characters: 81, messages: 298000, chats: 27600, universeMessages: 41000, universeChats: 3300, weeklyGain: 310, tier: 'EPIC', avatar: 'O7VPFpG2RSTGyWXmogWh8ga57VF3/595fc4b9-204f-457c-aaa2-1db4d057ad77' },
  { username: 'Cather_', displayName: '九十二', followers: 8700, characters: 102, messages: 400500, chats: 26900, universeMessages: 38000, universeChats: 2900, weeklyGain: 260, tier: 'LEGEND', avatar: 'rDGWLPiyxFNLVe8GymxlxkABHDm1/1b640f61-aed9-42ee-88ba-0c0eef6a57b0' },
  { username: 'Aimmm', displayName: 'เอม', followers: 8100, characters: 99, messages: 314600, chats: 24100, universeMessages: 33000, universeChats: 2500, weeklyGain: 240, tier: 'PRO', avatar: 'JnhVX5rE87X9jxV0g0db0CmAmmJ2/920efeb7-0e98-47a8-b9b6-0ddb9173ef18' },
  { username: 'Mysterious553', displayName: '⋆˚ʚɞ Mysterious ʚɞ⋆˚', followers: 8100, characters: 96, messages: 281000, chats: 22800, universeMessages: 29000, universeChats: 2100, weeklyGain: 230, tier: 'MYTHIC', avatar: 'gPDjnA7fPMPtM0XkGF7jQ1IF7kU2/80687e9e-69cf-43c6-aff5-08676ff0ca46' },
  { username: 'kari080725', displayName: 'คาริส ขี้เกียจทำบอท', followers: 7200, characters: 90, messages: 244000, chats: 19700, universeMessages: 24000, universeChats: 1800, weeklyGain: 190, tier: 'PRO', avatar: 'fXCtGWTjLgZyK3aety2qbvXZtyg2/8e50fd8b-a079-47fd-8a8c-d01694c0943c' },
  { username: 'somuchsol', displayName: 'sol', followers: 6800, characters: 47, messages: 264000, chats: 18400, universeMessages: 21000, universeChats: 1600, weeklyGain: 175, tier: 'LEGEND', avatar: 'f0JdTH0Pe7ZPekSN34U70dLGYoF3/1843aa5e-c28e-4f70-8aab-35ff12ff72b8' },
  { username: 'Jenis6969', displayName: 'เจนนิส', followers: 6300, characters: 126, messages: 241300, chats: 17200, universeMessages: 18000, universeChats: 1400, weeklyGain: 160, tier: 'MASTER', avatar: 'iZGV8Ahg5XgldCnPbBvNIDaHkvZ2/7b074e9f-e2a4-4560-bde2-b03ab2c728df' },
  { username: 'maykodcool', displayName: 'เมย์', followers: 5900, characters: 54, messages: 237200, chats: 16100, universeMessages: 15000, universeChats: 1200, weeklyGain: 150, tier: 'MASTER', avatar: 'katH1ugidkZrLoKALlrBQMTSfaK2/fde36548-cfb0-41af-ac2a-d13dab9bbc7b' },
];

async function main() {
  const passwordHash = await bcrypt.hash('seeded-creator-account', 10);
  const base = Date.now();

  for (const [i, c] of CREATORS.entries()) {
    const data = {
      displayName: c.displayName,
      avatarUrl: CDN + c.avatar,
      tier: c.tier,
      followerCount: c.followers,
      characterCount: c.characters,
      messageCount: c.messages,
      chatCount: c.chats,
      universeMessageCount: c.universeMessages,
      universeChatCount: c.universeChats,
      weeklyFollowerGain: c.weeklyGain,
    };
    await db.user.upsert({
      where: { username: c.username },
      update: data,
      create: {
        ...data,
        username: c.username,
        email: `${c.username.toLowerCase()}@creators.khuiai.local`,
        passwordHash,
        createdAt: new Date(base - i * 86_400_000),
      },
    });
  }

  console.log(`Done. ${CREATORS.length} creators in the database.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
