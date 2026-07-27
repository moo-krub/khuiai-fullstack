# E2E Testing Track Investigation & Architecture Handoff Report

## 1. Observation

### 1.1 Files and Directory Structure
- **Project Root**: `C:\Users\User\OneDrive\Desktop\khuiai-fullstack`
  - Directory contents:
    - `.agents/` (Metadata directory for multi-agent workflow state)
    - `PROJECT.md` (4,553 bytes, 89 lines; project specifications, milestones, API endpoints, code layout)
  - Current state: `package.json`, `prisma/schema.prisma`, and `src/` directory do not exist yet in `khuiai-fullstack`. Implementation is planned across Milestones M1 through M4 as defined in `PROJECT.md`:
    - **M1**: Project Infra & Database Schema
    - **M2**: Auth, User Profile & Economy APIs
    - **M3**: Core UI Pages & Navigation
    - **M4**: AI Chat Engine & Real-time SSE
    - **M5**: E2E Testing Verification & Hardening
- **Reference UI Export**: `C:\Users\User\OneDrive\Desktop\khuiai`
  - Directory contents: 26 subdirectories (e.g., `chatPage`, `chatStreak`, `creatorClub`, `gift-leaderboard`, `horoscope`, `khuiClub`, `events`, `th`, `en`, etc.) and 25 root files including `_manifest.json` (30,674 bytes).
  - Purpose: Visual reference and exported static assets for frontend components.

### 1.2 Tooling & Environment Verification
Executed verification commands on system environment:
- `node -v` -> Output: `v24.18.0`
- `cmd /c npm -v` -> Output: `11.16.0`
- `cmd /c npx tsx --version` -> Output: `tsx v4.23.1`

Node 24 native APIs available without external npm packages:
- `globalThis.fetch` (HTTP/1.1 and HTTP/2 client)
- `globalThis.ReadableStream` and `globalThis.TextDecoderStream` (Stream processing)
- `globalThis.EventTarget` & `globalThis.CustomEvent`

### 1.3 Breakdown of API Endpoints to Test (from `PROJECT.md`)
`PROJECT.md` lines 23–45 detail 18 API endpoints across 9 core domains:

| Domain | Method & Path | Request Payload / Params | Expected Response Contract |
|---|---|---|---|
| **Auth** | `POST /api/auth/register` | `{ email, password, name }` | `{ user: { id, email, name }, token: string }` |
| **Auth** | `POST /api/auth/login` | `{ email, password }` | `{ user: { id, email, name }, token: string }` |
| **Auth** | `GET /api/auth/me` | Header: `Authorization: Bearer <token>` | `{ user: { id, email, name } }` |
| **Users** | `GET /api/users/me` | Auth required | `{ user, streak_count: number, coins: number, tier: string }` |
| **Users** | `PUT /api/users/me` | `{ name?, avatar_url? }` | `{ user }` |
| **Characters** | `GET /api/characters` | Optional query params | `[ { id, name, personality, background, avatar_url, creator_id, is_public, chat_count } ]` |
| **Characters** | `GET /api/characters/:id` | Route param `:id` | `{ character }` (HTTP 404 if missing) |
| **Characters** | `POST /api/characters` | Auth required, `{ name, personality, background, avatar_url, is_public }` | `{ character }` (HTTP 201) |
| **Characters** | `PUT /api/characters/:id` | Auth required, `{ name?, personality?, background? }` | `{ character }` |
| **Characters** | `DELETE /api/characters/:id` | Auth required | `{ success: true }` |
| **Conversations** | `POST /api/conversations` | Auth required, `{ character_id }` | `{ conversation: { id, character_id, user_id, created_at } }` |
| **Messages** | `GET /api/conversations/:id/messages` | Auth required | `[ { id, role, content, created_at } ]` |
| **Messages (SSE)** | `POST /api/conversations/:id/messages` | Auth required, `{ content }` | `text/event-stream` Chunks: `data: {"content": "..."}\n\n` ending with `data: [DONE]\n\n` |
| **Check-in** | `GET /api/checkin/status` | Auth required | `{ checkedInToday: boolean, streakDay: number, nextCoins: number }` |
| **Check-in** | `POST /api/checkin` | Auth required | `{ success: true, coinsEarned: number, streakDay: number, totalCoins: number }` |
| **Missions** | `GET /api/missions` | Auth required | `[ { id, title, rewardCoins, isCompleted: boolean } ]` |
| **Missions** | `POST /api/missions/:id/complete` | Auth required | `{ success: true, coinsEarned: number }` |
| **Leaderboard** | `GET /api/leaderboard/gifts` | Public / Auth | `[ { rank: number, name, avatar_url, giftAmount: number, tier } ]` |
| **Horoscope** | `GET /api/horoscope/:sign` | Route param `:sign` (e.g. `aries`) | `{ sign, title, description, luckyNumber, luckyColor }` |
| **Coins** | `GET /api/coins/packages` | Public / Auth | `[ { id, coins: number, priceThb: number, bonus: number } ]` |
| **Coins** | `POST /api/coins/purchase` | Auth required, `{ packageId }` | `{ success: true, newBalance: number }` |

---

## 2. Logic Chain

1. **Observation**: `PROJECT.md` specifies Next.js App Router with 18 REST/SSE API routes operating against a SQLite DB via Prisma ORM.
2. **Observation**: Node v24.18.0 and `npx tsx v4.23.1` are verified as operational on the Windows environment.
3. **Logic Step**: Node v24 provides native `fetch` and stream decoders (`ReadableStream` & `TextDecoder`). `tsx` allows executing TypeScript test files directly without compilation steps or heavy framework overhead.
4. **Logic Step**: An opaque-box E2E test harness requires zero internal server code imports. It interacts exclusively via HTTP fetch requests against `http://localhost:3000` (or `process.env.TEST_BASE_URL`).
5. **Logic Step**: To test SSE streaming (`POST /api/conversations/:id/messages`), the E2E client must open a `fetch` connection, stream response body chunks, buffer line breaks (`\n\n`), parse `data: ...` payloads, and verify both token-by-token emission and DB persistence when retrieving `/api/conversations/:id/messages`.
6. **Logic Step**: Test suites should be structured modularly by domain (`01_auth.test.ts`, `02_economy.test.ts`, `03_characters.test.ts`, `04_chat_sse.test.ts`, `05_auxiliary.test.ts`) with automated lifecycle hooks (e.g. target server health-check before execution).

---

## 3. Caveats

- **Server Not Yet Implemented**: `khuiai-fullstack` currently contains `PROJECT.md`. The server codebase (App Router, Prisma schema, API handlers) will be created in M1–M4. E2E test scripts must be staged to run against the server once M1/M2/M4 land.
- **PowerShell Execution Policy on Windows**: Direct execution of `.ps1` wrapper scripts (like `npm` or `npx` in PowerShell) fails due to system execution policies. Running via `cmd /c npx tsx <file>` or `cmd /c npm test` bypasses this limitation cleanly.
- **SSE Stream Timeout Handling**: Real-time SSE fallback streaming or OpenAI proxying relies on network chunking. Test clients must configure read timeouts (e.g., 10s default) to prevent hangs if a stream fails to send `[DONE]`.

---

## 4. Conclusion & Recommended E2E Test Harness Architecture

### Recommended Architecture: Opaque-Box HTTP + Native SSE Test Harness
We recommend placing the E2E test suite under `tests/e2e/` inside `khuiai-fullstack` using **`vitest`** or **`tsx`** as the test runner.

#### Directory Layout
```
khuiai-fullstack/
└── tests/
    └── e2e/
        ├── helpers/
        │   ├── test-client.ts     # Wrapper around fetch with JWT session & SSE line parser
        │   └── test-fixtures.ts   # Synthetic test data generators (unique emails/characters)
        ├── 01_auth.test.ts        # Register, Login, Me verification
        ├── 02_users_economy.test.ts# Check-in streak, Missions, Coin package purchase
        ├── 03_characters.test.ts  # CRUD operations for AI characters
        ├── 04_chat_sse.test.ts    # Conversation creation, SSE streaming response, message history
        ├── 05_auxiliary.test.ts   # Leaderboard, Horoscope
        └── runner.ts              # Master E2E runner (or vitest test config)
```

#### Key Implementation Details for Test Harness:
1. **SSE Parser Helper (`tests/e2e/helpers/test-client.ts`)**:
   ```ts
   export async function readSSEStream(response: Response, onChunk: (data: string) => void): Promise<string> {
     const reader = response.body?.getReader();
     if (!reader) throw new Error("No response body stream");
     const decoder = new TextDecoder();
     let buffer = "";
     let fullText = "";

     while (true) {
       const { done, value } = await reader.read();
       if (done) break;
       buffer += decoder.decode(value, { stream: true });
       const lines = buffer.split("\n");
       buffer = lines.pop() || ""; // Keep incomplete tail line

       for (const line of lines) {
         const trimmed = line.trim();
         if (trimmed.startsWith("data: ")) {
           const payload = trimmed.slice(6);
           if (payload === "[DONE]") return fullText;
           try {
             const json = JSON.parse(payload);
             if (json.content) {
               fullText += json.content;
               onChunk(json.content);
             }
           } catch {
             // Handle raw string chunks if applicable
             fullText += payload;
             onChunk(payload);
           }
         }
       }
     }
     return fullText;
   }
   ```

2. **Package.json Integration (When M1 package.json is created)**:
   Add script: `"test:e2e": "cmd /c npx tsx tests/e2e/runner.ts"` or `"test:e2e": "vitest run tests/e2e"`

---

## 5. Verification Method

To verify the investigation findings and environment readiness independently:

1. **Verify Environment Capability**:
   Execute in terminal:
   ```cmd
   cmd /c npx tsx --version
   node -v
   ```
   *Expected result*: `tsx v4.23.1` and `v24.18.0` printed without error.

2. **Inspect Specification**:
   Read `C:\Users\User\OneDrive\Desktop\khuiai-fullstack\PROJECT.md` lines 23-45 to confirm API endpoint contracts.

3. **Verify Handoff Artifact**:
   Confirm existence of `C:\Users\User\OneDrive\Desktop\khuiai-fullstack\.agents\explorer_e2e_1\handoff.md`.
