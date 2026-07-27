# Original User Request

## 2026-07-27T06:41:00Z

<USER_REQUEST>
สร้าง **Khui AI** — แพลตฟอร์ม AI Character Chat ภาษาไทย (คล้าย Character.AI) แบบ full-stack ที่ใช้งานได้จริง มีระบบสร้างตัวละคร AI, แชท roleplay, membership tiers, leaderboard, daily check-in, horoscope และ payment simulation สำหรับ Thai market

Working directory: C:\Users\User\OneDrive\Desktop\khuiai-fullstack

Integrity mode: development

Reference site static export อยู่ที่: C:\Users\User\OneDrive\Desktop\khuiai (ใช้เป็น reference UI/feature เท่านั้น)

---

## Requirements

### R1. Frontend — Next.js App Router (TypeScript)
สร้าง Next.js frontend ที่มี UI premium dark theme คล้าย khuiai.com:
- หน้า Landing Page: hero section, featured characters, KhuiClub tier showcase (Rookie→Pro→Master→Legend→Epic→Mythic), social links (Discord, Facebook, TikTok)
- หน้า Login / Register พร้อม form validation
- หน้า Discover/Explore: browse ตัวละคร AI ทั้งหมด (card grid)
- หน้า Chat: เลือกตัวละคร แล้วแชทได้จริงแบบ streaming, แสดง chat history, chat streak indicator
- หน้า Creator: สร้างและแก้ไขตัวละคร AI ของตัวเอง (ชื่อ, บุคลิก, background, avatar prompt, public/private)
- หน้า Profile: user info, KhuiClub membership tier badge, coins balance, streak count
- หน้า Leaderboard: Gift Leaderboard (weekly) แสดง top users/characters
- หน้า Horoscope: แสดง horoscope รายวัน 12 ราศี
- Daily Check-in modal/popup: รับ coins ประจำวัน (1-7 day streak bonus)
- Coin shop / Payment simulation: UI ซื้อ coin packages (ไม่ต้องเชื่อม payment จริง — simulation only)
- Dark/Light theme toggle (default: dark)
- i18n: ภาษาไทย + ภาษาอังกฤษ อย่างน้อย (ใช้ next-intl หรือ next-i18next)
- Tailwind CSS สำหรับ styling, ใช้ font Athiti (Thai) + Barlow (EN) จาก Google Fonts
- Responsive: mobile + desktop

### R2. Backend API — Express.js หรือ Next.js API Routes
REST API + Server-Sent Events (SSE) streaming:
- **Auth**: POST /api/auth/register, POST /api/auth/login, GET /api/auth/me (verify token)
- **Characters**: GET /api/characters (list, public), GET /api/characters/:id, POST /api/characters (auth required), PUT /api/characters/:id (owner), DELETE /api/characters/:id (owner)
- **Chat**: POST /api/conversations (start new), GET /api/conversations/:id/messages (history), POST /api/conversations/:id/messages (send message → stream AI response via SSE)
- **Users**: GET /api/users/me, PUT /api/users/me (update profile)
- **Streak/Check-in**: GET /api/checkin/status, POST /api/checkin (daily check-in, award coins)
- **Missions**: GET /api/missions (list available), POST /api/missions/:id/complete
- **Leaderboard**: GET /api/leaderboard/gifts?period=weekly
- **Horoscope**: GET /api/horoscope/:sign (12 signs: aries, taurus, gemini, cancer, leo, virgo, libra, scorpio, sagittarius, capricorn, aquarius, pisces)
- **Coins**: GET /api/coins/packages, POST /api/coins/purchase (simulation — just adds coins)

### R3. Database — SQLite (dev) with Prisma ORM
Schema สมบูรณ์:
```
users: id, username, email, password_hash, avatar_url, tier (ROOKIE/PRO/MASTER/LEGEND/EPIC/MYTHIC), coins, streak_count, last_checkin, created_at
characters: id, name, personality, background, avatar_url, creator_id, is_public, chat_count, created_at
conversations: id, user_id, character_id, title, created_at, updated_at
messages: id, conversation_id, role (user/assistant), content, created_at
checkins: id, user_id, checked_in_at, coins_earned, streak_day
gifts: id, sender_id, character_id, amount, created_at
coin_transactions: id, user_id, amount, type (PURCHASE/EARNED/SPENT), description, created_at
```

### R4. AI Integration (Configurable)
เชื่อมต่อ LLM ผ่าน OpenAI-compatible API:
- env vars: `OPENAI_API_KEY`, `OPENAI_BASE_URL` (default: https://api.openai.com/v1), `AI_MODEL` (default: gpt-4o-mini)
- System prompt สร้างจาก character.name + character.personality + character.background เพื่อให้ AI แสดงบุคลิกของตัวละคร
- Support SSE streaming สำหรับ real-time chat response
- Fallback: ถ้าไม่มี `OPENAI_API_KEY` → ใช้ mock streaming response ที่ดูสมจริง (ภาษาไทย)

### R5. Dev Setup & Seed Data
- Monorepo structure หรือ single Next.js app ที่รัน frontend + API พร้อมกัน
- `npm run dev` รันทุกอย่างพร้อมกัน
- `npm run db:seed` สร้าง seed data:
  - users: 2 คน (user1@example.com / password123, user2@example.com / password123)
  - characters: 8+ ตัว หลากหลายบุคลิก เช่น:
    - นักนิยาย (สุภาพ ใจดี)
    - เพื่อนซน (ตลก เฮฮา)
    - นักปรัชญา (ลึก จริงจัง)
    - แม่ทัพ (แข็งกร้าว)
    - หมอผี (ลึกลับ)
    - แม่มด (เซ็กซี่ ลึกลับ)
    - นักสืบ (เฉลียวฉลาด)
    - AI Girlfriend (น่ารัก ห่วงใย)
  - conversations + messages ตัวอย่าง 3-5 conversations
- `.env.example` ระบุ env vars ทั้งหมดพร้อม comments
- `README.md` อธิบาย: prerequisites, installation, env setup, database setup, seed, dev run, build

---

## Acceptance Criteria

### Core Flow
- [ ] `npm install && npm run dev` สตาร์ทได้โดยไม่ error ใน terminal
- [ ] เข้า localhost:3000 เห็น landing page มี hero section, featured characters, tier showcase
- [ ] สมัครสมาชิกด้วย email/password → login → ได้ session/JWT ที่ใช้งานได้
- [ ] Browse characters page แสดง list ตัวละครจาก database ≥ 8 ตัว
- [ ] เข้าหน้า chat กับตัวละคร → ส่งข้อความ → ได้ AI response (streaming หรือ mock streaming)
- [ ] Chat history persist เมื่อ reload หน้า

### Features
- [ ] Creator mode: สร้างตัวละครใหม่ได้ → ปรากฏใน browse page
- [ ] Daily check-in: กด check-in → coins เพิ่มใน profile → วันถัดไปทำได้อีก
- [ ] Chat streak แสดง count ใน profile และ/หรือหน้า chat
- [ ] Leaderboard page โหลดได้และแสดง data
- [ ] Horoscope page แสดง content ทั้ง 12 ราศี
- [ ] Coin shop UI แสดง packages (simulation — ไม่ต้องซื้อจริง)
- [ ] Dark/Light theme toggle ทำงานและ persist preference

### Quality
- [ ] ไม่มี unhandled JavaScript error ใน browser console เมื่อใช้งาน core features
- [ ] API endpoints คืน proper HTTP status codes (200/201/400/401/404)
- [ ] `npm run db:seed` ทำงานสำเร็จโดยไม่ error
- [ ] README อ่านแล้วสามารถ setup ได้จริงตั้งแต่ต้นภายใน 10 นาที
- [ ] `.env.example` มี env vars ครบทุกตัวที่จำเป็น
</USER_REQUEST>
