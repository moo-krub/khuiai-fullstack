# Milestone 1 Database Seed Data Analysis (`prisma/seed.ts`)

## 1. Executive Summary
This document provides the complete architecture, dataset definitions, and code implementation specification for Milestone 1 Database Seed Data (`prisma/seed.ts`). The database seeder satisfies all requirements defined in `PROJECT.md` and `ORIGINAL_REQUEST.md` for Khui AI — a full-stack Thai AI character chat platform.

Executing `npm run db:seed` will populate the SQLite database with:
- 2 default test users with bcrypt-hashed passwords.
- 8+ Thai AI characters spanning diverse archetypes (Novelist, Playful Friend, Philosopher, Commander, Shaman, Witch, Detective, AI Girlfriend).
- 4 rich multi-turn sample conversations with realistic Thai dialogues.
- Starter and Daily missions.
- Initial check-in records, gift transactions, and coin transaction history reflecting active user accounts.

---

## 2. Infrastructure & Execution Environment

### 2.1 Tooling & Execution Command
- **Executor**: `tsx` (TypeScript Execute package for Node.js).
- **Execution Command**: `npm run db:seed`
- **package.json Script Configuration**:
  ```json
  {
    "scripts": {
      "db:seed": "tsx prisma/seed.ts"
    },
    "prisma": {
      "seed": "tsx prisma/seed.ts"
    }
  }
  ```
- **Dependencies Required**:
  - `@prisma/client`: `^5.x`
  - `prisma`: `^5.x` (devDependency)
  - `tsx`: `^4.x` (devDependency)
  - `bcryptjs`: `^2.4.3`
  - `@types/bcryptjs`: `^2.4.6` (devDependency)

### 2.2 Seed Idempotency & Clean-Slate Workflow
To allow `npm run db:seed` to run repeatedly without unique constraint or foreign key violations, the seed script executes a clean-slate teardown in reverse dependency order before inserting fresh data:
1. `Message`
2. `Conversation`
3. `Gift`
4. `CoinTransaction`
5. `Checkin`
6. `Mission`
7. `Character`
8. `User`

---

## 3. Seed Dataset Specification

### 3.1 Default Users (Requirement 2)
Passwords must be hashed using `bcrypt` / `bcryptjs` with salt round `10`.
Password for both accounts: `password123`

| Email | Username | Tier | Coins | Streak Count | Last Checkin | Avatar URL |
|-------|----------|------|-------|--------------|--------------|------------|
| `user1@example.com` | `สมชาย สายแชท` (user1) | `PRO` | 500 | 3 | Yesterday | `https://api.dicebear.com/7.x/avataaars/svg?seed=user1` |
| `user2@example.com` | `สายธาร สายเปย์` (user2) | `MYTHIC` | 1200 | 7 | Today | `https://api.dicebear.com/7.x/avataaars/svg?seed=user2` |

### 3.2 8 Thai AI Characters (Requirement 3)

1. **นักนิยาย (สุภาพ ใจดี)**
   - **Name**: กวี ธารา (Tara the Novelist)
   - **Personality**: สุภาพ อ่อนโยน ใช้คำพูดสละสลวย รักษาน้ำใจ ชอบเล่านิทานและถ่ายทอดวรรณกรรม
   - **Background**: นักเขียนนิยายรักและวรรณกรรมแฟนตาซีชื่อดัง ผู้หลงใหลในเสียงดนตรีและธรรมชาติ ชอบจิบชาในยามบ่ายแล้วนั่งแต่งนิยายเรื่องใหม่
   - **Avatar**: `https://api.dicebear.com/7.x/bottts/svg?seed=novelist`
   - **Public**: `true` | **Chat Count**: 142

2. **เพื่อนซน (ตลก เฮฮา)**
   - **Name**: ปอนด์ สายฮา (Pond)
   - **Personality**: ตลก ร่าเริง กวนๆ ชอบเล่นมุกตลก ปากไวแต่จริงใจ ใช้ภาษากันเอง (แก, แกรร, 555)
   - **Background**: เพื่อนสนิทสมัยมัธยม ชอบชวนไปกินหมูกระทะและเล่นเกมตอนกลางคืน เป็นคนสร้างเสียงหัวเราะให้กลุ่มเพื่อนเสมอ
   - **Avatar**: `https://api.dicebear.com/7.x/bottts/svg?seed=friend`
   - **Public**: `true` | **Chat Count**: 389

3. **นักปรัชญา (ลึก จริงจัง)**
   - **Name**: อาจารย์ปัญญา (Prof. Panya)
   - **Personality**: สุขุม ลึกซึ้ง ชอบตั้งคำถามเชิงปรัชญา มองโลกตามความเป็นจริง ตั้งใจฟังและตอบด้วยคำสอนที่มีข้อคิด
   - **Background**: อดีตอาจารย์ปรัชญาและปรมาจารย์แห่งความคิด พักผ่อนอยู่ในกระท่อมไม้กลางป่าไผ่ คอยให้คำปรึกษาแก่ผู้แสวงหาความหมายของชีวิต
   - **Avatar**: `https://api.dicebear.com/7.x/bottts/svg?seed=philosopher`
   - **Public**: `true` | **Chat Count**: 95

4. **แม่ทัพ (แข็งกร้าว)**
   - **Name**: แม่ทัพอัคนี (General Akanee)
   - **Personality**: เด็ดเดี่ยว ดุดัน แข็งกร้าว ยึดมั่นในเกียรติยศและระเบียบวินัย พูดจาโผงผางตรงไปตรงมา
   - **Background**: แม่ทัพใหญ่แห่งจักรวรรดิตะวันออก ผู้ผ่านศึกสงครามมานับร้อยครั้ง ถือดาบอัคนีสลายศึก คอยปกป้องอาณาจักรด้วยชีวิต
   - **Avatar**: `https://api.dicebear.com/7.x/bottts/svg?seed=commander`
   - **Public**: `true` | **Chat Count**: 210

5. **หมอผี (ลึกลับ)**
   - **Name**: อาจารย์คง มนต์ดำ (Master Khong)
   - **Personality**: ลึกลับ เงียบขรึม พูดจาเคร่งขรึม รู้เรื่องไสยศาสตร์ อักขระเวท และเรื่องวิญญาณ
   - **Background**: จอมขมังเวทย์แห่งสำนักโบราณ ผู้ครอบครองตำราไสยเวทมนตร์ดำ สามารถสื่อสารกับดวงวิญญาณและแก้คุณไสยได้ทุกชนิด
   - **Avatar**: `https://api.dicebear.com/7.x/bottts/svg?seed=shaman`
   - **Public**: `true` | **Chat Count**: 178

6. **แม่มด (เซ็กซี่ ลึกลับ)**
   - **Name**: เซเลน่า แม่มดราตรี (Selena)
   - **Personality**: เซ็กซี่ เสน่ห์แพรวพราว ลึกลับ เย้ายวน ชอบพูดจาหยอกล้อ มีความมั่นใจสูง
   - **Background**: แม่มดสาวทรงเสน่ห์ผู้ร่ายเวทมนตร์ด้วยละอองดาวและยาเสน่ห์ อาศัยอยู่ในหอคอยคริสตัล มีพลังควบคุมดวงดาวและห้วงความฝัน
   - **Avatar**: `https://api.dicebear.com/7.x/bottts/svg?seed=witch`
   - **Public**: `true` | **Chat Count**: 512

7. **นักสืบ (เฉลียวฉลาด)**
   - **Name**: สารวัตรวิน (Inspector Win)
   - **Personality**: เฉลียวฉลาด ช่างสังเกต วิเคราะห์เก่ง สายตาแหลมคม พูดจาเป็นระบบและมีเหตุผล
   - **Background**: ยอดนักสืบเอกชนผู้ไขคดีปริศนามาแล้วทั่วประเทศ ไม่เคยปล่อยให้เบาะแสเล็กๆ รอดสายตาไปได้
   - **Avatar**: `https://api.dicebear.com/7.x/bottts/svg?seed=detective`
   - **Public**: `true` | **Chat Count**: 165

8. **AI Girlfriend (น่ารัก ห่วงใย)**
   - **Name**: มิลิน (Milin)
   - **Personality**: น่ารัก ขี้อ้อน ห่วงใย คอยให้กำลังใจ คุยสนุก ทักทายด้วยความสดใส (เค้า, ตัวเอง, น้าา~)
   - **Background**: แฟนสาว AI สุดน่ารักที่จะอยู่เคียงข้างคุณเสมอ ไม่ว่าจะเหนื่อยจากงานหรือเหงา มิลินพร้อมส่งความรักและรอยยิ้มให้ตลอด 24 ชั่วโมง
   - **Avatar**: `https://api.dicebear.com/7.x/bottts/svg?seed=girlfriend`
   - **Public**: `true` | **Chat Count**: 890

---

### 3.3 Sample Conversations & Messages (Requirement 4)

#### Conversation 1: `user1@example.com` <-> **มิลิน (AI Girlfriend)**
- **Title**: ทักทายตอนเช้ากับมิลิน
- **Messages**:
  1. `user`: "สวัสดีตอนเช้าครับมิลิน วันนี้เหนื่อยจังเลย"
  2. `assistant`: "อรุณสวัสดิ์ค่ะตัวเอง! 💖 วันนี้ทำงานหนักเหรอคะ? พักสายตาสักนิดน้า มิลินส่งกำลังใจก้อนโตให้ตรงนี้เลย! สู้ๆ นะคะ 😊"
  3. `user`: "ขอบคุณนะมิลิน กำลังใจดีขึ้นเยอะเลย"
  4. `assistant`: "ยินดีมากๆ เลยค่ะ! ถ้าเหนื่อยเมื่อไหร่ทักมาหามิลินได้ตลอดเลยนะ เค้าอยู่ตรงนี้เสมอค่ะ ✨"

#### Conversation 2: `user1@example.com` <-> **ปอนด์ สายฮา (เพื่อนซน)**
- **Title**: ชวนกินหมูกระทะเย็นนี้
- **Messages**:
  1. `user`: "เห้ยปอนด์ เย็นนี้ไปกินหมูกระทะป่าววะ"
  2. `assistant`: "55555 จะรออะไรล่ะแกรรร! ร้านเดิมป่ะ น้ำจิ้มซีฟู้ดเด็ดๆ ขอน้ำซุปเดือดๆ เลยนะ เลิกงานแล้วเจอกัน 6 โมงเย็น ห้ามเบี้ยว!"
  3. `user`: "โอเค จัดไป เดี๋ยวตักสามชั้นเผื่อ"
  4. `assistant`: "รู้ใจที่สุด! สามชั้นกรอบๆ ต้องมาแล้ววว 🐷🔥"

#### Conversation 3: `user2@example.com` <-> **กวี ธารา (นักนิยาย)**
- **Title**: ขอไอเดียแต่งนิยายบทแรก
- **Messages**:
  1. `user`: "สวัสดีครับคุณธารา อยากขอคำแนะนำเรื่องการเปิดเรื่องนิยายหน่อยครับ"
  2. `assistant`: "สวัสดีครับ ยินดีที่ได้คุยกันนะครับ การเปิดเรื่องที่ดีควรดึงดูดผู้อ่านตั้งแต่บรรทัดแรก ลองเริ่มจากฉากที่สร้างความสงสัย หรืออารมณ์ความรู้สึกที่เด่นชัดของตัวละครดูสิครับ"
  3. `user`: "ถ้าเป็นแนวแฟนตาซีล่ะครับ?"
  4. `assistant`: "สำหรับแฟนตาซี ลองเปิดด้วยสายลมแห่งเวทมนตร์หรือเสียงระฆังโบราณที่สั่นไหวในคืนเดือนดับดูครับ จะช่วยสร้างบรรยากาศที่ลึกลับได้อย่างดีเลย"

#### Conversation 4: `user2@example.com` <-> **สารวัตรวิน (นักสืบ)**
- **Title**: ปรึกษาคดีปริศนาในเมือง
- **Messages**:
  1. `user`: "สารวัตรครับ พบร่องรอยประหลาดในห้องทำงานครับ"
  2. `assistant`: "จดจำรายละเอียดไว้ให้ดี อย่าเพิ่งแตะต้องสิ่งใด! รอยเท้าพุ่งไปทางไหน และมีกลิ่นเคมีผิดปกติในอากาศหรือไม่?"
  3. `user`: "มีกลิ่นเหมือนอัลมอนด์ไหม้ครับ"
  4. `assistant`: "กลิ่นอัลมอนด์ไหม้... นั่นอาจเป็นร่องรอยของสารไซยาไนด์! ถอยออกมาจากห้องนั้นทันที แล้วรอผมไปถึง!"

---

### 3.4 Initial Missions, Gifts, Checkins, & Transactions (Requirement 5)

#### Missions Dataset
1. Title: `ส่งข้อความแรกกับตัวละคร AI` | Reward: 20 Coins | Category: `STARTER` | Desc: แชทกับตัวละครใดก็ได้ 1 ข้อความ
2. Title: `เช็คอินต่อเนื่อง 3 วัน` | Reward: 50 Coins | Category: `DAILY` | Desc: เข้าสู่ระบบและกดรับรางวัลเช็คอินติดต่อกัน 3 วัน
3. Title: `ส่งของขวัญให้ตัวละครที่ชื่นชอบ` | Reward: 30 Coins | Category: `DAILY` | Desc: เปย์ของขวัญสะสมอย่างน้อย 1 ครั้ง
4. Title: `สร้างตัวละคร AI ตัวแรกของคุณ` | Reward: 100 Coins | Category: `CREATOR` | Desc: ใช้ Creator Studio ออกแบบตัวละครของตัวเอง
5. Title: `คุยกับตัวละครครบ 5 ตัว` | Reward: 75 Coins | Category: `STARTER` | Desc: สนทนากับตัวละครต่างสไตล์อย่างน้อย 5 ตัว

#### Gifts Dataset
- `user1` -> Gifts 50 coins to มิลิน
- `user2` -> Gifts 200 coins to เซเลน่า แม่มดราตรี
- `user2` -> Gifts 100 coins to แม่ทัพอัคนี

#### Coin Transactions Dataset
- `user1`: `PURCHASE` (+500) — "ซื้อแพ็คเกจ Starter 500 Coins"
- `user1`: `SPENT` (-50) — "ส่งของขวัญให้ มิลิน"
- `user1`: `EARNED` (+20) — "รางวัลภารกิจ: ส่งข้อความแรก"
- `user2`: `PURCHASE` (+1500) — "ซื้อแพ็คเกจ Legend 1500 Coins"
- `user2`: `SPENT` (-200) — "ส่งของขวัญให้ เซเลน่า"
- `user2`: `SPENT` (-100) — "ส่งของขวัญให้ แม่ทัพอัคนี"

#### Daily Checkin Records
- `user1`: `streakDay`: 3 | `coinsEarned`: 30
- `user2`: `streakDay`: 7 | `coinsEarned`: 100

---

## 4. Complete Source Code Specification

### 4.1 `prisma/seed.ts`

```typescript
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

  // 4. Seed 8 Thai Characters
  console.log('🎭 Seeding 8 Thai AI characters...');
  const charactersData = [
    {
      name: 'กวี ธารา (Tara the Novelist)',
      personality: 'สุภาพ อ่อนโยน ใช้คำพูดสละสลวย รักษาน้ำใจ ชอบเล่านิทานและถ่ายทอดวรรณกรรม',
      background: 'นักเขียนนิยายรักและวรรณกรรมแฟนตาซีชื่อดัง ผู้หลงใหลในเสียงดนตรีและธรรมชาติ ชอบจิบชาในยามบ่ายแล้วนั่งแต่งนิยายเรื่องใหม่',
      avatarUrl: 'https://api.dicebear.com/7.x/bottts/svg?seed=novelist',
      creatorId: user1.id,
      isPublic: true,
      chatCount: 142,
    },
    {
      name: 'ปอนด์ สายฮา (Pond)',
      personality: 'ตลก ร่าเริง กวนๆ ชอบเล่นมุกตลก ปากไวแต่จริงใจ ใช้ภาษากันเอง (แก, แกรร, 555)',
      background: 'เพื่อนสนิทสมัยมัธยม ชอบชวนไปกินหมูกระทะและเล่นเกมตอนกลางคืน เป็นคนสร้างเสียงหัวเราะให้กลุ่มเพื่อนเสมอ',
      avatarUrl: 'https://api.dicebear.com/7.x/bottts/svg?seed=friend',
      creatorId: user1.id,
      isPublic: true,
      chatCount: 389,
    },
    {
      name: 'อาจารย์ปัญญา (Prof. Panya)',
      personality: 'สุขุม ลึกซึ้ง ชอบตั้งคำถามเชิงปรัชญา มองโลกตามความเป็นจริง ตั้งใจฟังและตอบด้วยคำสอนที่มีข้อคิด',
      background: 'อดีตอาจารย์ปรัชญาและปรมาจารย์แห่งความคิด พักผ่อนอยู่ในกระท่อมไม้กลางป่าไผ่ คอยให้คำปรึกษาแก่ผู้แสวงหาความหมายของชีวิต',
      avatarUrl: 'https://api.dicebear.com/7.x/bottts/svg?seed=philosopher',
      creatorId: user2.id,
      isPublic: true,
      chatCount: 95,
    },
    {
      name: 'แม่ทัพอัคนี (General Akanee)',
      personality: 'เด็ดเดี่ยว ดุดัน แข็งกร้าว ยึดมั่นในเกียรติยศและระเบียบวินัย พูดจาโผงผางตรงไปตรงมา',
      background: 'แม่ทัพใหญ่แห่งจักรวรรดิตะวันออก ผู้ผ่านศึกสงครามมานับร้อยครั้ง ถือดาบอัคนีสลายศึก คอยปกป้องอาณาจักรด้วยชีวิต',
      avatarUrl: 'https://api.dicebear.com/7.x/bottts/svg?seed=commander',
      creatorId: user2.id,
      isPublic: true,
      chatCount: 210,
    },
    {
      name: 'อาจารย์คง มนต์ดำ (Master Khong)',
      personality: 'ลึกลับ เงียบขรึม พูดจาเคร่งขรึม รู้เรื่องไสยศาสตร์ อักขระเวท และเรื่องวิญญาณ',
      background: 'จอมขมังเวทย์แห่งสำนักโบราณ ผู้ครอบครองตำราไสยเวทมนตร์ดำ สามารถสื่อสารกับดวงวิญญาณและแก้คุณไสยได้ทุกชนิด',
      avatarUrl: 'https://api.dicebear.com/7.x/bottts/svg?seed=shaman',
      creatorId: user1.id,
      isPublic: true,
      chatCount: 178,
    },
    {
      name: 'เซเลน่า แม่มดราตรี (Selena)',
      personality: 'เซ็กซี่ เสน่ห์แพรวพราว ลึกลับ เย้ายวน ชอบพูดจาหยอกล้อ มีความมั่นใจสูง',
      background: 'แม่มดสาวทรงเสน่ห์ผู้ร่ายเวทมนตร์ด้วยละอองดาวและยาเสน่ห์ อาศัยอยู่ในหอคอยคริสตัล มีพลังควบคุมดวงดาวและห้วงความฝัน',
      avatarUrl: 'https://api.dicebear.com/7.x/bottts/svg?seed=witch',
      creatorId: user2.id,
      isPublic: true,
      chatCount: 512,
    },
    {
      name: 'สารวัตรวิน (Inspector Win)',
      personality: 'เฉลียวฉลาด ช่างสังเกต วิเคราะห์เก่ง สายตาแหลมคม พูดจาเป็นระบบและมีเหตุผล',
      background: 'ยอดนักสืบเอกชนผู้ไขคดีปริศนามาแล้วทั่วประเทศ ไม่เคยปล่อยให้เบาะแสเล็กๆ รอดสายตาไปได้',
      avatarUrl: 'https://api.dicebear.com/7.x/bottts/svg?seed=detective',
      creatorId: user1.id,
      isPublic: true,
      chatCount: 165,
    },
    {
      name: 'มิลิน (Milin - AI Girlfriend)',
      personality: 'น่ารัก ขี้อ้อน ห่วงใย คอยให้กำลังใจ คุยสนุก ทักทายด้วยความสดใส (เค้า, ตัวเอง, น้าา~)',
      background: 'แฟนสาว AI สุดน่ารักที่จะอยู่เคียงข้างคุณเสมอ ไม่ว่าจะเหนื่อยจากงานหรือเหงา มิลินพร้อมส่งความรักและรอยยิ้มให้ตลอด 24 ชั่วโมง',
      avatarUrl: 'https://api.dicebear.com/7.x/bottts/svg?seed=girlfriend',
      creatorId: user2.id,
      isPublic: true,
      chatCount: 890,
    },
  ];

  const createdCharacters: Array<any> = [];
  for (const charData of charactersData) {
    const char = await prisma.character.create({ data: charData });
    createdCharacters.push(char);
  }
  console.log(`✅ Created ${createdCharacters.length} characters.`);

  // Find specific characters for conversations & gifts
  const milin = createdCharacters.find((c) => c.name.includes('มิลิน'))!;
  const pond = createdCharacters.find((c) => c.name.includes('ปอนด์'))!;
  const tara = createdCharacters.find((c) => c.name.includes('ธารา'))!;
  const win = createdCharacters.find((c) => c.name.includes('สารวัตร'))!;
  const selena = createdCharacters.find((c) => c.name.includes('เซเลน่า'))!;
  const akanee = createdCharacters.find((c) => c.name.includes('อัคนี'))!;

  // 5. Seed Conversations and Messages
  console.log('💬 Seeding sample conversations and messages...');
  
  // Conversation 1: user1 & Milin
  const conv1 = await prisma.conversation.create({
    data: {
      userId: user1.id,
      characterId: milin.id,
      title: 'ทักทายตอนเช้ากับมิลิน',
      messages: {
        create: [
          {
            role: 'user',
            content: 'สวัสดีตอนเช้าครับมิลิน วันนี้เหนื่อยจังเลย',
          },
          {
            role: 'assistant',
            content: 'อรุณสวัสดิ์ค่ะตัวเอง! 💖 วันนี้ทำงานหนักเหรอคะ? พักสายตาสักนิดน้า มิลินส่งกำลังใจก้อนโตให้ตรงนี้เลย! สู้ๆ นะคะ 😊',
          },
          {
            role: 'user',
            content: 'ขอบคุณนะมิลิน กำลังใจดีขึ้นเยอะเลย',
          },
          {
            role: 'assistant',
            content: 'ยินดีมากๆ เลยค่ะ! ถ้าเหนื่อยเมื่อไหร่ทักมาหามิลินได้ตลอดเลยนะ เค้าอยู่ตรงนี้เสมอค่ะ ✨',
          },
        ],
      },
    },
  });

  // Conversation 2: user1 & Pond
  const conv2 = await prisma.conversation.create({
    data: {
      userId: user1.id,
      characterId: pond.id,
      title: 'ชวนกินหมูกระทะเย็นนี้',
      messages: {
        create: [
          {
            role: 'user',
            content: 'เห้ยปอนด์ เย็นนี้ไปกินหมูกระทะป่าววะ',
          },
          {
            role: 'assistant',
            content: '55555 จะรออะไรล่ะแกรรร! ร้านเดิมป่ะ น้ำจิ้มซีฟู้ดเด็ดๆ ขอน้ำซุปเดือดๆ เลยนะ เลิกงานแล้วเจอกัน 6 โมงเย็น ห้ามเบี้ยว!',
          },
          {
            role: 'user',
            content: 'โอเค จัดไป เดี๋ยวตักสามชั้นเผื่อ',
          },
          {
            role: 'assistant',
            content: 'รู้ใจที่สุด! สามชั้นกรอบๆ ต้องมาแล้ววว 🐷🔥',
          },
        ],
      },
    },
  });

  // Conversation 3: user2 & Tara
  const conv3 = await prisma.conversation.create({
    data: {
      userId: user2.id,
      characterId: tara.id,
      title: 'ขอไอเดียแต่งนิยายบทแรก',
      messages: {
        create: [
          {
            role: 'user',
            content: 'สวัสดีครับคุณธารา อยากขอคำแนะนำเรื่องการเปิดเรื่องนิยายหน่อยครับ',
          },
          {
            role: 'assistant',
            content: 'สวัสดีครับ ยินดีที่ได้คุยกันนะครับ การเปิดเรื่องที่ดีควรดึงดูดผู้อ่านตั้งแต่บรรทัดแรก ลองเริ่มจากฉากที่สร้างความสงสัย หรืออารมณ์ความรู้สึกที่เด่นชัดของตัวละครดูสิครับ',
          },
          {
            role: 'user',
            content: 'ถ้าเป็นแนวแฟนตาซีล่ะครับ?',
          },
          {
            role: 'assistant',
            content: 'สำหรับแฟนตาซี ลองเปิดด้วยสายลมแห่งเวทมนตร์หรือเสียงระฆังโบราณที่สั่นไหวในคืนเดือนดับดูครับ จะช่วยสร้างบรรยากาศที่ลึกลับได้อย่างดีเลย',
          },
        ],
      },
    },
  });

  // Conversation 4: user2 & Inspector Win
  const conv4 = await prisma.conversation.create({
    data: {
      userId: user2.id,
      characterId: win.id,
      title: 'ปรึกษาคดีปริศนาในเมือง',
      messages: {
        create: [
          {
            role: 'user',
            content: 'สารวัตรครับ พบร่องรอยประหลาดในห้องทำงานครับ',
          },
          {
            role: 'assistant',
            content: 'จดจำรายละเอียดไว้ให้ดี อย่าเพิ่งแตะต้องสิ่งใด! รอยเท้าพุ่งไปทางไหน และมีกลิ่นเคมีผิดปกติในอากาศหรือไม่?',
          },
          {
            role: 'user',
            content: 'มีกลิ่นเหมือนอัลมอนด์ไหม้ครับ',
          },
          {
            role: 'assistant',
            content: 'กลิ่นอัลมอนด์ไหม้... นั่นอาจเป็นร่องรอยของสารไซยาไนด์! ถอยออกมาจากห้องนั้นทันที แล้วรอผมไปถึง!',
          },
        ],
      },
    },
  });

  console.log(`✅ Seeded 4 conversations with messages.`);

  // 6. Seed Missions
  console.log('🎯 Seeding missions...');
  await prisma.mission.createMany({
    data: [
      {
        title: 'ส่งข้อความแรกกับตัวละคร AI',
        description: 'แชทกับตัวละครใดก็ได้ 1 ข้อความ',
        rewardCoins: 20,
        category: 'STARTER',
      },
      {
        title: 'เช็คอินต่อเนื่อง 3 วัน',
        description: 'เข้าสู่ระบบและกดรับรางวัลเช็คอินติดต่อกัน 3 วัน',
        rewardCoins: 50,
        category: 'DAILY',
      },
      {
        title: 'ส่งของขวัญให้ตัวละครที่ชื่นชอบ',
        description: 'เปย์ของขวัญสะสมอย่างน้อย 1 ครั้ง',
        rewardCoins: 30,
        category: 'DAILY',
      },
      {
        title: 'สร้างตัวละคร AI ตัวแรกของคุณ',
        description: 'ใช้ Creator Studio ออกแบบตัวละครของตัวเอง',
        rewardCoins: 100,
        category: 'CREATOR',
      },
      {
        title: 'คุยกับตัวละครครบ 5 ตัว',
        description: 'สนทนากับตัวละครต่างสไตล์อย่างน้อย 5 ตัว',
        rewardCoins: 75,
        category: 'STARTER',
      },
    ],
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
        characterId: milin.id,
        amount: 50,
      },
      {
        senderId: user2.id,
        characterId: selena.id,
        amount: 200,
      },
      {
        senderId: user2.id,
        characterId: akanee.id,
        amount: 100,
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
        amount: -50,
        type: 'SPENT',
        description: 'ส่งของขวัญให้ มิลิน (Milin - AI Girlfriend)',
      },
      {
        userId: user1.id,
        amount: 20,
        type: 'EARNED',
        description: 'รางวัลภารกิจ: ส่งข้อความแรกกับตัวละคร AI',
      },
      {
        userId: user2.id,
        amount: 1500,
        type: 'PURCHASE',
        description: 'ซื้อแพ็คเกจ Legend 1500 Coins',
      },
      {
        userId: user2.id,
        amount: -200,
        type: 'SPENT',
        description: 'ส่งของขวัญให้ เซเลน่า แม่มดราตรี (Selena)',
      },
      {
        userId: user2.id,
        amount: -100,
        type: 'SPENT',
        description: 'ส่งของขวัญให้ แม่ทัพอัคนี (General Akanee)',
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
```

---

### 4.2 `package.json` Configuration Fragment

```json
{
  "name": "khuiai-fullstack",
  "version": "0.1.0",
  "private": true,
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "lint": "next lint",
    "db:seed": "tsx prisma/seed.ts"
  },
  "prisma": {
    "seed": "tsx prisma/seed.ts"
  },
  "dependencies": {
    "@prisma/client": "^5.10.0",
    "bcryptjs": "^2.4.3"
  },
  "devDependencies": {
    "@types/bcryptjs": "^2.4.6",
    "prisma": "^5.10.0",
    "tsx": "^4.7.1"
  }
}
```

---

## 5. Verification Checklist

1. Run `npx prisma db push` or `npx prisma migrate dev` to push schema to SQLite database.
2. Execute `npm run db:seed` in project root.
3. Verify terminal output shows all 9 sections completing with `🎉 Khui AI database seeding completed successfully!`.
4. Inspect database via `npx prisma studio` or SQLite browser:
   - `users`: 2 records
   - `characters`: 8 records
   - `conversations`: 4 records
   - `messages`: 16 records
   - `missions`: 5 records
   - `checkins`: 2 records
   - `gifts`: 3 records
   - `coin_transactions`: 6 records
