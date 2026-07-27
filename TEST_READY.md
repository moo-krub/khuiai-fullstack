# E2E Test Suite Ready

The end-to-end (E2E) testing framework for Khui AI is fully implemented, configured, and ready for continuous integration and automated verification.

---

## 1. Test Runner Invocation Commands

Run the full 4-tier E2E test suite using Node.js / `npx tsx` or `npm test`:

### Standard Invocation (npm script):
```bash
npm test
```

### Direct TSX Invocation (Windows Command Prompt):
```bash
cmd /c npx tsx tests/runner.ts
```

### Direct TSX Invocation (PowerShell / Bash):
```bash
npx tsx tests/runner.ts
```

### Custom Target Base URL:
```bash
# Command Prompt (cmd)
cmd /c "set TEST_BASE_URL=http://localhost:3000 && npx tsx tests/runner.ts"

# PowerShell
$env:TEST_BASE_URL="http://localhost:3000"; npx tsx tests/runner.ts
```

---

## 2. Test Coverage Table & Tier Summary

| Tier | Suite Name | File Location | Test Count | Scope & Feature Checklist |
|------|------------|---------------|------------|---------------------------|
| **Tier 1** | Feature Coverage | `tests/tier1-feature-coverage.test.ts` | 45 | Comprehensive coverage across 9 feature areas (5 tests per area): Auth, Characters, Chat SSE, User Profile, Checkin/Streak, Missions, Leaderboard, Horoscope, and Coins. |
| **Tier 2** | Boundary & Corner | `tests/tier2-boundary-corner.test.ts` | 20 | Edge cases, malformed payloads, validation rules, unauthorized access rejections, and idempotency checks across 5 boundary domains. |
| **Tier 3** | Cross-Feature Workflows | `tests/tier3-cross-feature.test.ts` | 19 | Cross-domain multi-step workflows combining state, data flow, and control flow across 4 core application workflows. |
| **Tier 4** | Real-World Application Scenarios | `tests/tier4-real-world.test.ts` | 24 | Complete end-to-end user journeys mirroring realistic user interactions across 4 multi-turn scenarios. |
| **TOTAL** | **Full E2E Test Suite** | `tests/runner.ts` | **108** | **Complete opaque-box test coverage for Khui AI Platform.** |

### Detailed Tier Feature Checklists

#### Tier 1: Feature Coverage (45 Tests)
- [x] **Auth**: Registration, Login, Auth Me verification, Password failure rejection.
- [x] **Characters**: Public character list, Get details by ID, Create character, Edit owned character, Delete owned character.
- [x] **Chat SSE**: Create conversation, Fetch message history, Send message & parse SSE stream, Verify `[DONE]` marker, Message persistence.
- [x] **User Profile**: Profile retrieval, Update profile name/avatar, Verify membership tier, Check non-negative coin balance, Profile update persistence.
- [x] **Checkin / Streak**: Unperformed status check, Perform daily checkin, Verify coin credit, Performed status check, Streak count increment.
- [x] **Missions**: Mission catalog lookup, Complete mission 1, Coin credit verification, Complete mission 2, Completion state check.
- [x] **Leaderboard**: Gift leaderboard lookup, Validate item rank structure, Post gift to character, Verify ranking update, Validate gift total amount.
- [x] **Horoscope**: Aries forecast, Leo forecast, Pisces forecast, Validate lucky fields, Check all 12 zodiac sign parameters.
- [x] **Coins**: Coin packages catalog, Simulate purchase package 1, Simulate purchase package 2, Coin balance update check, Invalid package ID error handling.

#### Tier 2: Boundary & Corner Cases (20 Tests)
- [x] **Auth Boundaries**: Non-existent user login, missing email/password fields, malformed Bearer tokens, duplicate email registration.
- [x] **Character Boundaries**: Empty character name, personality exceeding 1000 chars, non-existent character 404, unauthorized delete, private character access limit.
- [x] **Economy & Coins Boundaries**: 0 coins balance handling, negative/invalid purchase amounts, non-existent package purchase, same-day re-checkin idempotency.
- [x] **Horoscope Boundaries**: Invalid zodiac sign name rejection, test all 12 valid zodiac sign name parameters.
- [x] **Chat Boundaries**: Empty message payload rejection, non-existent character conversation creation, unauthorized conversation history access.

#### Tier 3: Cross-Feature Workflows (19 Tests)
- [x] **Workflow 1**: User Signup -> Daily Checkin -> Coin Credit Verification -> Character Creation -> Conversation Init -> SSE Message Streaming.
- [x] **Workflow 2**: Character Creation -> Gift Sending -> Leaderboard Ranking Update -> Character Owner Profile Check.
- [x] **Workflow 3**: User Onboarding -> Mission List Inspection -> Mission Completion -> Coin Balance Update -> Coin Package Purchase Simulation.
- [x] **Workflow 4**: User Authentication -> Profile Update -> Daily Horoscope Lookup -> Daily Checkin Streak Check.

#### Tier 4: Real-World Application Scenarios (24 Tests)
- [x] **Journey 1**: New User Onboarding & First Chat (Signup -> Login -> Verify Auth Me -> Update Profile -> Discover Characters -> Start Chat -> Stream SSE response -> Retrieve Chat History).
- [x] **Journey 2**: Creator & Economy Journey (Login -> Create Custom AI Character -> Verify Character listed in Discover -> Send Gifts -> Check Leaderboard -> Visit Coin Shop -> Purchase Package Simulation).
- [x] **Journey 3**: Daily Active User Journey (Login -> Check Daily Horoscope for Zodiac Sign -> Perform Daily Checkin -> Verify Coin Credit & Streak -> Complete Daily Mission -> Start Multi-Turn Chat Session).
- [x] **Journey 4**: Multi-User Interaction Journey (User A creates character -> User B discovers character & starts conversation -> User B streams message -> User B sends gift to User A's character -> Verify Leaderboard reflects User B's gift).

---

## 3. Verification Instructions & Expected Exit Status

1. Ensure the Khui AI application server is active on `TEST_BASE_URL` (default: `http://localhost:3000`).
2. Run the test runner command:
   ```bash
   cmd /c npx tsx tests/runner.ts
   ```
3. **Expected Exit Status**: Exit code `0` when all 108 test cases pass successfully.
