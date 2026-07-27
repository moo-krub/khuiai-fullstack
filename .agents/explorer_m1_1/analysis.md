# Analysis Report: Milestone 1 — Frontend Infrastructure & UI Setup

## 1. Executive Summary

This report provides a detailed investigation and architectural specification for **Milestone 1 (Frontend Infrastructure & UI Setup)** of the **Khui AI** project (`khuiai-fullstack`).

The investigation examined:
1. Project scope and layout contract from `PROJECT.md`.
2. Static reference export located at `C:\Users\User\OneDrive\Desktop\khuiai`.
3. CSS variables, Tailwind tokens, Google Fonts (`Athiti` for Thai, `Barlow` for English/Latin), dark theme defaults, icon/image assets, and layout paradigms.

---

## 2. Reference Site Inspection & Findings (`C:\Users\User\OneDrive\Desktop\khuiai`)

### 2.1 Theme & Color Palette

Inspection of the reference CSS (`_next/static/css/633ea5decd4c2dfe__h2xh1l.css`) and pre-rendered inline theme script (`th/index.html`) reveals that Khui AI uses **shadcn/ui CSS variable conventions with a dark-first aesthetic**.

#### CSS Custom Properties (Dark Theme Palette — Default)
- `--background`: `0 0% 5.49%` (Equivalent to `#0e0e0e` / `#0f0f11` — rich ultra-dark background)
- `--foreground`: `0 0% 98%` (Equivalent to `#fafafa` — crisp off-white text)
- `--card`: `240 4% 10%` (Equivalent to `#19191a` / `zinc-900` — dark card containers)
- `--card-foreground`: `0 0% 98%`
- `--popover`: `240 10% 3.9%` (Equivalent to `#09090b` — dropdowns & popovers)
- `--popover-foreground`: `0 0% 98%`
- `--primary`: `0 0% 98%` (In dark mode, primary elements use light text/buttons)
- `--primary-foreground`: `240 5.9% 10%`
- `--secondary`: `240 3.7% 15.9%` (Equivalent to `#27272a` / `zinc-800` — secondary buttons, pills)
- `--secondary-foreground`: `0 0% 98%`
- `--muted`: `240 3.7% 15.9%`
- `--muted-foreground`: `240 5% 64.9%` (Equivalent to `#a1a1aa` / `zinc-400` — secondary text)
- `--accent`: `240 3.7% 15.9%`
- `--accent-foreground`: `0 0% 98%`
- `--destructive`: `0 62.8% 30.6%` (Equivalent to `#7f1d1d` / dark red alert)
- `--destructive-foreground`: `0 0% 98%`
- `--border`: `240 3.7% 15.9%` (Equivalent to `#27272a` / subtle border lines)
- `--input`: `240 3.7% 15.9%`
- `--ring`: `240 4.9% 83.9%`
- `--radius`: `0.5rem` (`8px`)

#### Brand & Highlight Color Accents
- **Gold / Amber Economy Accent**: `#FFB800` / `#e7c98a` / `#A8652F` — used for Coin balances, Check-In streaks, VIP membership, and Leaderboard ranks.
- **Vibrant Persona Accents**:
  - Pink / Rose: `#ec4899` / `pink-500`
  - Violet / Purple: `#8b5cf6` / `violet-500`
  - Blue / Cyan: `#3b82f6` / `blue-500`
  - Emerald / Green: `#10b981` / `emerald-500`

---

### 2.2 Typography & Google Fonts Integration

Inspection of `_external/fonts.googleapis.com/css2/index__38h034.html` and `index__n5o9q1.html` confirms the required font setup:
1. **Athiti** (Thai script target):
   - Weights: `200`, `300`, `400`, `500`, `600`, `700`
   - Subsets: `['thai', 'latin']`
   - Role: Main font for Thai text rendering, character descriptions, and roleplay dialog.
2. **Barlow** (English/Latin script target):
   - Weights: `400`, `500`, `600`, `700`
   - Subsets: `['latin']`
   - Role: Main font for English text, navigation headers, badges, and numeric counters.

In Next.js App Router, these fonts should be initialized via `next/font/google` with CSS variables (`--font-athiti` and `--font-barlow`).

---

### 2.3 Asset Inventory (`C:\Users\User\OneDrive\Desktop\khuiai`)

The reference site contains an extensive suite of curated UI assets:

| Asset Category | Relative Path in Reference Site | Description / Usage |
|---|---|---|
| **Main Brand Logos** | `logo.png` | Primary 512x512 rounded brand logo |
| **Sidebar Dark Logo** | `sidebar-logo-dark-theme.png` | Horizontal logo for Dark Theme sidebar header |
| **Sidebar Light Logo** | `sidebar-logo-light-theme.png` | Horizontal logo for Light Theme sidebar header |
| **Colorless Logo** | `colorless-sidebar-logo.png` | Monochrome variant for compact footer/mobile |
| **App Favicons** | `favicon.ico`, `favicon.png`, `apple-touch-icon.png` | Web app & PWA icon set |
| **PWA Manifest Icons** | `web-app-manifest-192x192.png`, `web-app-manifest-512x512.png` | Standard PWA web manifest icons |
| **Social / Platform Icons** | `icons/discord.svg`, `facebook.svg`, `tiktok.svg`, `instagram.svg`, `x.svg`, `youtube.svg`, `dekd.png`, `readawrite.png` | Footer & social community links |
| **Economy & Coins** | `icons/coin.png`, `secretMission/coin.svg` | Coin balance indicator & reward modals |
| **Chat Streak Badges** | `chatStreak/Fire-3.svg`, `Fire-10.svg`, `Fire-30.svg`, `Fire-100.svg`, `Fire-200.svg`, `Fire-300.svg`, `Fire-400.svg`, `Fire-500.svg`, `Fire-gray.svg` | Daily check-in & chat streak indicators |
| **Payment Gateways** | `icons/payment/promptpay.svg`, `truemoney-wallet.png`, `line-pay.png`, `shopeepay.png`, `kgp-logo.svg`, `thai-qr-payment-header.svg` | Coin shop & checkout payment badges |
| **Leaderboard Badges** | `gift-leaderboard/1st.svg`, `2nd.svg`, `3rd.svg` | Top 3 supporters / gifters rank badges |
| **Club Tiers** | `khuiClub/*-diamond.svg` (`Rookie`, `Pro`, `Master`, `Epic`, `Legend`, `Mythic`), `creatorClub/tier/*.svg` (`rising`, `pro`, `star`, `national`) | User rank & creator club badges |
| **Banners & Backgrounds** | `banners/daily-check-in-banner.svg`, `discord-banner.svg`, `facebook-banner.svg`, `tiktok-banner.svg`, `horoscope/banner/banner-bg.svg` | Promos & section banners |
| **Default Placeholders** | `images/default-character.png`, `images/default-profile-user.png`, `placeholder.svg` | Fallback avatars for characters and users |

---

### 2.4 Layout Structure & UX Patterns

From the static HTML (`th/index.html`) and chunk inspection (`layout-*.js`), the layout follows a responsive 3-panel shell:

1. **Left Navigation Sidebar** (Desktop):
   - Width: `240px` (or `64px` collapsed)
   - Sticky left sidebar containing Brand Logo, Main Navigation Links (Explore/Discover, Chat List, Creator Hub, Leaderboard, Horoscope), Daily Check-in Streak badge, and User Profile menu.
2. **Bottom Navigation Bar** (Mobile):
   - Fixed bottom bar on mobile screens (`< sm`) with quick action icons: Discover, Chat, Creator, Leaderboard, Profile.
3. **Top Navigation Header**:
   - Header with Coins Balance display (`+ Add Coins`), Check-In Streak counter, Theme Mode toggle (Dark/Light), and Language selector (`TH` / `EN`).
4. **Main Workspace**:
   - Dynamic view area supporting `[locale]` routes: Landing, Discover grid, Chat interface, Creator Studio, Leaderboard tables, Horoscope wheel, Profile settings.

---

## 3. Recommended Technical Specifications

### 3.1 `package.json`

```json
{
  "name": "khuiai-fullstack",
  "version": "1.0.0",
  "private": true,
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "lint": "next lint",
    "db:seed": "ts-node --compiler-options {\"module\":\"CommonJS\"} prisma/seed.ts"
  },
  "dependencies": {
    "@prisma/client": "^5.12.0",
    "bcryptjs": "^2.4.3",
    "clsx": "^2.1.0",
    "jsonwebtoken": "^9.0.2",
    "lucide-react": "^0.368.0",
    "next": "^14.2.0",
    "next-themes": "^0.3.0",
    "react": "^18.3.1",
    "react-dom": "^18.3.1",
    "tailwind-merge": "^2.2.2"
  },
  "devDependencies": {
    "@types/bcryptjs": "^2.4.6",
    "@types/jsonwebtoken": "^9.0.6",
    "@types/node": "^20.12.7",
    "@types/react": "^18.2.79",
    "@types/react-dom": "^18.2.25",
    "autoprefixer": "^10.4.19",
    "postcss": "^8.4.38",
    "prisma": "^5.12.0",
    "tailwindcss": "^3.4.3",
    "ts-node": "^10.9.2",
    "typescript": "^5.4.5"
  }
}
```

---

### 3.2 `src/lib/fonts.ts` Strategy

```typescript
import { Athiti, Barlow } from 'next/font/google';

export const athiti = Athiti({
  subsets: ['thai', 'latin'],
  weight: ['200', '300', '400', '500', '600', '700'],
  variable: '--font-athiti',
  display: 'swap',
});

export const barlow = Barlow({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-barlow',
  display: 'swap',
});
```

---

### 3.3 `tailwind.config.ts`

```typescript
import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: ['class'],
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['var(--font-barlow)', 'var(--font-athiti)', 'sans-serif'],
        athiti: ['var(--font-athiti)', 'sans-serif'],
        barlow: ['var(--font-barlow)', 'sans-serif'],
      },
      colors: {
        border: 'hsl(var(--border))',
        input: 'hsl(var(--input))',
        ring: 'hsl(var(--ring))',
        background: 'hsl(var(--background))',
        foreground: 'hsl(var(--foreground))',
        primary: {
          DEFAULT: 'hsl(var(--primary))',
          foreground: 'hsl(var(--primary-foreground))',
        },
        secondary: {
          DEFAULT: 'hsl(var(--secondary))',
          foreground: 'hsl(var(--secondary-foreground))',
        },
        destructive: {
          DEFAULT: 'hsl(var(--destructive))',
          foreground: 'hsl(var(--destructive-foreground))',
        },
        muted: {
          DEFAULT: 'hsl(var(--muted))',
          foreground: 'hsl(var(--muted-foreground))',
        },
        accent: {
          DEFAULT: 'hsl(var(--accent))',
          foreground: 'hsl(var(--accent-foreground))',
        },
        popover: {
          DEFAULT: 'hsl(var(--popover))',
          foreground: 'hsl(var(--popover-foreground))',
        },
        card: {
          DEFAULT: 'hsl(var(--card))',
          foreground: 'hsl(var(--card-foreground))',
        },
        // Khui AI custom brand colors
        khui: {
          gold: '#FFB800',
          'gold-light': '#e7c98a',
          'gold-dark': '#A8652F',
          dark: '#0e0e0e',
          card: '#19191a',
          border: '#27272a',
        },
      },
      borderRadius: {
        lg: 'var(--radius)',
        md: 'calc(var(--radius) - 2px)',
        sm: 'calc(var(--radius) - 4px)',
      },
      keyframes: {
        'bounce-once': {
          '0%': { transform: 'scale(0.8)' },
          '50%': { transform: 'scale(1.2)' },
          '100%': { transform: 'scale(1)' },
        },
        float: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-10px)' },
        },
        shimmer: {
          '0%': { transform: 'translateX(-100%)' },
          '100%': { transform: 'translateX(100%)' },
        },
      },
      animation: {
        'bounce-once': 'bounce-once 0.4s ease-out forwards',
        float: 'float 3s ease-in-out infinite',
        shimmer: 'shimmer 3s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};

export default config;
```

---

### 3.4 `src/app/globals.css`

```css
@tailwind base;
@tailwind components;
@tailwind utilities;

@layer base {
  :root {
    --background: 0 0% 100%;
    --foreground: 240 10% 3.9%;
    --card: 0 0% 100%;
    --card-foreground: 240 10% 3.9%;
    --popover: 0 0% 100%;
    --popover-foreground: 240 10% 3.9%;
    --primary: 240 5.9% 10%;
    --primary-foreground: 0 0% 98%;
    --secondary: 240 4.8% 95.9%;
    --secondary-foreground: 240 5.9% 10%;
    --muted: 240 4.8% 95.9%;
    --muted-foreground: 240 3.8% 46.1%;
    --accent: 240 4.8% 95.9%;
    --accent-foreground: 240 5.9% 10%;
    --destructive: 0 84.2% 60.2%;
    --destructive-foreground: 0 0% 98%;
    --border: 240 5.9% 90%;
    --input: 240 5.9% 90%;
    --ring: 240 10% 3.9%;
    --radius: 0.5rem;
  }

  .dark {
    --background: 0 0% 5.49%;
    --foreground: 0 0% 98%;
    --card: 240 4% 10%;
    --card-foreground: 0 0% 98%;
    --popover: 240 10% 3.9%;
    --popover-foreground: 0 0% 98%;
    --primary: 0 0% 98%;
    --primary-foreground: 240 5.9% 10%;
    --secondary: 240 3.7% 15.9%;
    --secondary-foreground: 0 0% 98%;
    --muted: 240 3.7% 15.9%;
    --muted-foreground: 240 5% 64.9%;
    --accent: 240 3.7% 15.9%;
    --accent-foreground: 0 0% 98%;
    --destructive: 0 62.8% 30.6%;
    --destructive-foreground: 0 0% 98%;
    --border: 240 3.7% 15.9%;
    --input: 240 3.7% 15.9%;
    --ring: 240 4.9% 83.9%;
  }
}

@layer base {
  * {
    @apply border-border;
  }
  body {
    @apply bg-background text-foreground font-sans antialiased;
  }
}
```

---

### 3.5 `src/app/providers.tsx`

```tsx
'use client';

import { ThemeProvider as NextThemesProvider } from 'next-themes';
import { ReactNode } from 'react';

export function Providers({ children }: { children: ReactNode }) {
  return (
    <NextThemesProvider
      attribute="class"
      defaultTheme="dark"
      enableSystem={false}
    >
      {children}
    </NextThemesProvider>
  );
}
```

---

### 3.6 `src/components/ui/theme-toggle.tsx`

```tsx
'use client';

import { useTheme } from 'next-themes';
import { useEffect, useState } from 'react';
import { Sun, Moon } from 'lucide-react';

export function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return <div className="w-9 h-9 rounded-md bg-secondary animate-pulse" />;
  }

  return (
    <button
      onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
      className="p-2 rounded-md bg-secondary text-secondary-foreground hover:bg-accent transition-colors flex items-center justify-center"
      aria-label="Toggle Theme"
    >
      {theme === 'dark' ? (
        <Sun className="w-5 h-5 text-yellow-400" />
      ) : (
        <Moon className="w-5 h-5 text-slate-700" />
      )}
    </button>
  );
}
```

---

### 3.7 `src/app/layout.tsx`

```tsx
import type { Metadata } from 'next';
import { athiti, barlow } from '@/lib/fonts';
import { Providers } from './providers';
import './globals.css';

export const metadata: Metadata = {
  title: 'Khui AI - แชทบอทบทบาทสมมติภาษาไทย | AI เพื่อนคุยที่เข้าใจคุณ',
  description: 'Khui AI คือแชทบอทภาษาไทยที่คุณสามารถคุยและเล่นบทบาทสมมติกับตัวละคร AI ได้อย่างเป็นธรรมชาติ',
  icons: {
    icon: '/favicon.png',
    apple: '/apple-touch-icon.png',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="th" suppressHydrationWarning>
      <body
        className={`${barlow.variable} ${athiti.variable} font-sans antialiased`}
      >
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
```

---

### 3.8 Target Project Folder Blueprint

```
khuiai-fullstack/
├── prisma/
│   ├── schema.prisma
│   └── seed.ts
├── public/
│   ├── logo.png
│   ├── sidebar-logo-dark-theme.png
│   ├── sidebar-logo-light-theme.png
│   ├── favicon.png
│   ├── favicon.ico
│   ├── banners/
│   ├── icons/
│   ├── chatStreak/
│   ├── gift-leaderboard/
│   └── khuiClub/
├── src/
│   ├── app/
│   │   ├── api/
│   │   ├── [locale]/
│   │   │   ├── page.tsx
│   │   │   ├── discover/page.tsx
│   │   │   ├── chat/[id]/page.tsx
│   │   │   ├── creator/page.tsx
│   │   │   ├── profile/page.tsx
│   │   │   ├── leaderboard/page.tsx
│   │   │   └── horoscope/page.tsx
│   │   ├── globals.css
│   │   ├── layout.tsx
│   │   └── providers.tsx
│   ├── components/
│   │   ├── layout/
│   │   │   ├── sidebar.tsx
│   │   │   ├── header.tsx
│   │   │   └── mobile-nav.tsx
│   │   ├── modals/
│   │   │   ├── checkin-modal.tsx
│   │   │   └── coin-shop-modal.tsx
│   │   └── ui/
│   │       ├── theme-toggle.tsx
│   │       └── button.tsx
│   └── lib/
│       ├── fonts.ts
│       ├── utils.ts
│       └── db.ts
├── .env.example
├── next.config.mjs
├── postcss.config.js
├── tailwind.config.ts
├── tsconfig.json
├── package.json
└── README.md
```

---

## 4. Conclusion & Recommendations

1. **Dark Theme Default**: Ensure `next-themes` has `defaultTheme="dark"` and `enableSystem={false}` so the application renders in the signature Khui AI dark theme `#0e0e0e` by default.
2. **Font Variable Scoping**: Import `Athiti` and `Barlow` in `src/lib/fonts.ts` and set `var(--font-athiti)` and `var(--font-barlow)` on the body tag so that Thai and English typography apply smoothly across all subcomponents.
3. **Asset Migration**: Copy key static assets from `C:\Users\User\OneDrive\Desktop\khuiai` (logos, icons, streak badges, leaderboard badges) into `public/` during implementation.
