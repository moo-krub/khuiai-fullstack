## 2026-07-27T06:45:21Z

You are Worker 1 for Milestone 1 of Khui AI (Implementation Track).
Your working directory is C:\Users\User\OneDrive\Desktop\khuiai-fullstack\.agents\worker_m1.
Project root is C:\Users\User\OneDrive\Desktop\khuiai-fullstack.
Reference site static export is at C:\Users\User\OneDrive\Desktop\khuiai.

MANDATORY INTEGRITY WARNING:
DO NOT CHEAT. All implementations must be genuine. DO NOT hardcode test results, create dummy/facade implementations, or circumvent the intended task. A Forensic Auditor will independently verify your work. Integrity violations WILL be detected and your work WILL be rejected.

Your Task:
Implement Milestone 1: Project Setup, Database Schema & Database Seed Data for Khui AI.

Refer to the Explorer Handoff Reports for exact blueprints and specifications:
- Explorer 1 (Frontend Infra & UI): C:\Users\User\OneDrive\Desktop\khuiai-fullstack\.agents\explorer_m1_1\handoff.md
- Explorer 2 (Database Schema): C:\Users\User\OneDrive\Desktop\khuiai-fullstack\.agents\explorer_m1_2\handoff.md
- Explorer 3 (Seed Data): C:\Users\User\OneDrive\Desktop\khuiai-fullstack\.agents\explorer_m1_3\handoff.md

Implementation Steps:
1. Initialize Next.js 14 project setup with TypeScript, Tailwind CSS, `next-themes`, `lucide-react`, `bcryptjs`, `@prisma/client`, `prisma`, `tsx`.
2. Configure `tailwind.config.ts`, `postcss.config.js`, `next.config.js`, `tsconfig.json`, `.env`, and `.env.example`.
3. Set up Google Fonts Athiti (Thai) and Barlow (EN) in `src/lib/fonts.ts` and attach to `src/app/layout.tsx`.
4. Set up `next-themes` dark mode default provider (`src/app/providers.tsx`) and Theme Toggle component (`src/components/theme-toggle.tsx`).
5. Copy essential reference logos/assets from `C:\Users\User\OneDrive\Desktop\khuiai` into `public/`.
6. Implement `prisma/schema.prisma` with SQLite provider and 9 models (`User`, `Character`, `Conversation`, `Message`, `Checkin`, `Gift`, `CoinTransaction`, `Mission`, `UserMission`) with enums, indexes, and relations per R3.
7. Implement `src/lib/db.ts` (Prisma Client singleton utility).
8. Implement `prisma/seed.ts` seeding:
   - 2 default users: `user1@example.com` and `user2@example.com` (password `password123` hashed via bcryptjs)
   - 8+ Thai characters (นักนิยาย, เพื่อนซน, นักปรัชญา, แม่ทัพ, หมอผี, แม่มด, นักสืบ, AI Girlfriend)
   - 4 sample conversations with multi-turn messages
   - Starter missions, checkins, gift transactions, coin history
9. Add `"db:seed": "tsx prisma/seed.ts"` script to `package.json`.
10. Execute and verify commands:
   - `npm install`
   - `npx prisma db push`
   - `npm run db:seed`
   - `npm run build`
11. Produce `changes.md` and `handoff.md` in your working directory documenting implementation details, build/test results, and verification logs. Report back to parent orchestrator via send_message.
