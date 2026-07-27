# Milestone 1: Database Schema & Prisma Client Singleton Analysis Report

## Executive Summary
This report presents the complete database schema design for **Khui AI** using **Prisma ORM** with **SQLite** provider, along with the specification for the Prisma Client singleton utility (`src/lib/db.ts`). The schema covers all 8 domain entities required by Requirement R3 (User, Character, Conversation, Message, Checkin, Gift, CoinTransaction, Mission, and UserMission), defining strict field types, relations, indexes, default values, enums, and foreign key cascade rules.

---

## 1. Complete Proposed `prisma/schema.prisma`

```prisma
// khuiai-fullstack/prisma/schema.prisma

generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "sqlite"
  url      = env("DATABASE_URL")
}

// ==========================================
// ENUMS
// ==========================================

enum Tier {
  ROOKIE
  PRO
  MASTER
  LEGEND
  EPIC
  MYTHIC
}

enum Role {
  USER
  ASSISTANT
  SYSTEM
}

enum TransactionType {
  PURCHASE
  EARNED
  SPENT
}

enum MissionCategory {
  DAILY
  ONBOARDING
  SPECIAL
}

// ==========================================
// MODELS
// ==========================================

/// User account model managing profile, auth credentials, tier, and economy state
model User {
  id           String    @id @default(cuid())
  username     String    @unique
  email        String    @unique
  passwordHash String    @map("password_hash")
  avatarUrl    String?   @map("avatar_url")
  tier         Tier      @default(ROOKIE)
  coins        Int       @default(100)
  streakCount  Int       @default(0) @map("streak_count")
  lastCheckin  DateTime? @map("last_checkin")
  createdAt    DateTime  @default(now()) @map("created_at")
  updatedAt    DateTime  @updatedAt @map("updated_at")

  // Relationships
  characters       Character[]       @relation("CreatedCharacters")
  conversations    Conversation[]
  checkins         Checkin[]
  giftsSent        Gift[]            @relation("UserGiftsSent")
  coinTransactions CoinTransaction[]
  userMissions     UserMission[]

  @@map("users")
}

/// Character model for AI persona (both user-created and system featured characters)
model Character {
  id          String   @id @default(cuid())
  name        String
  personality String
  background  String
  greeting    String?
  avatarUrl   String?  @map("avatar_url")
  creatorId   String?  @map("creator_id")
  isPublic    Boolean  @default(true) @map("is_public")
  chatCount   Int      @default(0) @map("chat_count")
  createdAt   DateTime @default(now()) @map("created_at")
  updatedAt   DateTime @updatedAt @map("updated_at")

  // Relationships
  creator       User?          @relation("CreatedCharacters", fields: [creatorId], references: [id], onDelete: SetNull)
  conversations Conversation[]
  giftsReceived Gift[]         @relation("CharacterGiftsReceived")

  @@index([creatorId])
  @@index([isPublic])
  @@map("characters")
}

/// Conversation container between a User and a Character
model Conversation {
  id          String   @id @default(cuid())
  userId      String   @map("user_id")
  characterId String   @map("character_id")
  title       String?
  createdAt   DateTime @default(now()) @map("created_at")
  updatedAt   DateTime @updatedAt @map("updated_at")

  // Relationships
  user      User      @relation(fields: [userId], references: [id], onDelete: Cascade)
  character Character @relation(fields: [characterId], references: [id], onDelete: Cascade)
  messages  Message[]

  @@index([userId])
  @@index([characterId])
  @@index([userId, characterId])
  @@map("conversations")
}

/// Chat message history inside a conversation
model Message {
  id             String       @id @default(cuid())
  conversationId String       @map("conversation_id")
  role           Role
  content        String
  createdAt      DateTime     @default(now()) @map("created_at")

  // Relationships
  conversation Conversation @relation(fields: [conversationId], references: [id], onDelete: Cascade)

  @@index([conversationId])
  @@index([createdAt])
  @@map("messages")
}

/// Daily check-in activity log for tracking user streak and reward distribution
model Checkin {
  id          String   @id @default(cuid())
  userId      String   @map("user_id")
  checkedInAt DateTime @default(now()) @map("checked_in_at")
  coinsEarned Int      @map("coins_earned")
  streakDay   Int      @map("streak_day")

  // Relationships
  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([userId])
  @@index([checkedInAt])
  @@map("checkins")
}

/// Gift transaction sent by a user to support a character (used for Gift Leaderboard)
model Gift {
  id          String   @id @default(cuid())
  senderId    String   @map("sender_id")
  characterId String   @map("character_id")
  amount      Int
  giftType    String   @default("rose") @map("gift_type")
  createdAt   DateTime @default(now()) @map("created_at")

  // Relationships
  sender    User      @relation("UserGiftsSent", fields: [senderId], references: [id], onDelete: Cascade)
  character Character @relation("CharacterGiftsReceived", fields: [characterId], references: [id], onDelete: Cascade)

  @@index([senderId])
  @@index([characterId])
  @@index([createdAt])
  @@map("gifts")
}

/// Ledger tracking all coin adjustments (purchases, rewards, spent)
model CoinTransaction {
  id          String          @id @default(cuid())
  userId      String          @map("user_id")
  amount      Int
  type        TransactionType
  description String?
  createdAt   DateTime        @default(now()) @map("created_at")

  // Relationships
  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([userId])
  @@index([type])
  @@index([createdAt])
  @@map("coin_transactions")
}

/// Master table of available platform missions
model Mission {
  id          String          @id @default(cuid())
  title       String
  description String?
  rewardCoins Int             @map("reward_coins")
  category    MissionCategory @default(DAILY)
  createdAt   DateTime        @default(now()) @map("created_at")

  // Relationships
  userMissions UserMission[]

  @@map("missions")
}

/// Junction table tracking user progress and completion status for missions
model UserMission {
  id          String    @id @default(cuid())
  userId      String    @map("user_id")
  missionId   String    @map("mission_id")
  isCompleted Boolean   @default(false) @map("is_completed")
  completedAt DateTime? @map("completed_at")
  createdAt   DateTime  @default(now()) @map("created_at")

  // Relationships
  user    User    @relation(fields: [userId], references: [id], onDelete: Cascade)
  mission Mission @relation(fields: [missionId], references: [id], onDelete: Cascade)

  @@unique([userId, missionId])
  @@index([userId])
  @@index([missionId])
  @@map("user_missions")
}
```

---

## 2. Complete Proposed `src/lib/db.ts`

```typescript
// khuiai-fullstack/src/lib/db.ts
import { PrismaClient } from '@prisma/client';

/**
 * Global declaration to prevent multiple PrismaClient instances
 * during Next.js Hot Module Replacement (HMR) in development mode.
 */
const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const db =
  globalForPrisma.prisma ??
  new PrismaClient({
    log:
      process.env.NODE_ENV === 'development'
        ? ['query', 'error', 'warn']
        : ['error'],
  });

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = db;
}

// Alias export for convenience
export const prisma = db;

export default db;
```

---

## 3. Detailed Entity Relationship & Field Specification Matrix

| Model | Field Name | Prisma Type | SQLite Column | Attributes / Directives | Description |
|-------|------------|-------------|---------------|------------------------|-------------|
| **User** | `id` | String | TEXT | `@id @default(cuid())` | Primary CUID Key |
| | `username` | String | TEXT | `@unique` | Unique login username |
| | `email` | String | TEXT | `@unique` | Unique user email |
| | `passwordHash` | String | TEXT | `@map("password_hash")` | Bcrypt hashed password |
| | `avatarUrl` | String? | TEXT | `@map("avatar_url")` | Nullable avatar image URL |
| | `tier` | Tier | TEXT | `@default(ROOKIE)` | Membership tier enum |
| | `coins` | Int | INTEGER | `@default(100)` | Available coin balance |
| | `streakCount` | Int | INTEGER | `@default(0) @map("streak_count")` | Active daily streak count |
| | `lastCheckin` | DateTime? | DATETIME | `@map("last_checkin")` | Last check-in timestamp |
| | `createdAt` | DateTime | DATETIME | `@default(now()) @map("created_at")` | Record creation date |
| | `updatedAt` | DateTime | DATETIME | `@updatedAt @map("updated_at")` | Auto-updated modification date |
| **Character** | `id` | String | TEXT | `@id @default(cuid())` | Primary CUID Key |
| | `name` | String | TEXT | None | Character display name |
| | `personality` | String | TEXT | None | Prompt instruction context |
| | `background` | String | TEXT | None | Lore & background story |
| | `greeting` | String? | TEXT | None | Optional initial AI chat greeting |
| | `avatarUrl` | String? | TEXT | `@map("avatar_url")` | Avatar image URL |
| | `creatorId` | String? | TEXT | `@map("creator_id")` | FK to User (null for system chars) |
| | `isPublic` | Boolean | BOOLEAN | `@default(true) @map("is_public")` | Visibility flag |
| | `chatCount` | Int | INTEGER | `@default(0) @map("chat_count")` | Total chat counter |
| **Conversation**| `id` | String | TEXT | `@id @default(cuid())` | Primary CUID Key |
| | `userId` | String | TEXT | `@map("user_id")` | FK to User |
| | `characterId` | String | TEXT | `@map("character_id")` | FK to Character |
| | `title` | String? | TEXT | None | Title of conversation |
| **Message** | `id` | String | TEXT | `@id @default(cuid())` | Primary CUID Key |
| | `conversationId`| String | TEXT | `@map("conversation_id")` | FK to Conversation |
| | `role` | Role | TEXT | None | Role enum (`USER`, `ASSISTANT`) |
| | `content` | String | TEXT | None | Message body text |
| **Checkin** | `id` | String | TEXT | `@id @default(cuid())` | Primary CUID Key |
| | `userId` | String | TEXT | `@map("user_id")` | FK to User |
| | `checkedInAt` | DateTime | DATETIME | `@default(now()) @map("checked_in_at")` | Date of checkin |
| | `coinsEarned` | Int | INTEGER | `@map("coins_earned")` | Reward coins added |
| | `streakDay` | Int | INTEGER | `@map("streak_day")` | Day 1-7 in streak cycle |
| **Gift** | `id` | String | TEXT | `@id @default(cuid())` | Primary CUID Key |
| | `senderId` | String | TEXT | `@map("sender_id")` | FK to User (sender) |
| | `characterId` | String | TEXT | `@map("character_id")` | FK to Character (recipient) |
| | `amount` | Int | INTEGER | None | Number of coins gifted |
| | `giftType` | String | TEXT | `@default("rose") @map("gift_type")` | Type of gift item |
| **CoinTransaction**| `id` | String | TEXT | `@id @default(cuid())` | Primary CUID Key |
| | `userId` | String | TEXT | `@map("user_id")` | FK to User |
| | `amount` | Int | INTEGER | None | Coin quantity adjustment |
| | `type` | TransactionType | TEXT | None | Enum (`PURCHASE`, `EARNED`, `SPENT`) |
| | `description` | String | TEXT | None | Context string |
| **Mission** | `id` | String | TEXT | `@id @default(cuid())` | Primary CUID Key |
| | `title` | String | TEXT | None | Mission title |
| | `rewardCoins` | Int | INTEGER | `@map("reward_coins")` | Coins reward amount |
| | `category` | MissionCategory| TEXT | `@default(DAILY)` | Mission type |
| **UserMission** | `id` | String | TEXT | `@id @default(cuid())` | Primary CUID Key |
| | `userId` | String | TEXT | `@map("user_id")` | FK to User |
| | `missionId` | String | TEXT | `@map("mission_id")` | FK to Mission |
| | `isCompleted` | Boolean | BOOLEAN | `@default(false) @map("is_completed")` | Completion flag |
| | `completedAt` | DateTime? | DATETIME | `@map("completed_at")` | Completion timestamp |

---

## 4. Key Design Considerations

1. **Snake_Case Column Mapping**: All database table names (`@@map`) and column names (`@map`) are mapped to clean `snake_case` in SQLite, while maintaining idiomatic TypeScript `camelCase` property names in Prisma Client.
2. **CUID Primary Keys**: CUID strings are used for all IDs to guarantee unguessable, web-safe keys for API endpoints like `/api/characters/clx123...` or `/api/conversations/clx456...`.
3. **Foreign Key Deletion Rules**:
   - `Character.creatorId` uses `onDelete: SetNull` so deleting a user does not delete system/community characters unless intended.
   - `Conversation`, `Message`, `Checkin`, `Gift`, `CoinTransaction`, and `UserMission` use `onDelete: Cascade` to maintain referential integrity when parent entities are deleted.
4. **Index Optimization**:
   - `Conversation`: Composite index `[userId, characterId]` for fast lookup when checking existing user-character chats.
   - `Message`: Index on `conversationId` and `createdAt` for historical message pagination and streaming order.
   - `Gift`: Indexes on `senderId`, `characterId`, and `createdAt` for weekly gift leaderboard query aggregations.
5. **Next.js App Router Client Singleton**:
   - Attaching `prisma` to `globalThis` prevents module reload exhaustion during development HMR.
