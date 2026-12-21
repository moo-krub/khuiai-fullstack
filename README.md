# Khui AI — Thai AI Character Chat & Roleplay Platform

<div align="center">

[![Next.js 16](https://img.shields.io/badge/Next.js-16.5.3%20Turbopack-black?style=for-the-badge&logo=next.js&logoColor=white)](https://nextjs.org/)
[![React 19](https://img.shields.io/badge/React-19.3.1-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Rust Engine](https://img.shields.io/badge/Rust-Native%20Sidecar-CE422B?style=for-the-badge&logo=rust&logoColor=white)](rust/khui-engine/)
[![TailwindCSS](https://img.shields.io/badge/TailwindCSS-3.4-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white)](https://tailwindcss.com/)
[![Prisma](https://img.shields.io/badge/Prisma-5.22-2D3748?style=for-the-badge&logo=prisma&logoColor=white)](https://www.prisma.io/)
[![Security](https://img.shields.io/badge/npm%20audit-0%20Vulnerabilities-brightgreen?style=for-the-badge)](package.json)
[![Tests](https://img.shields.io/badge/Tests-160%2F160%20Passed-success?style=for-the-badge&logo=jest&logoColor=white)](tests/)
[![License](https://img.shields.io/badge/License-MIT-blue?style=for-the-badge)](LICENSE)

**Full-stack, real-time AI Character Roleplay & Social Platform engineered with Next.js 16.5 (App Router + Turbopack), React 19.3, Server-Sent Events (SSE), Prisma ORM, and a zero-dependency Native Rust Core Engine.**

[Explore Features](#-key-features) • [System Architecture](#-system-architecture) • [App Screenshots](#-visual-walkthrough--screenshots) • [Getting Started](#-getting-started--quickstart) • [Database & Seeding](#-database-schema--seeding) • [Deployment](#-production-deployment)

</div>

---

## 📖 Executive Summary

**Khui AI** (คุย AI) is an enterprise-grade AI character interaction and roleplay platform built from the ground up to deliver responsive, immersive, and culturally nuanced conversations in Thai and 9 other languages. 

Equipped with **1,476+ curated characters**, dynamic relationship progression meters, virtual gift leaderboards, creator economy tools, shared multi-character universes, token sliding window context management, and a custom roleplay markup parser, Khui AI provides a complete end-to-end framework for next-generation conversational entertainment.

---

## ⚡ Key Features & Benchmarks

| Metric / Dimension | Production Capability | Technical Implementation |
| :--- | :--- | :--- |
| **🦀 Rust Core Engine** | **110k–157k ops/s** | Zero-dependency native Rust HTTP sidecar (`127.0.0.1:4001`) for Roleplay AST & Affinity Scoring with automatic TS fallback |
| **🎨 2027 Design System** | **Warm Obsidian + Ember** | Theme-aware Dark/Light glassmorphic UI, live search (`/`), 7-facet Tag Explorer (`90` tags), Safe Mode (`18+` filter) |
| **🃏 Dream Collection** | **R / SR / SSR Quests** | Collectible mission cards (`/collections`), blurred locked previews, My Persona switcher & live multi-axis meters |
| **⚡ Streaming Latency** | **< 350ms TTFT** | Server-Sent Events (SSE) streaming with realistic Thai fallback generator |
| **🌐 Localization** | **10 Languages** | `/{locale}` subtrees with native dictionary fallback, hreflang & sitemap |
| **🗃️ Database Tables** | **26 Prisma Models** | SQLite (development) & PostgreSQL / CockroachDB (production) |
| **🧪 Automated Tests** | **160/160 + 9 Rust** | Full E2E Playwright/API integration + unit suites + Rust `cargo test` (`0` npm vulnerabilities) |
| **💬 Roleplay AST Parser** | **3 Visual States** | Real-time rendering of `*narrations*`, `"dialogues"`, and `[💭 thoughts]` |
| **📈 Relationship State** | **Dynamic Meters** | Conversation-level Romance and Intimacy meters with tier progression |
| **🛡️ Trust & Safety** | **15 Categories** | Comprehensive UGC reporting workflow & 18+ adult content gating |

---

## 🏗️ System Architecture

```mermaid
flowchart TD
    subgraph Client["Client Tier (Browser / Mobile PWA)"]
        UI["Next.js 14 Client Components\n(Tailwind CSS + Lucide Icons)"]
        StreamConsumer["SSE EventSource Stream Consumer\n(chat-stream.ts)"]
        AudioEngine["Web Speech API Audio Synthesizer\n(speech.ts)"]
    end

    subgraph Edge["Routing & Middleware Layer"]
        AppRouter["Next.js App Router (10 Locales)\n(app/[locale]/...)"]
        AuthMiddleware["JWT Token Versioning & Auth Guard\n(auth.ts)"]
        RateLimiter["In-Memory Sliding Window Rate Limiter\n(rate-limit.ts)"]
    end

    subgraph Service["Backend Services & Orchestration"]
        ContextManager["AI Context Sliding Window\n(verify-ai-context.mjs)"]
        RPParser["Roleplay Markup AST Engine\n(rp-markup.ts)"]
        EconomyEngine["Virtual Economy & Coin Ledger\n(Missions, Check-in, Gifts)"]
        Moderation["Report & Moderation Pipeline\n(15 Taxonomies)"]
    end

    subgraph Rust["Native Rust Sidecar (127.0.0.1:4001)"]
        RustServer["khui-engine (Zero-Dep Rust)"]
        RustAffinity["Thai/EN Affinity & Mood Scorer"]
        RustParser["UTF-8 Roleplay AST Engine"]
    end

    subgraph Data["Persistence & Providers"]
        PrismaORM["Prisma 5.22 Client ORM"]
        Database[("SQLite / PostgreSQL\n(26 Core Models)")]
        AIProvider["OpenAI / OpenRouter / Groq / Ollama\n(Multi-Provider SSE Stream)"]
    end

    UI --> AppRouter
    StreamConsumer --> Edge
    AppRouter --> AuthMiddleware --> RateLimiter
    RateLimiter --> Service

    Service --> ContextManager
    Service --> RPParser
    Service --> EconomyEngine
    Service --> Moderation
    Service -.->|"250ms timeout + TS fallback"| RustServer
    RustServer --> RustAffinity
    RustServer --> RustParser

    ContextManager --> AIProvider
    AIProvider -.->|SSE Delta Chunks| StreamConsumer
    Service --> PrismaORM --> Database
```

---

## 🖼️ Visual Walkthrough & Screenshots

### 1. Landing & Discovery Engine
| Landing Page (Bilingual / 10 Locales) | Explore & Character Discovery |
| :---: | :---: |
| ![Landing Page](docs/screens/01-landing-th.png) | ![Discover Characters](docs/screens/04-discover.png) |

---

### 2. Character Detail & Interactive Roleplay
| Deep Character Profile & Quests | Real-Time SSE Chat Streaming |
| :---: | :---: |
| ![Character Detail](docs/screens/05-detail-about.png) | ![Chat Streaming](docs/screens/12-chat-reply.png) |

---

### 3. Relationship Dynamics & Model Selector
| Relationship Meters & AI Model Switching | UGC Creator Studio & 18+ Toggle |
| :---: | :---: |
| ![Relationship Panel](docs/screens/14-panel-models.png) | ![Creator Studio](docs/screens/18-creator-adult.png) |

---

### 4. Moderation, Preferences & Mobile Experience
| 15-Category UGC Reporting Dialog | Mobile Responsive Layout |
| :---: | :---: |
| ![Report Dialog](docs/screens/09-report-dialog.png) | ![Mobile Layout](docs/screens/24-mobile-discover.png) |

> 📷 All 24 high-resolution screenshot artifacts can be programmatically regenerated using `node scripts/demo-capture.mjs`.

---

## 📦 Project Structure

```text
khuiai-fullstack/
├── .github/                      # GitHub Workflows & Automation
│   ├── workflows/ci.yml          # Automated CI: Typecheck, Build, E2E & Stress Tests
│   ├── ISSUE_TEMPLATE/           # Structured Bug & Feature Templates
│   └── PULL_REQUEST_TEMPLATE.md  # Standardized Pre-Flight PR Checklist
│
├── prisma/                       # Database Schema & Multi-Stage Seeders
│   ├── schema.prisma             # 26 Database Models (Users, Characters, Economy)
│   ├── seed.ts                   # Core Platform Seeder (Missions, Banners, Badges)
│   ├── seed-site.ts              # Static Site Data & Horoscope Feeds
│   ├── seed-characters.ts        # 1,476 Character Personas Ingestion
│   ├── seed-universes.ts         # Shared World & Universe Ingestion
│   └── seed-creators.ts          # Creator Profiles & Follower Growth Data
│
├── src/                          # Next.js 14 App Router Source Code
│   ├── app/                      # Routes, API Endpoints & Layouts
│   │   ├── [locale]/             # 10-Language Localized Application Shell
│   │   │   ├── discover/         # Character Exploration Hub
│   │   │   ├── chat/[id]/        # Real-Time Roleplay Conversation Interface
│   │   │   ├── creator/          # Character Creation & Persona Builder
│   │   │   ├── universe/         # Shared Multi-Character Worlds
│   │   │   ├── leaderboard/      # Gift & Activity Leaderboards
│   │   │   └── horoscope/        # Daily Zodiac Horoscope Feed
│   │   ├── api/                  # 37 REST & Streaming Endpoints
│   │   │   ├── auth/             # Register, Login, Session & Revocation
│   │   │   ├── characters/       # CRUD, Likes, Bookmarks, Comments & Quests
│   │   │   ├── conversations/    # Real-Time SSE Chat Streaming Engine
│   │   │   ├── checkin/          # Daily Streak & Reward Calculation
│   │   │   ├── missions/         # Platform Gamification Missions
│   │   │   ├── reports/          # UGC Moderation & Safety Pipeline
│   │   │   └── upload/           # Media & Avatar Processing
│   │   ├── layout.tsx            # Root HTML & Theme Provider
│   │   └── page.tsx              # Unauthenticated Global Landing Page
│   │
│   ├── components/               # Modular UI Component Library
│   │   ├── chat/                 # Message Actions, Relationship Panel & RP Markup
│   │   ├── creator/              # Persona Forms, Live Preview & Image Uploader
│   │   ├── character-card.tsx    # Card with Dynamic Badges & Stats
│   │   ├── character-detail-dialog.tsx # Modal with Multi-Tab Metadata
│   │   ├── sidebar.tsx           # Collapsible Navigation & Chat History
│   │   └── report-dialog.tsx     # 15-Category Safety Modal
│   │
│   └── lib/                      # Core Business Logic & Infrastructure
│       ├── ai-models.ts          # Server-Side Model Whitelist Configuration
│       ├── auth.ts               # JWT Helper with Token Versioning
│       ├── chat-stream.ts        # Client SSE Stream Reader & State Controller
│       ├── db.ts                 # Prisma Client Singleton
│       ├── i18n.ts               # Multi-Language Translation Dictionaries
│       ├── rate-limit.ts         # In-Memory Token Bucket Rate Limiter
│       ├── reports.ts            # Report Taxonomies & Validation
│       ├── rp-markup.ts          # Roleplay Syntax AST Parser
│       └── speech.ts             # Web Speech Synthesis Voice Wrapper
│
├── docs/                         # Architecture, Operations & Screenshots
│   ├── ARCHITECTURE.md           # Deep System Specification & State Machines
│   ├── DEPLOYMENT.md             # Production Vercel / Docker / VPS Runbook
│   └── screens/                  # 24 High-Resolution Platform Screenshots
│
├── scripts/                      # Automated Verification & Ingestion Scripts
│   ├── demo-capture.mjs          # Playwright Automated UI Screenshot Pipeline
│   ├── verify-ai-context.mjs     # Prompt Engineering & Sliding Window Validator
│   ├── verify-rate-limit.mjs     # Concurrency & Rate Limiting Test Suite
│   └── stress-economy.mjs        # Virtual Economy Race-Condition Stress Suite
│
├── tests/                        # Automated Test Suites
└── package.json                  # Dependencies & Execution Scripts
```

---

## 🛠️ Tech Stack & Dependencies

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Framework** | Next.js 14.2 (App Router) | React Server Components, Streaming SSR, API Routes |
| **Language** | TypeScript 5.4 | Strict Type Safety & Data Models |
| **Styling** | Tailwind CSS 3.4 + PostCSS | Glassmorphic Dark/Light Themes, Mobile-First Design |
| **ORM / Data** | Prisma 5.12 + SQLite / PostgreSQL | Type-safe queries, relational integrity, migrations |
| **Real-time** | Server-Sent Events (SSE) | Sub-second AI response streaming without WebSocket overhead |
| **AI Ingestion** | OpenAI-Compatible Protocol | Compatible with OpenAI, OpenRouter, Groq, Ollama, vLLM |
| **Security** | bcryptjs + JWT + Token Versioning | Instant session revocation & secure password storage |
| **Icons** | Lucide React | Lightweight, consistent iconography |

---

## 💻 Getting Started & Quickstart

### Prerequisites
- **Node.js** `>= 20.9.x` (Recommended: Node 22 / 24)
- **npm** `>= 10.x` or **Bun** `>= 1.1.x`
- **Git**

### 1. Clone the Repository
```bash
git clone https://github.com/Gubbitkeytoday/khuiai-fullstack.git
cd khuiai-fullstack
```

### 2. Install Dependencies
```bash
npm ci
```

### 3. Configure Environment Variables
Copy `.env.example` to `.env`:
```bash
cp .env.example .env
```

Edit `.env` with your preferred AI provider:
```env
DATABASE_URL="file:./dev.db"
JWT_SECRET="generate-a-secure-random-32-byte-string"
NEXT_PUBLIC_APP_URL="http://localhost:3000"

# Optional: Real AI Model API Key (Defaults to Thai mock streamer if empty)
OPENAI_API_KEY="sk-..."
OPENAI_BASE_URL="https://api.openai.com/v1"
AI_MODEL="gpt-4o-mini"
```

### 4. Database Setup & Multi-Stage Seed
```bash
# 1. Run database migrations
npx prisma migrate deploy

# 2. Seed master data (Missions, Banners, Badges, Horoscopes)
npm run db:seed
npm run db:seed:site

# 3. Ingest Characters, Universes, Creators & 24 Original Thai Expansion Archetypes
npm run db:seed:characters
npm run db:seed:universes
npm run db:seed:creators
npm run db:seed:expansion
```

### 5. Build & Launch Native Rust Core Engine + Next.js 16
```bash
# Terminal 1: Build, test & run Rust sidecar (127.0.0.1:4001)
npm run rust:test
npm run rust:build
npm run rust:serve

# Terminal 2: Launch Next.js 16 (Turbopack)
npm run dev
```

For multi-developer Git & onboarding workflows, see **[TEAM_PLAYBOOK.md](TEAM_PLAYBOOK.md)**.
Open **[http://localhost:3000](http://localhost:3000)**.  
Test Account: `user1@example.com` / Password: `password123`.

---

## 🧪 Testing & Verification Suites

Khui AI includes comprehensive end-to-end verification scripts:

```bash
# 1. Execute Core Test Suite (160 tests)
npm test

# 2. Verify AI Context Window & Prompt Assembly
node scripts/verify-ai-context.mjs

# 3. Test API Rate Limiting & Concurrency Guard
node scripts/verify-rate-limit.mjs

# 4. Stress Test Virtual Coin Economy for Race Conditions
node scripts/stress-economy.mjs
```

---

## 🚢 Production Deployment

### 1. Vercel Deployment (Recommended)
1. Push repository to GitHub.
2. Import project in [Vercel](https://vercel.com).
3. Set environment variables: `DATABASE_URL` (pointing to PostgreSQL via Neon or Supabase), `JWT_SECRET`, and `OPENAI_API_KEY`.
4. Run `npx prisma db push` during build command.

### 2. Self-Hosted Docker Deployment
```bash
# Build optimized production container
docker build -t khuiai-fullstack .

# Run with environment variables
docker run -p 3000:3000 --env-file .env khuiai-fullstack
```

For full VPS, PM2, and Nginx deployment guides, consult **[docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)**.

---

## 🔒 Security & Privacy Architecture

- **Token Versioning Revocation:** The `token_version` column on `User` allows instant global invalidation of leaked JWT tokens on password change or logout.
- **Strict Roleplay Content Sanitization:** Roleplay inputs and outputs undergo HTML escaping before parsing into markdown AST nodes to prevent XSS.
- **15-Category UGC Safety Pipeline:** Complete reporting taxonomy for inappropriate avatars, copyright infringement, spam, and non-consensual content.
- **Granular Rate Limiting:** Sliding-window token buckets prevent quota exhaustion and brute-force authentication attacks.

---

## 🤝 Contributing

We welcome contributions from the community! Please read our **[CONTRIBUTING.md](CONTRIBUTING.md)** and **[CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md)** before opening pull requests.

1. Fork the Project
2. Create your Feature Branch (`git checkout -b feat/AmazingFeature`)
3. Commit your Changes (`git commit -m 'feat: Add AmazingFeature'`)
4. Push to the Branch (`git push origin feat/AmazingFeature`)
5. Open a Pull Request

---

## 📄 License

Distributed under the **MIT License**. See [`LICENSE`](LICENSE) for complete terms.

<div align="center">
Crafted with ❤️ for next-generation Thai & global AI conversational experiences.
</div>
