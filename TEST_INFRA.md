# E2E Testing Infrastructure & Test Philosophy

## 1. Test Philosophy & Opaque-Box Architecture

The Khui AI platform E2E testing framework is designed around an **Opaque-Box Testing Architecture**. 

### Key Principles:
- **Zero Internal Access**: Tests do not import internal database clients, ORM models, internal server state, or React hooks directly. All verification is performed strictly by making HTTP requests to public REST and SSE streaming endpoints.
- **Protocol Fidelity**: All client interactions utilize native `fetch` requests (`TestClient`) and native Server-Sent Events stream parsers (`TestClient.readSSEStream`) over standard HTTP/1.1 or HTTP/2 transport.
- **Genuine Execution**: Tests verify authentic business logic, database state mutations, authentication flows, error handling, and authorization rules across the server. No hardcoded mock assertions or facade test results are permitted.
- **Environment Isolation**: The target application server URL is fully configurable via standard environment variables (`TEST_BASE_URL`), defaulting to `http://localhost:3000`.

---

## 2. Feature Inventory & Requirements Mapping

The test infrastructure maps directly to the system requirements (R1 through R5) and backend API contracts:

| Requirement Area | Feature Scope | Target API Endpoints Covered |
|------------------|---------------|------------------------------|
| **R1 — Core Platform & Layout** | i18n & Horoscope Services | `GET /api/horoscope/:sign` |
| **R2 — Auth, Users & Economy** | Authentication, Profile & Coins | `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`, `GET /api/users/me`, `PUT /api/users/me`, `GET /api/checkin/status`, `POST /api/checkin`, `GET /api/missions`, `POST /api/missions/:id/complete`, `GET /api/coins/packages`, `POST /api/coins/purchase` |
| **R3 — Character & Content Engine** | Character Management & Leaderboards | `GET /api/characters`, `GET /api/characters/:id`, `POST /api/characters`, `PUT /api/characters/:id`, `DELETE /api/characters/:id`, `GET /api/leaderboard/gifts`, `POST /api/characters/:id/gift` |
| **R4 — AI Chat Engine & SSE** | Streaming Chat & Persistence | `POST /api/conversations`, `GET /api/conversations/:id/messages`, `POST /api/conversations/:id/messages` (SSE Stream) |
| **R5 — E2E Testing & Hardening** | E2E Harness & Automated Verification | Full suite runner (`tests/runner.ts`), harness (`tests/helpers/test-runner.ts`), test client (`tests/helpers/test-client.ts`) |

---

## 3. 4-Tier Test Suite Design & Coverage Thresholds

The framework supports a 4-Tier verification design:

### Tier Structure:
- **Tier 1: Feature Coverage Suite (`tests/tier1-feature-coverage.test.ts`)**
  - Mandatory minimum threshold: **>= 5 test cases per feature area** (total >= 45 test cases across 9 feature areas).
  - Covers happy-path user flows, end-to-end multi-step interactions, state persistence, and API contract compliance.
  
  *Feature Areas Covered:*
  1. **Auth**: Register user 1, Register user 2, Login user 1, Verify `/api/auth/me`, Rejection of incorrect password.
  2. **Characters**: List public characters, Get character by ID, Create new character, Edit owned character, Delete owned character.
  3. **Chat SSE**: Create conversation, Get empty message history, Send message & parse SSE stream chunks, Verify SSE `[DONE]` marker, Verify message persistence.
  4. **User Profile**: Get `/api/users/me`, Update profile details, Verify default membership tier, Verify coins balance, Verify updated profile details.
  5. **Checkin/Streak**: Check status unperformed, Perform daily checkin, Verify coins reward, Check status performed, Verify streak increment.
  6. **Missions**: List available missions, Complete mission 1, Verify coins reward, Complete mission 2, Verify mission completion state.
  7. **Leaderboard**: Get weekly gift leaderboard, Validate rank fields, Post gift to character, Verify leaderboard update, Verify gift amount.
  8. **Horoscope**: Get horoscope for Aries, Get horoscope for Leo, Get horoscope for Pisces, Validate lucky fields, Verify all 12 zodiac sign structures.
  9. **Coins**: List coin packages, Purchase package 1 simulation, Purchase package 2 simulation, Verify balance update, Handle invalid package ID.

- **Tier 2: Boundary & Corner Case Suite (`tests/tier2-boundary-corner.test.ts`)**
  - Covers edge cases, input limits, malformed requests, unauthorized resource access, and idempotency checks.
  
  *Boundary Scenarios Covered:*
  - **Auth Boundaries**: Non-existent user login, missing email/password fields, malformed Bearer tokens, duplicate email registration.
  - **Character Boundaries**: Empty character name, personality length > 1000 characters, non-existent character 404, unauthorized delete by non-owner, private character access.
  - **Economy Boundaries**: Zero coins handling, negative purchase amounts, non-existent package IDs, same-day re-checkin rejection/idempotency.
  - **Horoscope Boundaries**: Invalid zodiac sign parameters (400/404), testing all 12 sign boundary names (Aries through Pisces).
  - **Chat Boundaries**: Empty message content rejection, conversation creation with non-existent character, unauthorized conversation access.

- **Tier 3 & Tier 4 (Extended Security, Performance & System Stress)**
  - Advanced integration tiers executed under full load or stage deployments.

---

## 4. Environment Configuration

Target server URL is configured via environment variable `TEST_BASE_URL`:

```bash
# Default (Local Development Server)
TEST_BASE_URL=http://localhost:3000

# Custom Target Server (e.g. Staging or Custom Port)
TEST_BASE_URL=http://localhost:8080
```

---

## 5. Execution Instructions

Run the full E2E test suite using Node.js / `npx tsx` or `npm test`:

### Using `npm test`:
```bash
npm test
```

### Using `npx tsx`:
```bash
# Command Prompt (cmd)
cmd /c npx tsx tests/runner.ts

# PowerShell
npx tsx tests/runner.ts
```

### With Custom Base URL:
```bash
# Windows Command Prompt
cmd /c "set TEST_BASE_URL=http://localhost:3000 && npx tsx tests/runner.ts"

# PowerShell
$env:TEST_BASE_URL="http://localhost:3000"; npx tsx tests/runner.ts
```
