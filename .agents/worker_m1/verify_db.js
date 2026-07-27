const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  console.log('=== KHUI AI DATABASE VERIFICATION ===');
  console.log('Users count:', await prisma.user.count());
  console.log('Characters count:', await prisma.character.count());
  console.log('Conversations count:', await prisma.conversation.count());
  console.log('Messages count:', await prisma.message.count());
  console.log('Missions count:', await prisma.mission.count());
  console.log('Checkins count:', await prisma.checkin.count());
  console.log('Gifts count:', await prisma.gift.count());
  console.log('CoinTransactions count:', await prisma.coinTransaction.count());
  console.log('UserMissions count:', await prisma.userMission.count());

  const users = await prisma.user.findMany({ select: { email: true, username: true, tier: true, coins: true } });
  console.log('\nUsers details:', JSON.stringify(users, null, 2));

  const chars = await prisma.character.findMany({ select: { name: true, chatCount: true } });
  console.log('\nCharacters list:', JSON.stringify(chars, null, 2));
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
