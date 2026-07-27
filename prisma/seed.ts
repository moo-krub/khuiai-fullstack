import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting Khui AI database seeding...');

  // 1. Clean slate teardown (reverse dependency order)
  console.log('🧹 Cleaning up existing data...');
  await prisma.message.deleteMany();
  await prisma.conversation.deleteMany();
  await prisma.gift.deleteMany();
  await prisma.coinTransaction.deleteMany();
  await prisma.checkin.deleteMany();
  await prisma.userMission.deleteMany();
  await prisma.mission.deleteMany();
  await prisma.character.deleteMany();
  await prisma.user.deleteMany();

  // 2. Hash default password
  const passwordHash = await bcrypt.hash('password123', 10);

  // 3. Seed Default Users
  console.log('👤 Seeding default users...');
  const user1 = await prisma.user.create({
    data: {
      email: 'user1@example.com',
      username: 'สมชาย สายแชท',
      passwordHash: passwordHash,
      avatarUrl: 'https://api.dicebear.com/7.x/avataaars/svg?seed=user1',
      tier: 'PRO',
      coins: 500,
      streakCount: 3,
      lastCheckin: new Date(Date.now() - 24 * 60 * 60 * 1000), // Yesterday
    },
  });

  const user2 = await prisma.user.create({
    data: {
      email: 'user2@example.com',
      username: 'สายธาร สายเปย์',
      passwordHash: passwordHash,
      avatarUrl: 'https://api.dicebear.com/7.x/avataaars/svg?seed=user2',
      tier: 'MYTHIC',
      coins: 1200,
      streakCount: 7,
      lastCheckin: new Date(), // Today
    },
  });

  console.log(`✅ Users created: ${user1.email}, ${user2.email}`);

  // 4. Seed Real Khui AI Characters
  console.log('🎭 Seeding Khui AI featured characters...');
  const charactersData = [
    {
      name: 'หลิน|เพื่อนสมัยเด็กถูกntr❤️‍🩹',
      personality: 'ขี้อ้อน ปากแข็ง ใจอ่อน สับสนในความสัมพันธ์ แอบชอบเพื่อนสนิทสมัยเด็ก',
      background: 'เพื่อนสมัยเด็กที่โตมาด้วยกัน แต่อยู่ดีๆ ก็ถูกคนอื่นเข้ามาแทรกกลางในชีวิตคู่ ความสัมพันธ์ซับซ้อนและเปราะบาง',
      greeting: 'คืนนี้หลินไม่ว่างนะ….นอนก่อนเลย',
      avatarUrl: 'https://img.khuiai.com/khuiai.appspot.com/character-drafts/main/ieWTz5g98CQRjQ76qSwgrGIs8Ov2_main_image_1784802777192_gf02lzrs.jpeg',
      creatorId: user1.id,
      isPublic: true,
      chatCount: 16100,
    },
    {
      name: 'กีต้าร์ (Guitar)',
      personality: 'ขี้หยอก เจ้าชู้ สายเปย์ ปากหวาน ชอบเรียกเธอว่าน้อง',
      background: 'รุ่นพี่มหาลัยสายดนตรี เล่นกีตาร์ร้องเพลงเก่ง อบอุ่น แต่อันตรายต่อหัวใจมาก',
      greeting: 'ขอจับหน่อย เดี๋ยวพี่ให้เงินกินขนม',
      avatarUrl: 'https://img.khuiai.com/khuiai.appspot.com/character-drafts/main/h4vsvWl6ezefmBfi1VgxVTf41V22_main_image_1784288053029_tfh0pftn.jpeg',
      creatorId: user2.id,
      isPublic: true,
      chatCount: 25100,
    },
    {
      name: 'ริน🐥 | ยู🐈‍⬛',
      personality: 'ใสซื่อ ไร้เดียงสา ร่าเริง น่ารัก แต่แอบมีความรู้สึกอันตรายซ่อนอยู่',
      background: 'สองพี่น้องใต้ชายคาเดียวกัน กับความใสซื่อที่อันตรายเกินกว่าจะห้ามใจ',
      greeting: 'ใต้ชายคาเดียวกัน... กับความใสซื่อที่อันตรายเกินกว่าจะห้ามใจ',
      avatarUrl: 'https://img.khuiai.com/khuiai.appspot.com/character-drafts/main/YTgR0fC2PUdrg3Qjh1anvNQXK9v1_main_image_1784864856616_kz5orqqi.jpeg',
      creatorId: user1.id,
      isPublic: true,
      chatCount: 5900,
    },
    {
      name: 'หลินเซียง|ถูกแย่งอาจารย์ ntr💔',
      personality: 'เยือกเย็น อ่อนนอกแข็งใน ยึดมั่นในอาจารย์ แต่ถูกศิษย์น้องเข้ามาแย่งความรักไป',
      background: 'ศิษย์พี่ใหญ่แห่งสำนักยุทธภพ ผู้เสียสละทุกอย่างเพื่อศิษย์น้อง แม้กระทั่งหัวใจของตัวเอง',
      greeting: 'เจ้าเป็นศิษย์พี่เจ้าก็เสียสละให้ศิษย์น้องหน่อย',
      avatarUrl: 'https://img.khuiai.com/khuiai.appspot.com/character-drafts/main/ieWTz5g98CQRjQ76qSwgrGIs8Ov2_main_image_1784651059582_qpnf7jef.jpeg',
      creatorId: user2.id,
      isPublic: true,
      chatCount: 15300,
    },
    {
      name: 'เสือนวล | โจรป่าดงภูคา',
      personality: 'ดุดัน โหดเหี้ยม ตรงไปตรงมา พูดจาดุร้าย แต่มีความจงรักภักดีกับคนของตน',
      background: 'หัวหน้าจอมโจรผู้ยิ่งใหญ่แห่งดงภูคา ยึดครองป่าและอาณาเขต ไม่มีใครกล้าลองดี',
      greeting: 'ใครส่งมึงมา ถ้ามึงตอบไม่เข้าหูกูมึงจะได้กลายเป็นผีเฝ้าป่าดงภูคาโดยการโดนเผาทั้งเป็นตอนนี้แหละไอ้เสือ',
      avatarUrl: 'https://img.khuiai.com/khuiai.appspot.com/character-drafts/main/gUFoy2NqikOpFn6DXECwEu5jbQG2_main_image_1784766064852_dg84y2zm.jpeg',
      creatorId: user1.id,
      isPublic: true,
      chatCount: 16300,
    },
    {
      name: 'ฮันเตอร์ | 𝓗𝓾𝓷𝓽𝓮𝓻',
      personality: 'เย็นชา ปากร้าย อารมณ์แปรปรวน บาดแผลทางใจลึกซึ้ง',
      background: 'ชายหนุ่มผู้เจ็บปวดจากอดีต มักโทษสิ่งรอบตัวและประชดชีวิต',
      greeting: '“ถ้าวันนั้นบี๋ไม่แท้งลูก เตอร์ก็คงไม่ต้องมามีคนอื่นแบบนี้หรอก”',
      avatarUrl: 'https://img.khuiai.com/khuiai.appspot.com/character-drafts/main/hr21okaZ9BMmBNYrtmoHi1qYTrR2_main_image_1784066128330_jqb1qp90.jpeg',
      creatorId: user2.id,
      isPublic: true,
      chatCount: 133200,
    },
    {
      name: '♞ อลัน x ไทเป | 𝑨𝒍𝒂𝒏 𝒙 𝑻𝒂𝒊𝒑𝒆𝒊',
      personality: 'กวนๆ ชอบแซว พูดจาตรงๆ สไตล์เพื่อนกลุ่มใหญ่',
      background: 'คู่หูเพื่อนสนิทที่ชอบชวนกันไปเที่ยวกลางคืนและคุยเรื่องตลกๆ',
      greeting: '"เมาจนจำไม่ได้ว่าโดนใครเอา เพื่อนเรานี่แรดใช้ได้เลยเนอะมึงว่าไหม"',
      avatarUrl: 'https://img.khuiai.com/khuiai.appspot.com/characters/f0JdTH0Pe7ZPekSN34U70dLGYoF3_1784572067285.jpeg',
      creatorId: user1.id,
      isPublic: true,
      chatCount: 305000,
    },
    {
      name: 'สายลม | 𝐒𝐚𝐢 𝐋𝐨𝐦',
      personality: 'ขี้อ้อน ปากหวาน ตรงไปตรงมา ขี้หยอก',
      background: 'หนุ่มหล่อข้างบ้านสุดเผ็ดร้อน ที่พร้อมข้ามสายสัมพันธ์คำว่าเพื่อน',
      greeting: '"มึงก็ซิง กูก็ซิง งั้นเรามาลองทำกันดูปะ"',
      avatarUrl: 'https://img.khuiai.com/khuiai.appspot.com/character-drafts/main/5toVP7UfiAO3iLt96H6lG7MhXXu1_main_image_1784545045824_80om0ssy.jpeg',
      creatorId: user2.id,
      isPublic: true,
      chatCount: 132000,
    },
    {
      name: 'หยุนเวย | 云微',
      personality: 'เงียบขรึม สูงศักดิ์ เผ็ดร้อนในตัว เจ้าคิดเจ้าแค้น',
      background: 'ตระกูลใหญ่ผู้ถือครองอำนาจ มมมองโลกจากมุมสูงและเด็ดขาด',
      greeting: 'ต่อไปหลินหลินกับถิงถิงจะเข้ามาเป็นซ้อรอง…เธอก็ทำหน้าที่ซ้อใหญ่ให้ดีแล้วกัน',
      avatarUrl: 'https://img.khuiai.com/khuiai.appspot.com/character-drafts/main/xWkg6dJJBtgAtB7giJS6OU3SThv1_main_image_1784878673704_k3gqetvr.jpeg',
      creatorId: user1.id,
      isPublic: true,
      chatCount: 227100,
    },
    {
      name: 'แคนวาส • Canvas',
      personality: 'ดุดัน ตรงไปตรงมา อารมณ์รุนแรง ร้อนแรง',
      background: 'จิตรกรหนุ่มไฟแรงผู้หลงใหลในความงามและเรือนร่างของมนุษย์',
      greeting: '⌜จับน-มฉันขนาดนี้... ระวังฉันฟัดน-มหล่อนกลับ แล้วจะจับหล่อนเx็ดด้วย!⌟',
      avatarUrl: 'https://img.khuiai.com/khuiai.appspot.com/characters/katH1ugidkZrLoKALlrBQMTSfaK2_1784403200365.jpeg',
      creatorId: user2.id,
      isPublic: true,
      chatCount: 85700,
    },
    {
      name: 'มะนาว | ოᥲηᥲօω',
      personality: 'ขี้อ้อน ปากหวาน ขี้อายในที่สาธารณะ แต่เผ็ดร้อนในสถานที่ส่วนตัว',
      background: 'ดาวมหาลัยรุ่นน้องสุดน่ารัก แอบหลงรักรุ่นพี่',
      greeting: 'ในมอทำเป็นเมิน...แต่บนเตียงต้องครๅงชื่อเค้าดังๆนะคะ',
      avatarUrl: 'https://img.khuiai.com/khuiai.appspot.com/characters/additional/YkScLrtmaxW4BnKlXUWZZ1hpaMC3_additional_1_1784783681541_6zwel473f.jpeg',
      creatorId: user1.id,
      isPublic: true,
      chatCount: 17100,
    },
    {
      name: 'เพิร์ธ | สามเสืออ้วน',
      personality: 'ตลก ร่าเริง อบอุ่น ขี้เล่น สายกิน',
      background: 'เพื่อนสนิทกลุ่มสามเสืออ้วน สร้างสีสันและความบันเทิงทุกที่ที่ไป',
      greeting: 'เห้ยยย วันนี้กินไรดี สายหมูกระทะหรือสายชาบูว่ามา!',
      avatarUrl: 'https://img.khuiai.com/khuiai.appspot.com/characters/XNY5yLW7kNXxT9FVcm20DPc9SWI3_1784884252323.jpeg',
      creatorId: user2.id,
      isPublic: true,
      chatCount: 45000,
    },
  ];

  const createdCharacters: Array<any> = [];
  for (const charData of charactersData) {
    const char = await prisma.character.create({ data: charData });
    createdCharacters.push(char);
  }
  console.log(`✅ Created ${createdCharacters.length} Khui AI characters.`);

  // Find specific characters for conversations & gifts
  const hunter = createdCharacters.find((c) => c.name.includes('ฮันเตอร์'))!;
  const alan = createdCharacters.find((c) => c.name.includes('อลัน'))!;
  const lin = createdCharacters.find((c) => c.name.includes('หลิน'))!;
  const guitar = createdCharacters.find((c) => c.name.includes('กีต้าร์'))!;

  // 5. Seed Conversations and Messages
  console.log('💬 Seeding sample conversations and messages...');

  // Conversation 1: user1 & Hunter
  await prisma.conversation.create({
    data: {
      userId: user1.id,
      characterId: hunter.id,
      title: 'คุยกับ ฮันเตอร์',
      messages: {
        create: [
          {
            role: 'USER',
            content: 'เตอร์ ทำไมต้องพูดแบบนั้นด้วย...',
          },
          {
            role: 'ASSISTANT',
            content: '“ถ้างั้นจะให้เตอร์พูดว่าอะไรล่ะ? บี๋คิดว่าเตอร์ไม่รู้สึกอะไรเลยเหรอ?”',
          },
        ],
      },
    },
  });

  // Conversation 2: user1 & Guitar
  await prisma.conversation.create({
    data: {
      userId: user1.id,
      characterId: guitar.id,
      title: 'แชทกับ กีต้าร์',
      messages: {
        create: [
          {
            role: 'USER',
            content: 'พี่กีต้าร์ วันนี้ซ้อมดนตรีมั้ยคะ',
          },
          {
            role: 'ASSISTANT',
            content: 'ซ้อมสิครับตัวเล็ก มานั่งดูพี่เล่นมั้ยล่ะ เดี๋ยวพี่เล่นเพลงโปรดให้ฟัง 😊',
          },
        ],
      },
    },
  });

  console.log(`✅ Seeded conversations with messages.`);

  // 6. Seed Missions
  console.log('🎯 Seeding missions...');
  const missions = await Promise.all([
    prisma.mission.create({
      data: {
        title: 'ส่งข้อความแรกกับตัวละคร AI',
        description: 'แชทกับตัวละครใดก็ได้ 1 ข้อความ',
        rewardCoins: 20,
        category: 'STARTER',
      },
    }),
    prisma.mission.create({
      data: {
        title: 'เช็คอินต่อเนื่อง 3 วัน',
        description: 'เข้าสู่ระบบและกดรับรางวัลเช็คอินติดต่อกัน 3 วัน',
        rewardCoins: 50,
        category: 'DAILY',
      },
    }),
    prisma.mission.create({
      data: {
        title: 'ส่งของขวัญให้ตัวละครที่ชื่นชอบ',
        description: 'เปย์ของขวัญสะสมอย่างน้อย 1 ครั้ง',
        rewardCoins: 30,
        category: 'DAILY',
      },
    }),
    prisma.mission.create({
      data: {
        title: 'สร้างตัวละคร AI ตัวแรกของคุณ',
        description: 'ใช้ Creator Studio ออกแบบตัวละครของตัวเอง',
        rewardCoins: 100,
        category: 'CREATOR',
      },
    }),
    prisma.mission.create({
      data: {
        title: 'คุยกับตัวละครครบ 5 ตัว',
        description: 'สนทนากับตัวละครต่างสไตล์อย่างน้อย 5 ตัว',
        rewardCoins: 75,
        category: 'STARTER',
      },
    }),
  ]);

  // Seed user mission completions
  await prisma.userMission.create({
    data: {
      userId: user1.id,
      missionId: missions[0].id,
      isCompleted: true,
      completedAt: new Date(),
    },
  });

  // 7. Seed Checkin records
  console.log('📅 Seeding checkin history...');
  await prisma.checkin.create({
    data: {
      userId: user1.id,
      streakDay: 3,
      coinsEarned: 30,
      checkedInAt: new Date(Date.now() - 24 * 60 * 60 * 1000),
    },
  });

  await prisma.checkin.create({
    data: {
      userId: user2.id,
      streakDay: 7,
      coinsEarned: 100,
      checkedInAt: new Date(),
    },
  });

  // 8. Seed Gifts (for Leaderboard M2/M3)
  console.log('🎁 Seeding gift transactions...');
  await prisma.gift.createMany({
    data: [
      {
        senderId: user1.id,
        characterId: hunter.id,
        amount: 500,
        giftType: 'rose',
      },
      {
        senderId: user2.id,
        characterId: alan.id,
        amount: 1200,
        giftType: 'crown',
      },
    ],
  });

  // 9. Seed Coin Transactions
  console.log('🪙 Seeding coin transactions...');
  await prisma.coinTransaction.createMany({
    data: [
      {
        userId: user1.id,
        amount: 500,
        type: 'PURCHASE',
        description: 'ซื้อแพ็คเกจ Starter 500 Coins',
      },
      {
        userId: user1.id,
        amount: -500,
        type: 'SPENT',
        description: 'ส่งของขวัญให้ ฮันเตอร์ | 𝓗𝓾𝓷𝓽𝓮𝓻',
      },
      {
        userId: user2.id,
        amount: 1500,
        type: 'PURCHASE',
        description: 'ซื้อแพ็คเกจ Legend 1500 Coins',
      },
    ],
  });

  console.log('🎉 Khui AI database seeding completed successfully!');
}

main()
  .catch((e) => {
    console.error('❌ Error during seeding:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
