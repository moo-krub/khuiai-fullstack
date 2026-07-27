# Project: Khui AI — Thai AI Character Chat Platform

## Architecture
- **Framework**: Next.js (App Router, TypeScript)
- **Styling**: Tailwind CSS, Google Fonts (Athiti for TH, Barlow for EN), Lucide React / React Icons
- **Database**: SQLite (dev) via Prisma ORM
- **Authentication**: JWT / Cookie-based Auth with bcrypt password hashing
- **AI Engine**: OpenAI-compatible REST API client + Server-Sent Events (SSE) streaming + Realistic Thai Fallback Streamer
- **i18n**: Thai (th) + English (en) multi-language support
- **State Management**: React Context / Hooks for Auth, Theme, Locale, and Coins

## Milestones
| # | Name | Scope | Dependencies | Status |
|---|------|-------|-------------|--------|
| 1 | Project Infra & Database Schema | Monorepo/Next.js setup, Tailwind, Prisma schema, SQLite, `npm run db:seed` | none | PLANNED |
| 2 | Auth, User Profile & Economy APIs | JWT auth endpoints, User profile, Daily check-in/streak, Missions, Coin shop simulation | M1 | PLANNED |
| 3 | Core UI Pages & Navigation | Landing, Discover, Creator, Profile, Leaderboard, Horoscope, Theme/i18n | M1, M2 | PLANNED |
| 4 | AI Chat Engine & Real-time SSE | Conversation API, OpenAI streaming, Thai fallback streaming, Chat UI & persistence | M1, M2, M3 | PLANNED |
| 5 | E2E Testing Verification & Hardening | Pass 100% E2E test suite, docs (`README.md`, `.env.example`), final verification | M1, M2, M3, M4 | PLANNED |

## Interface Contracts

### Backend API Endpoints
- `POST /api/auth/register` -> `{ user, token }`
- `POST /api/auth/login` -> `{ user, token }`
- `GET /api/auth/me` -> `{ user }`
- `GET /api/users/me` -> `{ user, streak_count, coins, tier }`
- `PUT /api/users/me` -> `{ user }`
- `GET /api/characters` -> `[ { id, name, personality, background, avatar_url, creator_id, is_public, chat_count, ... } ]`
- `GET /api/characters/:id` -> `{ character }`
- `POST /api/characters` -> `{ character }`
- `PUT /api/characters/:id` -> `{ character }`
- `DELETE /api/characters/:id` -> `{ success: true }`
- `POST /api/conversations` -> `{ conversation }`
- `GET /api/conversations/:id/messages` -> `[ { id, role, content, created_at } ]`
- `POST /api/conversations/:id/messages` -> SSE Stream (`data: {"content": "..."}\n\n`)
- `GET /api/checkin/status` -> `{ checkedInToday: boolean, streakDay: number, nextCoins: number }`
- `POST /api/checkin` -> `{ success: true, coinsEarned: number, streakDay: number, totalCoins: number }`
- `GET /api/missions` -> `[ { id, title, rewardCoins, isCompleted } ]`
- `POST /api/missions/:id/complete` -> `{ success: true, coinsEarned: number }`
- `GET /api/leaderboard/gifts` -> `[ { rank, name, avatar_url, giftAmount, tier } ]`
- `GET /api/horoscope/:sign` -> `{ sign, title, description, luckyNumber, luckyColor }`
- `GET /api/coins/packages` -> `[ { id, coins, priceThb, bonus } ]`
- `POST /api/coins/purchase` -> `{ success: true, newBalance: number }`

## Code Layout
```
khuiai-fullstack/
├── prisma/
│   ├── schema.prisma
│   └── seed.ts
├── src/
│   ├── app/
│   │   ├── api/             # Next.js API Routes (R2)
│   │   │   ├── auth/
│   │   │   ├── characters/
│   │   │   ├── conversations/
│   │   │   ├── checkin/
│   │   │   ├── missions/
│   │   │   ├── leaderboard/
│   │   │   ├── horoscope/
│   │   │   ├── coins/
│   │   │   └── users/
│   │   ├── [locale]/        # i18n Pages (R1)
│   │   │   ├── page.tsx     # Landing
│   │   │   ├── discover/
│   │   │   ├── chat/[id]/
│   │   │   ├── creator/
│   │   │   ├── profile/
│   │   │   ├── leaderboard/
│   │   │   └── horoscope/
│   │   ├── layout.tsx
│   │   └── providers.tsx
│   ├── components/          # Reusable UI components
│   │   ├── layout/
│   │   ├── modals/          # Check-in, Coin Shop
│   │   ├── ui/
│   │   └── chat/
│   ├── lib/                 # Core utilities
│   │   ├── db.ts            # Prisma client
│   │   ├── auth.ts          # JWT helper
│   │   ├── ai.ts            # OpenAI + SSE Fallback
│   │   └── i18n/            # Translations
├── public/                  # Static assets
├── .env.example             # Env variable template
├── README.md                # Project setup documentation
└── package.json
```
