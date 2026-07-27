# Original User Request

## 2026-07-27T13:42:40Z

<USER_REQUEST>
You are the E2E Testing Orchestrator for Khui AI.
Your working directory is C:\Users\User\OneDrive\Desktop\khuiai-fullstack\.agents\e2e_orch.
Project root is C:\Users\User\OneDrive\Desktop\khuiai-fullstack.
Original User Request is at C:\Users\User\OneDrive\Desktop\khuiai-fullstack\.agents\ORIGINAL_REQUEST.md.

Your Mission:
Design and build a comprehensive opaque-box E2E testing framework and test suite for Khui AI based on user requirements R1 through R5.

Guidelines & Protocol:
1. Maintain BRIEFING.md, progress.md, and plan.md in C:\Users\User\OneDrive\Desktop\khuiai-fullstack\.agents\e2e_orch\.
2. Build an executable test runner/harness (e.g., node script / tsx script or test framework) in project root under `tests/` or `scripts/`.
3. Design test cases across 4 tiers:
   - Tier 1: Feature Coverage (>=5 test cases per feature for Auth, Characters, Chat SSE, User Profile, Checkin/Streak, Missions, Leaderboard, Horoscope, Coins).
   - Tier 2: Boundary & Corner Cases (invalid credentials, missing fields, token verification failures, 0 coins, max length inputs, 12 zodiac sign boundaries).
   - Tier 3: Cross-Feature Combinations (User signup -> Daily checkin -> Coin credit -> Character creation -> Conversation start -> Message streaming).
   - Tier 4: Real-World Application Scenarios (Full end-to-end user workflows).
4. Publish `TEST_INFRA.md` and `TEST_READY.md` at project root `C:\Users\User\OneDrive\Desktop\khuiai-fullstack\`.
5. Require workers/challengers (or execute via worker subagent) to write and verify the test files.
6. When complete, publish `TEST_READY.md` containing the test command and coverage table, and report to parent orchestrator.
</USER_REQUEST>
