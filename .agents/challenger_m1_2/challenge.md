# Milestone 1 Challenge Report: Frontend Infra & Build Integrity

**Challenger**: Challenger 2 (Milestone 1)  
**Working Directory**: `C:\Users\User\OneDrive\Desktop\khuiai-fullstack\.agents\challenger_m1_2`  
**Target Scope**: Next.js build integrity (`npm run build`), `public/` asset verification, and `src/lib/db.ts` Prisma singleton stress testing.  
**Date**: 2026-07-27  

---

## Challenge Summary

**Overall risk assessment**: **MEDIUM**

While `npm run build` succeeds and `src/lib/db.ts` demonstrates outstanding singleton resilience under stress, critical asset corruption issues were uncovered in `public/` where HTML pages are stored under `.svg` file extensions.

---

## Empirical Verification Results

### 1. Build Integrity (`npm run build`)
- **Command Executed**: `cmd /c npm run build` (Next.js 14.2.35)
- **Status**: **PASSED** (Static page generation 4/4 completed successfully)
- **Routes Generated**:
  - `/` (2.55 kB, First Load JS: 89.8 kB)
  - `/_not-found` (873 B, First Load JS: 88.1 kB)
  - First Load JS Shared: 87.2 kB
- **Artifacts Verified**: `.next/BUILD_ID`, `.next/server/`, `.next/static/`, `routes-manifest.json`, `build-manifest.json`.
- **Observed Warning / Failure Mode**: Build output logs multiple network connection timeouts (`connect ETIMEDOUT 142.250.204.163:443`) when `next/font/google` attempts to fetch font files from `fonts.gstatic.com`. While build falls back gracefully and succeeds, builds in restricted or offline CI environments will experience network retry delays (~30s).

### 2. Public Asset Verification (`public/`)
- **Total Files Scanned**: 114 assets in `public/`
- **0-Byte Empty Files**: 0 found (all files non-empty)
- **`src/` Code References**: 2 asset paths explicitly referenced in source code — 100% resolution rate.
- **Critical Asset Corruption Identified**:
  - `public/-face.svg` (153.3 KB) is NOT an SVG. It is a full HTML page document (`<!DOCTYPE html><html lang="th"...>`) incorrectly named as `.svg`.
  - `public/-heart.svg` (153.3 KB) is NOT an SVG. It is also a full HTML page document saved as `.svg`.
  - Filenames starting with leading hyphens (`-face.svg`, `-heart.svg`) and underscores (`_manifest.json`) present naming standard violations and path confusion risks.

### 3. Prisma Singleton Stress Test (`src/lib/db.ts`)
- **Test Suite Executed**: `.agents/challenger_m1_2/test_prisma.ts`
- **Singleton Identity Check**: `db === prisma === globalThis.prisma` -> **TRUE**
- **Hot-Module Reload (HMR) Re-Import Simulation**: 50 consecutive re-import cycles -> **0 Mismatches** (100% singleton retention)
- **Parallel Query Stress Harness**: 500 parallel queries (10 bursts × 50 concurrent requests)
  - Successful Queries: **500 / 500** (100% success rate)
  - Execution Time: **294 ms** (1,700 req/sec throughput)
  - Connection Leaks / Timeouts / SQLite Locks: **0 detected**
- **Production Mode (`NODE_ENV=production`) Verification**: Passed.

---

## Detailed Challenges & Vulnerabilities Found

### [High Risk] Challenge 1: Corrupted / HTML-in-SVG Assets in `public/`
- **Assumption Challenged**: All `.svg` files in `public/` are valid vector graphics.
- **Attack / Failure Scenario**: Any UI component attempting to render `/-face.svg` or `/-heart.svg` via `<img src="/-face.svg" />` or inline SVG loaders will fail to display graphics, cause console network errors, or attempt to parse 153KB of HTML text as XML, leading to broken UI visuals.
- **Blast Radius**: User interface visual corruption or broken asset loading for character/face/heart badges.
- **Mitigation**: Replace `public/-face.svg` and `public/-heart.svg` with actual valid SVG vector files, and rename files to remove leading hyphens.

### [Medium Risk] Challenge 2: Font Fetch Timeout in Air-Gapped / Restricted CI Environments
- **Assumption Challenged**: Build process always has unrestricted outbound HTTPS internet access to `fonts.gstatic.com`.
- **Attack / Failure Scenario**: In offline, containerized, or firewalled CI/CD pipelines, Google Font fetch attempts trigger repeated 30-second retries per font, inflating build times or causing CI pipeline timeouts.
- **Blast Radius**: CI/CD build slowness or failure on network-isolated build agents.
- **Mitigation**: Self-host web fonts under `public/fonts/` or configure local fallback fonts in `next.config.mjs` / CSS.

---

## Verification Reproducibility

1. **Verify Build**:
   ```cmd
   cmd /c npm run build
   ```
2. **Verify Public Assets**:
   ```cmd
   cmd /c node .agents/challenger_m1_2/verify_assets.js
   ```
3. **Verify Prisma Stress Test**:
   ```cmd
   cmd /c npx tsx .agents/challenger_m1_2/test_prisma.ts
   ```
