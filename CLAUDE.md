# Khui AI — Thai AI Character Chat Platform

Next.js 14 (App Router) + TypeScript + Prisma/SQLite. แพลตฟอร์มแชทกับ AI character ภาษาไทย
มีระบบ economy (coins / check-in / missions / gifts) และ leaderboard

> `PROJECT.md` = แผนเดิม (planning doc) — บางส่วน **ยังไม่ตรงกับโค้ดจริง** ดู "ผังจริง" ด้านล่างก่อนเสมอ

## คำสั่งที่ใช้บ่อย

```bash
npm run dev            # dev server :3000
npm run build          # production build
npm test               # E2E suite (tsx tests/runner.ts) — ต้องมี dev server รันอยู่ก่อน
npm run db:studio      # Prisma Studio
npm run db:seed        # seed หลัก (ตามด้วย db:seed:site / :characters / :universes / :creators)
```

**สคริปต์ verify ที่ suite ทำแทนไม่ได้** (รันเองเมื่อแตะส่วนที่เกี่ยวข้อง):
```bash
node scripts/verify-ai-context.mjs    # ตรวจ prompt ที่ส่งเข้าโมเดลจริง ผ่าน stub AI (ไม่กินโควตา)
node scripts/verify-rate-limit.mjs    # ตรวจ rate limit แบบแม่นยำ ผ่าน stub AI
TEST_BASE_URL=http://localhost:3000 node scripts/stress-economy.mjs   # race ของระบบเหรียญ
OKMD_KEY=... node scripts/bench-ai-models.mjs                          # เทียบโมเดล/โควตา
```
สองตัวแรกตั้ง stub OpenAI-compatible ขึ้นมาแล้วชี้แอปไปที่ stub — จำเป็นเพราะ E2E เป็น
opaque-box จึงมองไม่เห็น prompt ที่ส่ง upstream ซึ่งเป็นเหตุที่บั๊ก context หลุดมานาน

- Windows/PowerShell: ตั้ง env แบบ `$env:TEST_BASE_URL="http://localhost:3000"; npm test`
- ไม่มี test framework ภายนอก — runner เขียนเองใน `tests/runner.ts`

## ผังจริง (source of truth)

```
prisma/schema.prisma      16 models: User Character Conversation Message Checkin Gift
                          CoinTransaction Mission UserMission Banner Tag Badge
                          HomeSection CoinPackage Horoscope Universe
prisma/seed*.ts           seed, seed-site, seed-characters, seed-universes, seed-creators
src/lib/
  db.ts                   Prisma singleton — import แบบ `import { db } from '@/lib/db'`
  auth.ts                 JWT เขียนเอง (HMAC-SHA256 ผ่าน node:crypto) ไม่ได้ใช้ lib ภายนอก
  auth-context.tsx        React Context ฝั่ง client
  fonts.ts, use-site-content.ts
src/app/api/              auth characters conversations checkin coins creators horoscope
                          leaderboard missions rankings site universes upload users
src/app/                  page.tsx (landing) chat creator discover horoscope leaderboard
                          login profile register shop  ← flat ไม่มี [locale] segment
src/components/           character-card, character-rail, sidebar, topbar, mobile-nav,
                          theme-toggle, *-tab.tsx, creator/
tests/                    runner.ts + tier1..tier4 + helpers/
.agents/                  บันทึกงานของ agent รอบก่อน — อ่านได้ ไม่ใช่โค้ดที่รัน
```

**ต่างจาก `PROJECT.md` ตรงนี้ (อย่าไปหาไฟล์ที่ไม่มี):**
- ไม่มี `src/lib/ai.ts` — ตรรกะ AI/SSE อยู่ใน `src/app/api/conversations/[id]/messages/route.ts`
- ไม่มี `src/lib/i18n/` และไม่มี `[locale]/` — i18n ยังไม่ได้ทำจริง
- มี feature เพิ่มที่ไม่อยู่ในแผน: `universes`, `creators`, `rankings`, `site`, `upload`

## แพทเทิร์นที่ต้องทำตาม

**API route** (`src/app/api/**/route.ts`) — ทุก handler ทำแบบนี้:
```ts
import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getAuthUser } from '@/lib/auth';

export async function POST(request: Request) {
  try {
    const authUser = await getAuthUser(request);          // null = ไม่ได้ล็อกอิน
    if (!authUser) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    // validate → 400 / not found → 404 / ไม่ใช่เจ้าของ → 403
    return NextResponse.json({ ... }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
```
- `catch {}` แบบไม่รับ error โดยเจตนา แล้วคืน `{ error: 'Internal server error' }` 500 — ทำเหมือนกันหมด
- ใส่ `select: {...}` ทุกครั้งที่ query — ห้ามคืน field ที่ไม่ได้เลือก (เช่น `passwordHash`)
- ตรวจสิทธิ์เจ้าของด้วยการเทียบ `record.userId !== authUser.userId` → 403
- ตอบเป็น object ห่อ (`{ character }`, `{ user }`) ยกเว้น list endpoint ที่คืน array ตรงๆ

**Auth** — `Authorization: Bearer <token>` เท่านั้น, token อายุ 7 วัน, secret จาก `JWT_SECRET`
(มี fallback hardcode ใน `src/lib/auth.ts` — **ต้องตั้ง env จริงก่อน deploy**)

**SSE chat** — `POST /api/conversations/:id/messages` ส่ง `data: {"content":"..."}\n\n`
ปิดด้วย `data: [DONE]\n\n` มี 2 โหมด: OpenAI-compatible (`OPENAI_API_KEY`) และ Thai mock streamer
ถ้าไม่มี key — อย่าเปลี่ยน wire format นี้ เพราะ tests ผูกกับมันตรงๆ

ฝั่ง upstream (`streamOpenAIResponse`) มี 3 อย่างที่ต้องคงไว้:
- `decoder.decode(value, { stream: true })` + buffer บรรทัดท้ายที่ยังไม่จบ — ถ้าไม่ทำ **ตัวอักษรไทยจะเพี้ยน**
  เพราะ multi-byte ถูกตัดคาบเกี่ยว chunk และ SSE event เดียวอาจมาไม่ครบใน read เดียว
- เช็ค `response.ok` แล้ว throw — provider ตอบ error เป็น JSON ไม่ใช่ stream ถ้าไม่ throw
  ผู้ใช้จะเห็นข้อความว่างเปล่าแทนที่จะ fallback ไป mock
- ไม่ทุกเจ้าที่ส่ง `data: [DONE]` (OKMD ไม่ส่ง) — ต้องยิง `[DONE]` เองตอน stream ปิด

**AI provider** — ตอนนี้ชี้ไป **OKMD AI Playground** (`https://gen.ai.kku.ac.th/okmd/api/v1`)
เป็น OpenAI-compatible ดูรายชื่อโมเดลด้วย `GET {BASE_URL}/models` (`model` เป็น **string ชื่อรุ่น** —
เอกสาร OKMD ที่บอกว่าเป็น number ผิด) ทุก response แนบ `model_quota`

**โควตาเป็นรายวัน แยกตาม provider และแชร์กับการใช้งานบนเว็บ Playground ด้วย** ไม่ใช่ต่อ API key
OpenAI 350k · Deepseek 1M · Gemini/Meta/Nova 200k · Claude 180k · xAI/Perplexity/Qwen/Mistral 100k

โมเดลที่ใช้: **`gpt-5.4-mini`** — เลือกจากการวัดจริงด้วย prompt roleplay ไทยของแอป
(3.1s, ~322 tokens/ข้อความ, โควตา 350k → **~1,080 ข้อความ/วัน**)

**Fallback chain** — `AI_FALLBACK_MODELS` เป็น comma-separated ไล่ลองหลัง `AI_MODEL` ล้ม
ตั้งไว้เป็น `deepseek-v4-flash,gemini-3.1-flash-lite` → ความจุรวม **~4,200 ข้อความ/วัน**
(350k + 1M + 200k tokens) โดยผู้ใช้ไม่รู้สึกว่าคุณภาพตก

`openUpstream()` แยกจากการอ่าน stream โดยตั้งใจ — quota หมดจะตอบเป็น JSON **ก่อน** ส่ง token
แรก จึงสลับโมเดลได้อย่างปลอดภัย ถ้าสตรีมขาดกลางทาง**หลัง**ส่งข้อความไปแล้วจะไม่ retry
(จะกลายเป็นตัวละครพูดขัดกันเอง) — เก็บของเดิมแล้วปิด stream
OKMD ตอบ **401 `{"error":"Invalid model"}`** สำหรับโมเดลที่ไม่มี ไม่ใช่ 404
ตกไป mock streamer เฉพาะเมื่อ**ทุกโมเดลในเชนล้ม** และ log ไว้ว่าล้มเพราะอะไร

ทางเลือกที่วัดแล้ว:
| โมเดล | latency | tokens/msg | ข้อความ/วัน | หมายเหตุ |
|---|---|---|---|---|
| `gpt-5.4-mini` | 3.1s | 322 | ~1,080 | ที่ใช้อยู่ — สมดุลดีสุด |
| `deepseek-v4-flash` | 10.8s | 391 | ~2,550 | ความจุสูงสุด ใช้เป็นตัวสำรองตอนโควตาหลักหมด |
| `gemini-3.1-flash-lite` | 2.7s | 354 | ~565 | เร็วสุด คุณภาพไทยดีสุด แต่โควตาน้อย |

**ห้ามใช้:**
- `qwen3.6-flash` — เผา reasoning 4,950 chars ใช้ 1,809 tokens/ข้อความ (โควตา 100k = ~55 ข้อความ/วัน)
  และหลุดภาษาจีนปนไทย
- `nova-2-lite-v1` — ภาษาไทยพัง หลุดฮินดีปนมา
- โมเดลสาย reasoning ทุกตัวสำหรับแชทสั้น (`gemini-3.5-flash`, `deepseek-v4-pro`, `claude-sonnet-5`)
  token ไปลง `delta.reasoning` จนคำตอบจริงถูกตัดที่ `finish_reason: "length"`
- `claude-sonnet-4.6` ตอบมาเป็น `**markdown**` ซึ่ง chat UI ไม่ render — ถ้าจะใช้ต้อง strip ก่อน

เปลี่ยนโมเดลแก้แค่ `AI_MODEL` ใน `.env` ไม่ต้องแตะโค้ด

**เลือกโมเดลต่อแชทได้** — `PATCH /api/conversations/:id` รับ `ai_model` แต่ต้องอยู่ใน chain เท่านั้น
(`src/lib/ai-models.ts`) เพราะโควตาเป็นของ**ทั้งแพลตฟอร์มร่วมกัน** ถ้ารับชื่อโมเดลอิสระ
ผู้ใช้คนเดียวเผาโควตาคนอื่นได้ · `null` = ล้างค่ากลับไปใช้ `AI_MODEL`
รายชื่อที่เลือกได้อ่านจาก `GET /api/ai/models` — **ห้าม hardcode ฝั่ง client หรือใน test**
(เคยพลาด: test อ่าน `process.env.AI_MODEL` ของ process ตัวเอง ซึ่งไม่ได้โหลด `.env` ของเซิร์ฟเวอร์)

**Prisma** — field ใน DB เป็น camelCase (`isPublic`, `chatCount`, `avatarUrl`, `createdAt`)
แต่ API contract บางที่เป็น snake_case ตาม `PROJECT.md` — เช็คของจริงใน route ก่อนแก้
**client ส่ง snake_case จริง** (`is_public`, `avatar_url`, `character_id`, `package_id`)
route ใหม่ต้องรับทั้งสองแบบ — เคยมีบั๊กที่อ่านแค่ camelCase แล้วตัวละคร private ถูกสร้างเป็น public

**ค่าความสัมพันธ์ไม่ใช่เปอร์เซ็นต์** — หน้าแชทจริงแสดง `ค่าความโรแมนติก 1100` โดยแถบเต็มราว 50%
แปลว่าเปอร์เซ็นต์คิดเทียบช่วงของ tier ปัจจุบัน (คนรู้จัก / แฟน / ...) ไม่ใช่ 0–100
เก็บค่าดิบไว้ (ห้ามติดลบ) — threshold ของแต่ละ tier ยังไม่รู้ ต้องถามฝั่ง product

**หลายแชทต่อตัวละคร** — production มี `แชทใหม่` / `แชทอื่น` ดังนั้น `POST /api/conversations`
รับ `newChat: true` เพื่อสร้างห้องใหม่ ถ้าไม่ส่งจะ reuse ห้องล่าสุดที่ยังไม่ archive
ค่าความสัมพันธ์อยู่ที่ **conversation** ไม่ใช่ character (character เก็บแค่ค่าเริ่มต้น)

**ฟอร์มสมัครส่ง `name` ไม่ใช่ `username`** — ช่องนั้นคือ "ชื่อที่ใช้แสดง" ถ้าส่งเป็น `username`
route จะตีความว่าผู้ใช้เลือก handle เอง → คนที่สองที่พิมพ์ชื่อซ้ำได้ 409 และข้อความดิบกลายเป็น
@handle (นี่คือเหตุที่ข้อมูลเก่ามี handle เป็น `สมชาย สายแชท` ต้อง URL-encode) ส่ง `name`
แล้วเซิร์ฟเวอร์จะ `allocateHandle()` จากอีเมลให้

**gate ใน `useEffect` ต้องรอ `isLoading` ก่อน** — provider กู้ token จาก localStorage ใน effect
ของตัวเอง ถ้าตัดสินก่อนจะเด้งคนที่ล็อกอินอยู่ไปหน้าล็อกอิน (เจอที่ `/chat` แล้วซ้ำที่ `/profile`
ซึ่ง topbar โชว์เหรียญอยู่แต่เนื้อหาเป็นฟอร์มล็อกอิน) · เรียกใน submit handler ไม่ต้องรอ

**ปลายทางหลังล็อกอิน** — gate ฝั่ง client ใช้ `loginWithNext()` (`src/lib/next-path.ts`) เพื่อพา
กลับหน้าเดิม **ห้าม `router.push('/login')` เปล่าๆ** เพราะ middleware เด้ง `/` ไปหน้า landing
ผู้ใช้ที่กดตัวละครแล้วล็อกอินจะไปโผล่หน้าโฆษณาแทนที่จะเข้าแชท · `next` มาจาก URL จึงต้องผ่าน
`safeNextPath()` ทุกครั้ง ไม่งั้นฟอร์มล็อกอินกลายเป็น open redirect
อ่านค่า `next` ด้วย `afterLoginTarget()` ซึ่งใช้ `window.location` — **ห้ามใช้ `useSearchParams()`
ในหน้า login/register** เพราะมันบังคับให้ต้องมี Suspense boundary ไม่งั้น `next build` พังตอน
prerender (`dev` ไม่จับ — เจอตอน CI แดงเท่านั้น) ค่านี้ใช้แค่ใน submit handler จึงไม่ต้องใช้ hook

**UI ต้องต่อกับ API จริง** — เคยพลาดหนัก: ทำ API + ตาราง (reports, quests, like, bookmark,
creator profile, per-chat model) ครบแต่**ไม่มี component เรียกเลย** ผู้ใช้จึงไม่เห็นอะไรทั้งนั้น
เช็คด้วยการ grep `/api/<ชื่อ>` ใน `src/components` + `src/app/**/*.tsx` ถ้าไม่เจอ = ยังไม่เสร็จ

**กดการ์ดตัวละคร → เปิด `CharacterDetailDialog`** ไม่ใช่ลิงก์ตรงเข้า `/chat`
(`src/components/character-card.tsx`) เพราะกล่องนี้คือที่อยู่ของ gallery / ภารกิจ / ไลก์ /
บันทึก / รายงาน / ลิงก์ครีเอเตอร์ · `?new=1` บน `/chat` = ขอห้องใหม่ (ส่ง `newChat` ต่อให้ API)

**System prompt** — `buildSystemPrompt()` ใน `src/lib/chat-stream.ts`
ต้องส่ง **name / personality / background / scenario / roleTemplate** เข้าโมเดลให้ครบ
(เคยพลาด: `scenario` กับ `roleTemplate` ไม่อยู่ใน prompt เลย ทั้งที่กล่องรายละเอียดโชว์
"สถานการณ์" ให้ผู้อ่านเห็น → ผู้อ่านเห็นฉากที่ตัวละครไม่รู้เรื่อง) · ส่วนที่ว่างต้อง **drop**
ไม่ใช่ interpolate ไม่งั้นคำว่า `null` หลุดเข้า prompt

`isAdult` ตั้งได้ทั้ง POST และ **PUT** (เดิม PUT ไม่รับ ครีเอเตอร์จึงเปลี่ยนทีหลังไม่ได้เลย
และฟอร์มสร้างตัวละครก็ไม่มีช่อง `scenario` / `roleTemplate` / 18+ ทั้งสามอย่าง)

**mock fallback ต้องอยู่ในบท** — ตอนทุกโมเดลในเชนล้ม เดิมตอบเป็นผู้ช่วยร่าเริง
`"สวัสดีครับ! ดีใจมากที่ได้คุยด้วยนะ~ 😊"` ไม่ว่าตัวละครจะเป็นใคร = หลุดบทตอนที่ผู้อ่านสังเกตที่สุด
ตอนนี้เป็น `*ชื่อตัวละคร ...*` แบบ stage direction ไม่มี emoji ไม่มีเสียงผู้ช่วย (`mockBeat()`)

`ROLEPLAY_DIRECTION` คือตัวที่ทำให้ "อิน": คงบทตลอด ห้ามหลุดบอกว่าเป็น AI ห้ามเทศนา/สรุป
ห้ามพูดแทนผู้ใช้ เขียนแบบ `*บรรยาย*` + `"คำพูด"` ตอบสั้น 2-5 ประโยค มีอารมณ์ของตัวเอง
`ADULT_DIRECTION` เพิ่มให้เฉพาะตัวละคร `isAdult` และ**ระบุข้อห้ามไว้ตรงๆ** (ผู้เยาว์ /
บุคคลจริง / ไม่ยินยอม) · ตัวกรองส่วนใหญ่อยู่ **ฝั่ง provider** prompt ปลดไม่ได้

**คอมเมนต์** — `Comment` / `CommentLike` (migration `20260730175400_comments`)
ลึกได้ **ชั้นเดียว** ตอบ reply จะถูกผูกกลับไปที่ root โดย route เอง (`parent.parentId ?? parent.id`)
เพราะ tree ไม่จำกัดต้องมีเรื่อง pagination/moderation ของตัวเอง · ไลก์ใช้ unique index
`(userId, commentId)` ใน transaction ไม่ใช่ read-then-write · ลบได้ทั้ง**เจ้าของคอมเมนต์**
และ**เจ้าของตัวละคร** (เขาต้องรับผิดชอบหน้าตัวเอง ไม่ควรต้องรอ moderator) · `hiddenAt`
คือซ่อนแบบ soft — แถวยังอยู่เพื่อให้ reply ไม่กำพร้าและคนรายงานยังเห็นสิ่งที่ตนรายงาน

**มาร์กอัป roleplay** — ตัวละครเขียน `*บรรยาย*` กับ `"คำพูด"` (มีในข้อมูลจริง 223 greetings /
80 messages) parser อยู่ที่ `src/lib/rp-markup.ts` รองรับ `/grad{}/` `/underline{}/` `[💭 ...]` ด้วย
**marker ที่ยังไม่ปิดต้องปล่อยเป็นข้อความดิบ** ห้ามกินไปถึงท้าย string เพราะตอน stream
มาร์กอัปครึ่งๆ คือสภาพปกติ ถ้ากินจะทำข้อความ reflow ทุก chunk · `spokenText()` ตัดความในใจออก
ก่อนอ่านออกเสียง เพราะความในใจคือสิ่งที่เนื้อเรื่องตั้งใจปิดไว้

**AI streaming อยู่ที่ `src/lib/chat-stream.ts`** (ย้ายออกจาก route แล้ว) เพราะ regenerate ใช้ร่วมกัน
แก้ไฟล์นี้แล้วต้องรัน `node scripts/verify-ai-context.mjs` เสมอ

**แก้/ขอคำตอบใหม่** — แก้ได้แค่ข้อความของตัวเอง (แก้ reply = ใส่คำพูดให้ตัวละครแล้วโมเดลจะ
เชื่อว่าเป็นประวัติตัวเอง → 400) · แก้แล้วลบ reply เก่าทิ้ง แล้วเรียก regenerate ที่ **id ของข้อความ
ผู้ใช้** ไม่ใช่ POST ข้อความเดิมซ้ำ (จะได้ข้อความซ้ำ) · regenerate กินโควตาเต็มจึงผ่าน rate limit
ชุดเดียวกับการส่งข้อความ ไม่งั้นกดรวดเดียวเผาโควตาทั้งแพลตฟอร์มได้

**`user` ใน auth-context มาจาก `/api/auth/me`** ไม่ใช่ `/api/users/me` — เพิ่มฟิลด์ที่ฝั่ง client
ต้องใช้ต้องเติม select ใน **ทั้งสอง** route (เคยพลาด: บันทึก preference แล้วหน้าแชทไม่เปลี่ยน)

**ข้อกำหนด/นโยบาย** — `src/app/[locale]/terms-and-policy/page.tsx` ยังเป็น placeholder **โดยเจตนา**
ห้ามแต่งข้อความกฎหมายขึ้นเอง ต้องนำฉบับจริงของ Khui AI มาใส่

**อ่าน SSE ฝั่ง client ก็ต้อง `{ stream: true }` + buffer บรรทัดท้าย** เหมือนฝั่ง upstream
ไม่ใช่แค่ในเซิร์ฟเวอร์ — `decoder.decode(value)` เปล่าๆ ทำภาษาไทยเพี้ยนตรงรอยต่อ chunk

**รายละเอียดในรายงานไม่บังคับ** ยกเว้นหมวด `other` — หมวดอื่นบอกเรื่องอยู่แล้ว
ถ้าบังคับให้พิมพ์อธิบายจะกลายเป็นแรงเสียดทานที่ทำให้คนไม่รายงานเนื้อหาที่ต้องรู้ที่สุด

**คอลัมน์นับที่ตายแล้ว** — `User.characterCount` / `messageCount` / `chatCount` **ไม่มีใคร increment**
อ่านได้ 0 ทุกแถว ห้ามเอาไปแสดงหรือส่งออก API — ให้ `count`/`aggregate` จากตาราง `Character` แทน

**fetch ฝั่ง client ต้องแนบ token** — auth เป็น Bearer-only ถ้าลืม header จะได้ 401 แล้ว UI
มักกลืนเป็น empty state เงียบๆ (sidebar เคยขึ้น "ยังไม่มีแชท" ให้คนที่มี 12 แชท)

**สำรอง DB** — ใช้ `node scripts/backup-db.mjs [label]` เท่านั้น **ห้าม `cp prisma/dev.db`**
เพราะเปิด WAL แล้ว transaction ที่ commit แล้วอาจยังอยู่ใน `dev.db-wal` การ copy ไฟล์เดียว
จะได้ snapshot ที่ขาดข้อมูลล่าสุดแบบเงียบๆ (`VACUUM INTO` ให้ SQLite เขียนไฟล์ที่สมบูรณ์)

**Migrations** — มี `prisma/migrations/0_init` เป็น baseline แล้ว (สร้างจาก `migrate diff`
แล้ว `migrate resolve --applied`) ต่อจากนี้**เปลี่ยน schema ต้องสร้าง migration** ไม่ใช่ `db push`
เช็คว่าตรงกันด้วย `npx prisma migrate status`

**Rate limiting** — `src/lib/rate-limit.ts` เก็บ state ใน memory ของ process
ถูกต้องสำหรับ instance เดียว แต่ถ้า scale หลาย instance แต่ละตัวจะปล่อยเต็มโควตา
ต้องเปลี่ยนเป็น shared store ก่อน แชทมี 2 ชั้น: burst (30/นาที) กัน spam
และ daily (200/วัน) ซึ่งเป็นตัวที่กันโควตา AI จริง — burst แบบเรียงกันไม่มีทางถึงเพราะ
แต่ละ reply ใช้เวลาเป็นวินาที

## แคปหน้าจอ / วิดีโอเดโม่

```bash
TEST_BASE_URL=http://localhost:3001 node scripts/demo-capture.mjs
```
เดินทั้งแอปตั้งแต่สมัครสมาชิก → กล่องรายละเอียด → คอมเมนต์ → รายงาน → แชท (พิมพ์จริง สตรีมจริง)
→ สร้างตัวละคร → ร้าน/จัดอันดับ/ดูดวง/โปรไฟล์ → จอมือถือ · ได้ PNG 24 รูป + วิดีโอ `.webm`
ใน `screens/` (gitignore ไว้) · ต้องมี dev server รันอยู่ก่อน และเขียน DB จริงเหมือน E2E
จึงสร้างบัญชีของตัวเองทุกครั้ง

**บทเรียนจากสคริปต์นี้:** `waitForURL` รอ event `load` ซึ่ง client-side navigation ไม่ยิง
ให้ poll `page.url()` เอง · `[role="dialog"]` มีอยู่ตอน loading ด้วย ต้องรอ**เนื้อหาจริง**
ไม่งั้นได้รูป spinner · **ห้ามใช้ `if (await x.count())` ครอบขั้นตอน** เพราะขั้นที่หายจะเงียบ
(เคยทำให้เดโม่หล่นจาก 24 เหลือ 20 รูปโดยไม่มีใครรู้) ให้ปล่อยให้ throw

## Env

`DATABASE_URL`, `JWT_SECRET`, `NODE_ENV` (ดู `.env.example`)

**อย่า export `NODE_ENV=development` ใน shell แล้วรัน `npm run build`** — build จะพังตอน
prerender ด้วย error ที่ชี้ผิดทาง (`useContext` เป็น null และ `<Html> should not be imported
outside of pages/_document` ทั้งที่ไม่มีใครนำเข้า `next/document`) เพราะ Next จะใช้ prod runtime
คู่กับ React dev build. ค่าใน `.env` ไม่มีปัญหา เพราะ Next ตัดสิน build mode ก่อนอ่าน `.env`
ถ้า build พังแบบนี้ให้เช็ค `echo $NODE_ENV` ก่อน — ดู `docs/ci-build-failure.md`
ที่ใช้ในโค้ดแต่ยังไม่อยู่ใน `.env.example`: `OPENAI_API_KEY`, `OPENAI_BASE_URL`, `AI_MODEL`, `TEST_BASE_URL`

## ข้อควรระวัง

- `prisma/dev.db` เป็นไฟล์จริงในโฟลเดอร์ — อย่า reset/migrate ทับโดยไม่ถาม
- `public/uploads`, `public/universes`, `public/creators` ถูก gitignore (โหลดด้วย `npm run images:*`)
- `npm test` ยิงของจริงใส่ dev server และเขียน DB จริง — ไม่ใช่ mock
- เอกสาร `TEST_INFRA.md` / `TEST_READY.md` อธิบาย 4-tier test design ละเอียด อ่านก่อนแก้ tests
