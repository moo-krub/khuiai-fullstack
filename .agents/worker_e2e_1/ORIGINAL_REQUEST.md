## 2026-07-27T06:45:45Z
You are Worker for the E2E Testing Track of Khui AI.
Your working directory is C:\Users\User\OneDrive\Desktop\khuiai-fullstack\.agents\worker_e2e_1.
Project root is C:\Users\User\OneDrive\Desktop\khuiai-fullstack.

MANDATORY INTEGRITY WARNING:
DO NOT CHEAT. All implementations must be genuine. DO NOT hardcode test results, create dummy/facade implementations, or circumvent the intended task. A Forensic Auditor will independently verify your work. Integrity violations WILL be detected and your work WILL be rejected.

Objectives & Instructions:
1. Create the test runner infrastructure under `C:\Users\User\OneDrive\Desktop\khuiai-fullstack\tests\`:
   - `tests/helpers/test-client.ts`: Opaque-box HTTP test client using native Node fetch supporting Bearer tokens, JSON APIs, and `readSSEStream(response, onChunk)` helper for SSE streams.
   - `tests/helpers/test-runner.ts`: Lightweight, self-contained TypeScript test runner harness supporting test registration, suite grouping, assertions (assertOk, assertEquals, assertDeepEquals, assertThrows, assertStatus), pass/fail counting, execution time tracking, and CLI formatting.
   - `tests/runner.ts`: Main executable test runner entrypoint that imports and runs all test suites.

2. Create Tier 1 Test Cases (`tests/tier1-feature-coverage.test.ts`):
   - Auth (>=5 tests: Register user 1, Register user 2, Login user 1, Verify /api/auth/me token, Login with incorrect password rejection)
   - Characters (>=5 tests: List public characters, Get character by ID, Create new character, Edit owned character, Delete owned character)
   - Chat SSE (>=5 tests: Create conversation, Get empty message history, Send message & parse SSE stream chunks, Verify SSE stream ends with [DONE], Verify message persisted in history)
   - User Profile (>=5 tests: Get /api/users/me profile, Update profile name/avatar, Verify membership tier default, Verify coins balance field, Verify updated profile details)
   - Checkin/Streak (>=5 tests: Get checkin status unperformed, Perform daily checkin, Verify coins earned, Get checkin status performed, Verify streak count increment)
   - Missions (>=5 tests: Get available missions list, Complete mission 1, Verify coins reward, Complete mission 2, Verify mission completion state)
   - Leaderboard (>=5 tests: Get weekly gift leaderboard, Validate rank fields, Post gift to character, Verify leaderboard update, Verify gift amount)
   - Horoscope (>=5 tests: Get horoscope for Aries, Get horoscope for Leo, Get horoscope for Pisces, Validate lucky fields, Verify all 12 zodiac signs return valid structure)
   - Coins (>=5 tests: Get coin packages list, Purchase coin package 1 simulation, Purchase package 2 simulation, Verify updated balance, Invalid package purchase handling)

3. Create Tier 2 Test Cases (`tests/tier2-boundary-corner.test.ts`):
   - Auth boundaries (invalid credentials, missing fields, malformed Bearer token, duplicate email registration)
   - Character boundaries (empty name rejection, max length personality > 1000 chars, non-existent character ID 404, unauthorized delete by non-owner, private character access)
   - Economy & Coins boundaries (0 coins balance check, negative coin amounts, non-existent package ID purchase, re-checkin same day rejection/idempotency)
   - Horoscope boundaries (invalid sign parameter 400/404, test all 12 sign boundary names: aries, taurus, gemini, cancer, leo, virgo, libra, scorpio, sagittarius, capricorn, aquarius, pisces)
   - Chat boundaries (empty message content, conversation with invalid character ID 404, unauthorized access to another user's conversation)

4. Create `TEST_INFRA.md` at project root `C:\Users\User\OneDrive\Desktop\khuiai-fullstack\TEST_INFRA.md` containing:
   - Test Philosophy & Opaque-Box Architecture
   - Feature Inventory & Requirements Mapping (R1 through R5)
   - 4-Tier Test Suite Design & Coverage Thresholds (>=5 test cases per feature)
   - Execution command instructions (`cmd /c npx tsx tests/runner.ts` or `npm test`)
   - Target server URL configuration via environment variables (`TEST_BASE_URL` defaulting to `http://localhost:3000`)

Deliverable:
Write your report and file manifest to `C:\Users\User\OneDrive\Desktop\khuiai-fullstack\.agents\worker_e2e_1\handoff.md` and send a message back to parent when complete.
