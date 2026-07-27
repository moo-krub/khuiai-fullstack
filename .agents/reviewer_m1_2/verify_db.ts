import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function verify() {
  console.log('--- USERS ---');
  const users = await prisma.user.findMany({
    include: {
      checkins: true,
      coinTransactions: true,
      userMissions: true,
      giftsSent: true,
      conversations: true,
    },
  });
  console.log(`Count: ${users.length}`);
  users.forEach((u) => {
    console.log(`User: ${u.email} | ${u.username} | Tier: ${u.tier} | Coins: ${u.coins} | Streak: ${u.streakCount}`);
  });

  console.log('\n--- CHARACTERS ---');
  const characters = await prisma.character.findMany();
  console.log(`Count: ${characters.length}`);
  characters.forEach((c) => {
    console.log(`Char: [${c.id}] ${c.name} | CreatorId: ${c.creatorId} | Public: ${c.isPublic} | Chats: ${c.chatCount}`);
    console.log(`  Personality: ${c.personality}`);
  });

  console.log('\n--- CONVERSATIONS & MESSAGES ---');
  const convs = await prisma.conversation.findMany({
    include: {
      user: true,
      character: true,
      messages: true,
    },
  });
  console.log(`Count: ${convs.length}`);
  convs.forEach((conv) => {
    console.log(`Conv: [${conv.id}] User: ${conv.user.email} <-> Char: ${conv.character.name} | Title: ${conv.title}`);
    console.log(`  Messages (${conv.messages.length}):`);
    conv.messages.forEach((m) => {
      console.log(`    [${m.role}] ${m.content}`);
    });
  });

  console.log('\n--- MISSIONS & USER MISSIONS ---');
  const missions = await prisma.mission.findMany({
    include: { userMissions: true },
  });
  console.log(`Missions Count: ${missions.length}`);
  missions.forEach((m) => {
    console.log(`Mission: ${m.title} | Category: ${m.category} | Reward: ${m.rewardCoins} coins | Completions: ${m.userMissions.length}`);
  });

  console.log('\n--- CHECKINS ---');
  const checkins = await prisma.checkin.findMany({ include: { user: true } });
  console.log(`Checkins Count: ${checkins.length}`);
  checkins.forEach((ck) => {
    console.log(`Checkin: User ${ck.user.email} | StreakDay: ${ck.streakDay} | Coins: ${ck.coinsEarned} | At: ${ck.checkedInAt}`);
  });

  console.log('\n--- GIFTS ---');
  const gifts = await prisma.gift.findMany({ include: { sender: true, character: true } });
  console.log(`Gifts Count: ${gifts.length}`);
  gifts.forEach((g) => {
    console.log(`Gift: ${g.sender.username} -> ${g.character.name} | Type: ${g.giftType} | Amount: ${g.amount}`);
  });

  console.log('\n--- COIN TRANSACTIONS ---');
  const txs = await prisma.coinTransaction.findMany({ include: { user: true } });
  console.log(`Transactions Count: ${txs.length}`);
  txs.forEach((tx) => {
    console.log(`Tx: User ${tx.user.email} | Type: ${tx.type} | Amount: ${tx.amount} | Desc: ${tx.description}`);
  });

  await prisma.$disconnect();
}

verify().catch((e) => {
  console.error(e);
  process.exit(1);
});
