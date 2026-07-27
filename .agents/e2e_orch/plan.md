# E2E Testing Orchestration Plan

## 1. Objectives
Build an opaque-box E2E testing framework and comprehensive test suite for Khui AI based on requirements R1-R5:
- Tier 1: Feature Coverage (>=5 test cases per feature for 9 feature areas)
- Tier 2: Boundary & Corner Cases (invalid credentials, missing fields, token verification failures, 0 coins, max length inputs, 12 zodiac sign boundaries, etc.)
- Tier 3: Cross-Feature Combinations (Signup -> Checkin -> Coins -> Character Creation -> Conversation -> SSE Chat)
- Tier 4: Real-World Application Scenarios (Full E2E user journeys)

## 2. Infrastructure & Layout
- Test runner: `tests/runner.ts` (executable via node/tsx/npm)
- Test files:
  - `tests/tier1-feature-coverage.test.ts`
  - `tests/tier2-boundary-corner.test.ts`
  - `tests/tier3-cross-feature.test.ts`
  - `tests/tier4-real-world.test.ts`
  - `tests/helpers/api-client.ts` (HTTP + SSE parser)
- Artifacts at root:
  - `TEST_INFRA.md`
  - `TEST_READY.md`

## 3. Subagent Execution Strategy
- Step 1: Dispatch Explorer (`teamwork_preview_explorer`) to inspect repo setup, dependencies, API contracts.
- Step 2: Dispatch Worker (`teamwork_preview_worker`) to implement test runner infrastructure, helper client, Tier 1 & Tier 2 tests, and draft `TEST_INFRA.md`.
- Step 3: Dispatch Worker (`teamwork_preview_worker`) to implement Tier 3 & Tier 4 tests, publish `TEST_READY.md`.
- Step 4: Dispatch Challenger/Reviewer to run test suite and verify coverage against requirements.
