import type { Metadata } from 'next';
import { athiti, barlow } from '@/lib/fonts';
import { Providers } from './providers';
import { Sidebar } from '@/components/sidebar';
import { Topbar } from '@/components/topbar';
import { MobileNav } from '@/components/mobile-nav';
import './globals.css';

export const metadata: Metadata = {
  title: 'Khui AI - แชทบอทบทบาทสมมติภาษาไทย | AI เพื่อนคุยที่เข้าใจคุณ',
  description: 'Khui AI คือแชทบอทภาษาไทยที่คุณสามารถคุยและเล่นบทบาทสมมติกับตัวละคร AI ได้อย่างเป็นธรรมชาติ',
  icons: { icon: '/favicon.png', apple: '/apple-touch-icon.png' },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="th" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Athiti:wght@300;400;500;600;700&family=Barlow:wght@400;500;600;700&display=swap" rel="stylesheet" />
      </head>
      <body className={`${barlow.variable} ${athiti.variable} font-sans antialiased`}>
        <Providers>
          <div className="flex h-[100svh] w-screen flex-col desktop:flex-row">
            <Sidebar />
            {/* The topbar scrolls inside the same container as the page so that
                sticky offsets in page content resolve against it. */}
            <div className="min-h-0 w-full min-w-0 flex-1 overflow-y-auto overflow-x-hidden bg-background pb-24 desktop:pb-0">
              <Topbar />
              {children}
            </div>
            <MobileNav />
          </div>
        </Providers>
      </body>
    </html>
  );
}
