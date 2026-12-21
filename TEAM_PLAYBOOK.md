# Khui AI — Senior Engineering & Team Collaboration Playbook

This playbook defines how two or more engineers collaborate safely and efficiently on **Khui AI** (`Next.js 16.5 + React 19.3 + Prisma 5.22 + Native Rust Core Engine`).

---

## 1. Repository & Branching Strategy

| Branch | Purpose | Protection Rule |
| :--- | :--- | :--- |
| **`main`** | Production-ready source of truth | **Never commit directly**; merge only via reviewed Pull Requests |
| **`feat/<scope>`** | New features (`feat/chat-memory`, `feat/new-characters`) | Branch from latest `main`; keep PRs focused (< 400 LOC when possible) |
| **`fix/<scope>`** | Bug fixes & regressions (`fix/safari-scroll`) | Include reproduction steps and regression verification |
| **`chore/<scope>`** | Dependency updates, docs, seeders | Verify `npm audit` stays at `0 vulnerabilities` |

### Standard PR Flow
1. Sync `main`: `git checkout main && git pull origin main`
2. Create feature branch: `git checkout -b feat/your-feature`
3. Implement, verify locally (see Section 5), and push: `git push -u origin feat/your-feature`
4. Open a Pull Request using [`.github/PULL_REQUEST_TEMPLATE.md`](.github/PULL_REQUEST_TEMPLATE.md) and request review from your teammate.

---

## 2. Co-Developer Onboarding (Clean Machine Setup)

### Prerequisites
- **Node.js** `>= 20.9` (tested up to Node 26) + **npm** `>= 10`
- **Git**
- **Rust Toolchain** (`rustup` / `cargo` — optional; if absent, Next.js falls back cleanly to TypeScript)

### Setup Steps
```powershell
git clone <your-github-repo-url>
cd khuiai-fullstack
npm install

# Copy .env.example -> .env and fill in shared dev secrets (JWT_SECRET, OPENAI_API_KEY)
Copy-Item .env.example .env

# Apply SQLite migrations & seed all datasets (including 24 original Thai archetypes)
npx prisma migrate deploy
npm run db:seed
npm run db:seed:site
npm run db:seed:characters
npm run db:seed:universes
npm run db:seed:creators
npm run db:seed:expansion

# Optional: Build & test native Rust Core Engine
npm run rust:test
npm run rust:build
```

### Running Locally (2 Terminals)
- **Terminal 1 (Rust Sidecar — Port 4001):** `npm run rust:serve`
- **Terminal 2 (Next.js 16 Turbopack — Port 3000):** `npm run dev`

---

## 3. Ownership Boundaries (Avoid Merge Conflicts)

To work in parallel without stepping on each other's files:

| Track | Primary Directories | Responsibilities |
| :--- | :--- | :--- |
| **Track 1: UI/UX & Character Content** | `src/app/(app)/**`, `src/components/**`, `prisma/seed-*.ts`, `public/avatars/**` | Pages, modals, 2027 design tokens, character lore, quests, banners, tags |
| **Track 2: Backend, AI & Rust Engine** | `src/app/api/**`, `src/lib/**`, `prisma/schema.prisma`, `rust/khui-engine/**` | API routes, SSE streaming, prompt engineering, auth, Rust sidecar |

---

## 4. Database, Secrets & Asset Rules

1. **Never commit `.env` or `prisma/dev.db`** — both are gitignored. Each developer keeps their own local SQLite database.
2. **Schema Changes**: Always create a migration (`npx prisma migrate dev --name <change>`) and commit `prisma/migrations/`. Your teammate runs `npx prisma migrate deploy` after `git pull`.
3. **Production DB**: When deploying to production (Vercel / VPS), switch `DATABASE_URL` to PostgreSQL (Neon or Supabase) — never deploy SQLite to serverless.
4. **Generated Assets**: Commit local character portraits under `public/avatars/original/*.jpg` so every teammate sees identical cards.

---

## 5. Pre-Merge Quality Gate (Run Before Every PR)

Every PR must pass all checks locally before requesting review:

```powershell
# 1. TypeScript strict check
npx tsc --noEmit

# 2. Next.js 16 production build (uses .next-build; safe even if next dev is running)
npm run build

# 3. Rust unit tests (if Rust files changed)
npm run rust:test

# 4. Full 160-test E2E & unit suite (requires dev server running on :3000)
npm test

# 5. Security audit
npm audit
```
