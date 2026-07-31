# Khui AI — แพลตฟอร์มแชทบทบาทสมมติภาษาไทย

แพลตฟอร์มคุยกับตัวละคร AI ภาษาไทย พร้อมระบบครีเอเตอร์ เศรษฐกิจในเกม (เหรียญ / เช็คอิน /
ภารกิจ / ของขวัญ) คอมเมนต์ การรายงานเนื้อหา และจัดอันดับ

**Next.js 14 (App Router) · TypeScript · Prisma + SQLite · OpenAI-compatible AI**

| | |
|---|---|
| ตัวละครสาธารณะในฐานข้อมูล | **1,476** |
| API route | **37** |
| ตาราง Prisma | **26** |
| ภาษาที่รองรับ (i18n) | **10** |
| E2E + unit test | **160 ผ่านทั้งหมด** |

---

## หน้าตาแอป

### หน้าแรก (ยังไม่ล็อกอิน)
Landing page แยกจาก shell ของแอป มี `/{locale}` ครบ 10 ภาษา พร้อม hreflang และ sitemap

![หน้าแรกภาษาไทย](docs/screens/01-landing-th.png)

### หน้าหลัก — ค้นหาตัวละคร
แบนเนอร์ที่หมุนเอง แท็บ ตัวละคร / จักรวาล / ครีเอเตอร์ / จัดอันดับ และ rail ตัวละครแบบเลื่อนข้าง
Sidebar ซ้ายเก็บรายการแชทล่าสุด ยอดเหรียญ และปุ่มสร้างตัวละคร

![หน้าหลัก](docs/screens/04-discover.png)

### กล่องรายละเอียดตัวละคร
กดการ์ดแล้วเปิดกล่องนี้ **ไม่กระโดดเข้าแชททันที** เพราะที่นี่คือที่อยู่ของแกลเลอรี สถิติ แท็ก
รูปตามอารมณ์ ตัวละครร่วม ภารกิจ ไลก์ บันทึก รายงาน และลิงก์ไปโปรไฟล์ครีเอเตอร์

![กล่องรายละเอียดตัวละคร](docs/screens/05-detail-about.png)

### คอมเมนต์
ลึกได้ชั้นเดียวโดยเจตนา — ตอบ reply จะถูกผูกกลับไปที่ root ให้เอง ไลก์ใช้ unique index
ใน transaction ลบได้ทั้งเจ้าของคอมเมนต์และเจ้าของตัวละคร

![แท็บคอมเมนต์](docs/screens/07-detail-comments.png)

### การรายงานเนื้อหา
15 หมวด ดึงมาจาก dictionary ของเว็บจริงไม่ได้คิดขึ้นเอง หมวดรูปภาพและลิขสิทธิ์จะถามข้อมูลเพิ่ม
**ช่องรายละเอียดไม่บังคับ** ยกเว้นหมวด `other` เพราะการบังคับให้เขียนอธิบายคือแรงเสียดทาน
ที่ทำให้คนไม่รายงานเนื้อหาที่แพลตฟอร์มต้องรู้ที่สุด

![กล่องรายงาน](docs/screens/09-report-dialog.png)

### แชท — พิมพ์และสตรีม
![กำลังพิมพ์](docs/screens/11-chat-typing.png)

คำตอบสตรีมมาแบบ SSE และมาร์กอัป roleplay ถูกเรนเดอร์จริง: `*บรรยาย*` เป็นตัวเอนสีจาง
`"คำพูด"` เป็นตัวสว่าง และ `[💭 ...]` พับเก็บไว้ให้กดดู (ความในใจคือสิ่งที่เนื้อเรื่องตั้งใจปิดไว้)

![คำตอบที่สตรีมมา](docs/screens/12-chat-reply.png)

### Panel ขวา — ความสัมพันธ์ / โมเดล / บันทึก
ค่าความโรแมนติกและความสนิทสนม (แถบเต็มตาม tier ปัจจุบัน ไม่ใช่คิดจาก 100 — จึงโชว์เลขดิบข้างๆ)
จำนวนวันที่คุยกัน จำนวนข้อความ สวิตช์โหมดความสัมพันธ์ **ตัวเลือกโมเดลต่อแชท** และบันทึกส่วนตัว

![ตัวเลือกโมเดล](docs/screens/14-panel-models.png)

### สร้างตัวละคร
ฟอร์มเก็บทุกอย่างที่ส่งเข้า system prompt จริง — บุคลิก เรื่องราว คำทักทาย **สถานการณ์**
**แนวทางการสวมบทบาท** และสวิตช์ **18+** ที่ปลดส่วนขยายเนื้อหาผู้ใหญ่ใน prompt

![สวิตช์ 18+](docs/screens/18-creator-adult.png)

### การตั้งค่าการอ่าน
โหมดอ่าน (ตัวใหญ่ขึ้น คอลัมน์แคบลง) คำที่ไม่ต้องการ (ข้อความที่มีคำเหล่านี้จะถูกซ่อนให้กดดูเอง
**ไม่ลบทิ้ง** เพราะนี่คือฟิลเตอร์ของผู้อ่านเอง ไม่ใช่ moderation) และปุ่มลัดในกล่องพิมพ์

![การตั้งค่าการอ่าน](docs/screens/23-preferences.png)

### จอมือถือ
![จอมือถือ](docs/screens/24-mobile-discover.png)

> รูปทั้ง 24 รูปและวิดีโอเดินทั้งแอปสร้างเองได้ด้วย `node scripts/demo-capture.mjs`
> (ดู [แคปหน้าจอ / วิดีโอ](#แคปหน้าจอ--วิดีโอ))

---

## เริ่มใช้งาน

```bash
npm install
cp .env.example .env          # แล้วแก้ค่าตามด้านล่าง
npx prisma migrate deploy
npm run db:seed               # ตามด้วย db:seed:site / :characters / :universes / :creators
npm run dev                   # http://localhost:3000
```

บัญชีทดสอบจาก seed: `user1@example.com` / `password123`

### Env ที่ต้องมี

| ตัวแปร | ใช้ทำอะไร |
|---|---|
| `DATABASE_URL` | `file:./dev.db` |
| `JWT_SECRET` | **ต้องตั้งค่าจริงก่อน deploy** — production จะไม่สตาร์ตถ้ายังเป็นค่า dev |
| `OPENAI_API_KEY` | key ของ provider ที่เป็น OpenAI-compatible |
| `OPENAI_BASE_URL` | เช่น `https://gen.ai.kku.ac.th/okmd/api/v1` |
| `AI_MODEL` | โมเดลหลัก เช่น `gpt-5.4-mini` |
| `AI_FALLBACK_MODELS` | comma-separated ไล่ลองต่อเมื่อโมเดลหลักล้ม |

ถ้าไม่มี `OPENAI_API_KEY` แอปยังใช้งานได้ — จะตกไปใช้ mock streamer ที่**ยังอยู่ในบท**

---

## คำสั่งที่ใช้บ่อย

```bash
npm run dev            # dev server :3000
npm run build          # production build
npm test               # E2E + unit (ต้องมี dev server รันอยู่ก่อน)
npm run db:studio      # Prisma Studio
```

### สคริปต์ตรวจสอบที่ E2E ทำแทนไม่ได้

```bash
node scripts/verify-ai-context.mjs    # ตรวจ prompt ที่ส่งเข้าโมเดลจริง ผ่าน stub AI
node scripts/verify-rate-limit.mjs    # ตรวจ rate limit แบบแม่นยำ ผ่าน stub AI
TEST_BASE_URL=http://localhost:3000 node scripts/stress-economy.mjs   # race ของระบบเหรียญ
OKMD_KEY=... node scripts/bench-ai-models.mjs                          # เทียบโมเดล/โควตา
node scripts/backup-db.mjs [label]    # สำรอง DB (ห้าม cp ไฟล์ตรงๆ — ดูด้านล่าง)
```

สองตัวแรกตั้ง stub OpenAI-compatible ขึ้นมาแล้วชี้แอปไปที่ stub — **จำเป็น** เพราะ E2E เป็น
opaque-box จึงมองไม่เห็น prompt ที่ส่ง upstream ซึ่งเป็นเหตุที่บั๊ก context หลุดมานาน

> Windows/PowerShell ตั้ง env แบบ `$env:TEST_BASE_URL="http://localhost:3000"; npm test`

---

## โครงสร้างจริง

```
prisma/schema.prisma      26 models
prisma/migrations/        0_init เป็น baseline + 5 migration
src/lib/
  db.ts                   Prisma singleton + PRAGMA (WAL / busy_timeout / synchronous)
  auth.ts                 JWT เขียนเอง (HMAC-SHA256 ผ่าน node:crypto) + tokenVersion
  auth-context.tsx        React Context ฝั่ง client
  chat-stream.ts          prompt / fallback chain / SSE wire format
  rp-markup.ts            parser มาร์กอัป roleplay
  next-path.ts            ปลายทางหลังล็อกอิน + กัน open redirect
  preferences.ts          ค่าที่ผู้อ่านตั้งเอง
  reports.ts              taxonomy การรายงาน
  ai-models.ts            allowlist โมเดลที่เลือกได้
  rate-limit.ts           in-memory fixed window
  i18n.ts, sitemap.ts, logger.ts, speech.ts, user-identity.ts
src/app/api/              37 route
src/app/(app)/            แอปที่ต้องล็อกอิน — chat, discover, creator, profile, shop, ...
src/app/[locale]/         หน้าสาธารณะ 10 ภาษา — landing, about, explore, auth, terms
src/components/           การ์ด/rail/sidebar/topbar, กล่องรายละเอียด, คอมเมนต์, รายงาน, chat/*
tests/                    runner.ts + unit + tier1..tier4 + helpers/
scripts/                  verify / stress / bench / backup / demo-capture / pull-i18n
```

---

## AI

ชี้ไปที่ provider แบบ OpenAI-compatible ปัจจุบันคือ **OKMD AI Playground**

**โควตาเป็นรายวัน แยกตาม provider และแชร์กับการใช้งานบนเว็บ Playground ด้วย** ไม่ใช่ต่อ API key
จึงต้องมี fallback ข้าม provider ไม่ใช่ข้ามแค่โมเดล

| โมเดล | latency | tokens/ข้อความ | ข้อความ/วัน | หมายเหตุ |
|---|---|---|---|---|
| `gpt-5.4-mini` | 3.1s | 322 | ~1,080 | ที่ใช้อยู่ — สมดุลดีสุด |
| `deepseek-v4-flash` | 10.8s | 391 | ~2,550 | ความจุสูงสุด ใช้เป็นตัวสำรอง |
| `gemini-3.1-flash-lite` | 2.7s | 354 | ~565 | เร็วสุด คุณภาพไทยดีสุด แต่โควตาน้อย |

รวมทั้งเชน **~4,200 ข้อความ/วัน** โดยผู้ใช้ไม่รู้สึกว่าคุณภาพตก

**สิ่งที่ต้องคงไว้ในการอ่าน stream** (ทั้งฝั่งเซิร์ฟเวอร์และฝั่ง client):
`decoder.decode(value, { stream: true })` + buffer บรรทัดท้ายที่ยังไม่จบ — ถ้าไม่ทำ
**ตัวอักษรไทยจะเพี้ยน** เพราะ multi-byte ถูกตัดคาบเกี่ยว chunk

`openUpstream()` แยกจากการอ่าน stream โดยตั้งใจ — โควตาหมดจะตอบเป็น JSON **ก่อน** ส่ง token แรก
จึงสลับโมเดลได้อย่างปลอดภัย ถ้าสตรีมขาดกลางทาง**หลัง**ส่งข้อความไปแล้วจะไม่ retry
(จะกลายเป็นตัวละครพูดขัดกันเอง)

### System prompt

`buildSystemPrompt()` ส่ง **name / personality / background / scenario / roleTemplate** เข้าโมเดล
ครบ ส่วนที่ว่างจะถูก drop ไม่ใช่ interpolate (ไม่งั้นคำว่า `null` หลุดเข้า prompt)

`ROLEPLAY_DIRECTION` คือตัวที่ทำให้ "อิน": คงบทตลอด ห้ามหลุดบอกว่าเป็น AI ห้ามเทศนา/สรุป
ห้ามพูดแทนผู้ใช้ เขียนแบบ `*บรรยาย*` + `"คำพูด"` ตอบสั้น 2-5 ประโยค มีอารมณ์ของตัวเอง

`ADULT_DIRECTION` เพิ่มให้เฉพาะตัวละคร `isAdult` และระบุข้อห้ามไว้ตรงๆ (ผู้เยาว์ / บุคคลจริง /
ไม่ยินยอม) — **ตัวกรองส่วนใหญ่อยู่ฝั่ง provider prompt ปลดไม่ได้**

---

## ฟีเจอร์

**ผู้อ่าน** — สมัคร/เข้าสู่ระบบ (JWT + revoke ได้), ค้นหาตัวละคร, กล่องรายละเอียด, แชทหลายห้อง
ต่อตัวละคร, แก้ข้อความของตัวเอง, ขอคำตอบใหม่, ไลก์ข้อความ, อ่านออกเสียง, คัดลอก, ไลก์/บันทึก
ตัวละคร, คอมเมนต์ + ตอบ + ไลก์, รายงาน 15 หมวด, ภารกิจต่อตัวละคร, เลือกโมเดลต่อแชท,
บันทึกส่วนตัว, จัดเก็บแชท, โหมดอ่าน, คำที่ไม่ต้องการ, ปุ่มลัด

**ครีเอเตอร์** — สร้าง/แก้ตัวละคร (รวม scenario / roleTemplate / 18+), อัปโหลดรูป,
live preview, โปรไฟล์สาธารณะที่ `/profile/{handle}`, ลบคอมเมนต์บนตัวละครของตัวเอง

**เศรษฐกิจ** — เหรียญ, เช็คอินรายวัน + streak, ภารกิจ, ส่งของขวัญ, ร้านคอยน์, จัดอันดับของขวัญ

**อื่นๆ** — ดูดวง 12 ราศี, จักรวาล (30 รายการ), i18n 10 ภาษา + sitemap + hreflang, ธีมสว่าง/มืด

---

## การทดสอบ

`npm test` ยิงของจริงใส่ dev server และ **เขียน DB จริง ไม่ใช่ mock** — ไม่มี test framework
ภายนอก runner เขียนเองใน `tests/runner.ts`

| ชั้น | ครอบอะไร |
|---|---|
| unit | parser มาร์กอัป, system prompt, fallback ที่ต้องอยู่ในบท |
| tier 1 | ครอบฟีเจอร์รายตัว |
| tier 2 | ขอบเขต/เคสมุม + **regression ของบั๊กที่เคยเจอจริง** |
| tier 3 | ข้าม feature |
| tier 4 | เส้นทางผู้ใช้จริงตั้งแต่ต้นจนจบ |

**160/160 ผ่าน** และรัน 2 รอบติดเพื่อยืนยันว่า idempotent

รายละเอียดการออกแบบ 4 ชั้นอยู่ใน [`TEST_INFRA.md`](TEST_INFRA.md) และ [`TEST_READY.md`](TEST_READY.md)

### CI

`.github/workflows/ci.yml` — Node 24 → migrate → seed → typecheck → build → start server →
E2E → verifier ทั้งสองตัว → economy stress

> **ห้าม export `NODE_ENV=development` แล้วรัน `npm run build`** — build จะพังตอน prerender
> ด้วย error ที่ชี้ผิดทาง เพราะ Next ใช้ prod runtime คู่กับ React dev build
> ดู [`docs/ci-build-failure.md`](docs/ci-build-failure.md)

---

## แคปหน้าจอ / วิดีโอ

```bash
TEST_BASE_URL=http://localhost:3001 node scripts/demo-capture.mjs
```

เดินทั้งแอปตั้งแต่สมัครสมาชิก → กล่องรายละเอียด → คอมเมนต์ → รายงาน → แชท (พิมพ์จริง สตรีมจริง)
→ สร้างตัวละคร → ร้าน/จัดอันดับ/ดูดวง/โปรไฟล์ → จอมือถือ

ได้ PNG 24 รูป + วิดีโอ `.webm` ใน `screens/` (gitignore ไว้ — ชุดที่ README ใช้อยู่ใน
`docs/screens/`) ต้องมี dev server รันอยู่ก่อน และเขียน DB จริงเหมือน E2E จึงสร้างบัญชี
ของตัวเองทุกครั้ง

---

## ข้อควรระวัง

- **`prisma/dev.db` เป็นไฟล์จริงที่มีข้อมูล** — อย่า reset / migrate ทับ / reseed โดยไม่ถาม
- **สำรอง DB ด้วย `node scripts/backup-db.mjs` เท่านั้น ห้าม `cp prisma/dev.db`** — เปิด WAL แล้ว
  transaction ที่ commit แล้วอาจยังอยู่ใน `dev.db-wal` การ copy ไฟล์เดียวจะได้ snapshot
  ที่ขาดข้อมูลล่าสุดแบบเงียบๆ
- **เปลี่ยน schema ต้องสร้าง migration** ไม่ใช่ `db push` เช็คด้วย `npx prisma migrate status`
- **หยุด dev server ทุกตัวก่อน `npm ci` บน Windows** ไม่งั้น dependency tree จะพัง
  (`next-swc.win32-x64-msvc.node` ถูกล็อกอยู่)
- `public/uploads`, `public/universes`, `public/creators` ถูก gitignore (โหลดด้วย `npm run images:*`)

---

## ที่ยังไม่เสร็จ

| เรื่อง | สถานะ |
|---|---|
| ข้อความข้อกำหนด/นโยบาย | เป็น placeholder **โดยเจตนา** — ต้องนำฉบับจริงมาใส่ ห้ามแต่งข้อความกฎหมายขึ้นเอง |
| threshold ของแต่ละ tier ความสัมพันธ์ | ยังไม่รู้ค่าจริง ต้องถามฝั่ง product (ตัวเลขในโค้ดเป็น placeholder และโชว์เลขดิบกำกับไว้) |
| Rate limiting | เก็บ state ใน memory ของ process — ถ้า scale หลาย instance ต้องเปลี่ยนเป็น shared store ก่อน |
| ฐานข้อมูล production | ยังเป็น SQLite ควรย้ายไป Postgres |
| shorts / posts / playlists / วิดีโอ | ยังไม่ได้ทำ ต้องตัดสินใจเรื่องที่เก็บและ transcode ก่อน |
| `User.characterCount` / `messageCount` / `chatCount` | **คอลัมน์ที่ตายแล้ว** ไม่มีใคร increment อ่านได้ 0 ทุกแถว ห้ามเอาไปแสดง |

---

## เอกสารเพิ่มเติม

- [`CLAUDE.md`](CLAUDE.md) — ผังจริง แพทเทิร์นที่ต้องทำตาม และกับดักที่เคยเจอมาแล้วทั้งหมด
  **อ่านก่อนแก้โค้ด**
- [`PROJECT.md`](PROJECT.md) — แผนเดิม บางส่วนยังไม่ตรงกับโค้ดจริง
- [`docs/ci-build-failure.md`](docs/ci-build-failure.md) — บันทึกการหาสาเหตุ CI แดง
