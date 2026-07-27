# Handoff Report: Milestone 1 Database Schema & Prisma Client Utility

## 1. Observation

### 1.1 Direct Requirements & Quotes
- **PROJECT.md Line 6**:
  > `- **Database**: SQLite (dev) via Prisma ORM`
- **PROJECT.md Line 15**:
  > `| 1 | Project Infra & Database Schema | Monorepo/Next.js setup, Tailwind, Prisma schema, SQLite, npm run db:seed | none | PLANNED |`
- **PROJECT.md Lines 49-51**:
  > `├── prisma/`
  > `│   ├── schema.prisma`
  > `│   └── seed.ts`
- **PROJECT.md Line 80**:
  > `│   ├── db.ts            # Prisma client`
- **ORIGINAL_REQUEST.md Lines 47-57**:
  > `### R3. Database — SQLite (dev) with Prisma ORM`
  > `Schema สมบูรณ์:`
  > `users: id, username, email, password_hash, avatar_url, tier (ROOKIE/PRO/MASTER/LEGEND/EPIC/MYTHIC), coins, streak_count, last_checkin, created_at`
  > `characters: id, name, personality, background, avatar_url, creator_id, is_public, chat_count, created_at`
  > `conversations: id, user_id, character_id, title, created_at, updated_at`
  > `messages: id, conversation_id, role (user/assistant), content, created_at`
  > `checkins: id, user_id, checked_in_at, coins_earned, streak_day`
  > `gifts: id, sender_id, character_id, amount, created_at`
  > `coin_transactions: id, user_id, amount, type (PURCHASE/EARNED/SPENT), description, created_at`
- **ORIGINAL_REQUEST.md Line 42**:
  > `GET /api/missions (list available), POST /api/missions/:id/complete`
- **ORIGINAL_REQUEST.md Line 43**:
  > `GET /api/leaderboard/gifts?period=weekly`

---

## 2. Logic Chain

1. **Requirement Mapping**:
   - **Observation 1.1 (ORIGINAL_REQUEST.md Lines 47-57)** specifies 7 primary entities (`users`, `characters`, `conversations`, `messages`, `checkins`, `gifts`, `coin_transactions`).
   - **Observation 1.1 (ORIGINAL_REQUEST.md Line 42)** requires mission tracking (`GET /api/missions`, `POST /api/missions/:id/complete`). To support multi-user mission completion tracking, a separate `Mission` catalog model and a `UserMission` junction table are necessary.
   - Therefore, 9 models (`User`, `Character`, `Conversation`, `Message`, `Checkin`, `Gift`, `CoinTransaction`, `Mission`, `UserMission`) were designed.

2. **Enum & Data Type Design**:
   - `Tier`: Defined as `ROOKIE | PRO | MASTER | LEGEND | EPIC | MYTHIC` per requirement R3. Default on `User.tier` set to `ROOKIE`.
   - `Role`: Defined as `USER | ASSISTANT | SYSTEM` per message role requirement.
   - `TransactionType`: Defined as `PURCHASE | EARNED | SPENT` for coin ledger tracking.
   - `MissionCategory`: Defined as `DAILY | ONBOARDING | SPECIAL` for flexible mission management.

3. **Relationships & Cascade Deletion Rules**:
   - `User` to `Character`: One-to-Many via `creatorId`. Set to `onDelete: SetNull` so deleting a user account preserves system/public characters created by them or created during seed.
   - `User` to `Conversation`: One-to-Many via `userId` (`onDelete: Cascade`).
   - `Character` to `Conversation`: One-to-Many via `characterId` (`onDelete: Cascade`).
   - `Conversation` to `Message`: One-to-Many via `conversationId` (`onDelete: Cascade`).
   - `User` to `Gift` (as sender) & `Character` to `Gift` (as recipient): Defined with explicit relation names `UserGiftsSent` and `CharacterGiftsReceived`.

4. **Performance & Index Strategy**:
   - High-read query paths identified from API specifications:
     - `Conversation` lookup by user & character (`GET /api/conversations`): Composite index `@@index([userId, characterId])`.
     - `Message` retrieval for chat history (`GET /api/conversations/:id/messages`): `@index([conversationId])`, `@index([createdAt])`.
     - `Gift` leaderboard aggregation (`GET /api/leaderboard/gifts`): `@index([senderId])`, `@index([characterId])`, `@index([createdAt])`.
     - `Character` public list (`GET /api/characters`): `@index([isPublic])`.

5. **Prisma Singleton Utility (`src/lib/db.ts`)**:
   - Next.js development server re-executes modules on Hot Reload. Instantiating `new PrismaClient()` directly in API handlers opens multiple connection handles.
   - Attaching the single `PrismaClient` instance to `globalThis.prisma` in non-production environments guarantees a single connection handle across dev reloads.

---

## 3. Caveats

1. **SQLite Provider Behavior**: SQLite handles Prisma Enums at the ORM validation layer. In SQLite, columns are stored as text with string constraints.
2. **Environment Variable Dependency**: `prisma/schema.prisma` requires `DATABASE_URL="file:./dev.db"` defined in `.env` or `.env.example`.
3. **Seed Dependency**: `Mission` table should be populated by `prisma/seed.ts` in Milestone 1 alongside user and character seeds.

---

## 4. Conclusion

The Prisma database schema designed in `analysis.md` completely fulfills all requirements for Milestone 1 Database Schema (Requirement R3) and provides all field types, relations, indexes, and enums necessary for all API endpoints in Khui AI. The Prisma singleton implementation (`src/lib/db.ts`) guarantees optimal database connection lifecycle management under Next.js App Router.

---

## 5. Verification Method

To independently verify the schema and Prisma client setup when implementing:

1. **Schema Validation**:
   ```bash
   npx prisma validate --schema=prisma/schema.prisma
   ```
   *Expected result*: "The schema at prisma/schema.prisma is valid."

2. **Database Push / Migration Test**:
   ```bash
   npx prisma db push --schema=prisma/schema.prisma
   ```
   *Expected result*: SQLite database file `prisma/dev.db` created and schema applied without errors.

3. **Prisma Client Code Generation**:
   ```bash
   npx prisma generate --schema=prisma/schema.prisma
   ```
   *Expected result*: `@prisma/client` types generated cleanly.

4. **Singleton Client Verification Script**:
   Create a temporary test script or run via `node -e` / `ts-node`:
   ```typescript
   import { db } from './src/lib/db';

   async function test() {
     const count = await db.user.count();
     console.log('User count:', count);
   }
   test();
   ```
   *Expected result*: Output `User count: 0` without unhandled rejection or connection errors.
