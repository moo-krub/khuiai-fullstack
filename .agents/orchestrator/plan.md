# Project Execution Plan: Khui AI

## Objective
Build and verify the full-stack Khui AI web application in Next.js (TypeScript, Tailwind, Prisma, SQLite) matching reference UI and specifications R1 through R5.

## Dual-Track Architecture
1. **Implementation Track**: Executes Milestones 1 to 5.
2. **E2E Testing Track**: Builds test harness, tier 1-4 test suites, publishes `TEST_READY.md`.

## Milestone Plan

### Milestone 1: Project Setup, Database Schema & Seed Data
- Next.js 14 App Router project creation, TypeScript, Tailwind CSS, Google Fonts (Athiti & Barlow).
- Prisma ORM initialization with SQLite (`prisma/schema.prisma`).
- Prisma Schema for Users, Characters, Conversations, Messages, Checkins, Gifts, CoinTransactions, Missions.
- Database seeder (`prisma/seed.ts`) with 2 default users, 8+ rich character personalities, sample conversations.
- Validation: `npm run db:seed` runs error-free.

### Milestone 2: Auth, Profile, Check-in & Economy APIs
- Auth API (Register, Login, Me with JWT/session cookies).
- User profile API & KhuiClub tiers (Rookie -> Mythic).
- Daily check-in API with streak tracking & coin rewards.
- Missions API (daily/starter missions).
- Coins purchase simulation API & gift leaderboard endpoint.
- Validation: Auth & economy endpoints pass unit/integration tests.

### Milestone 3: Core UI Pages, Creator Mode & Theme/i18n
- Multi-language i18n setup (Thai + English).
- Dark/Light theme toggle & persistence.
- Landing Page (hero, featured characters, tier showcase, social links).
- Discover / Explore Page (browse characters grid).
- Creator Page (create & edit AI characters with prompt, personality, background).
- Profile Page (user stats, streak count, membership badge, coin balance).
- Leaderboard Page (weekly gifts leaderboard).
- Horoscope Page (daily 12 zodiac signs).
- Daily Check-in modal & Coin Shop simulation modal.
- Validation: All pages render responsively with no console errors.

### Milestone 4: Real-time AI Chat Engine & SSE Streaming
- OpenAI-compatible LLM client (`OPENAI_API_KEY`, `OPENAI_BASE_URL`, `AI_MODEL`).
- Character prompt injection system (name + personality + background).
- SSE Streaming endpoint for real-time AI responses.
- Robust Thai mock streaming fallback when API key is unconfigured.
- Chat UI with character header, streaming message rendering, streak indicator, chat history persistence.
- Validation: Real-time chat streaming works, history persists across reloads.

### Milestone 5: E2E Verification, Packaging & Hardening
- Run E2E test suite published in `TEST_READY.md`.
- Adversarial white-box test hardening (Tier 5).
- Create `.env.example` and detailed `README.md`.
- Perform Forensic Integrity Audit to ensure zero cheating / hardcoding.
- Validation: 100% test pass, clean audit verdict.
