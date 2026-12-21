import type { Metadata } from 'next';
import { athiti, barlow } from '@/lib/fonts';
import { Providers } from './providers';
import { DEFAULT_LOCALE, HTML_LANG, SITE_URL, getDictionary } from '@/lib/i18n';
import './globals.css';

const dict = getDictionary(DEFAULT_LOCALE);

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: dict.siteTitle,
  description: 'Khui AI คือแชทบอทภาษาไทยที่คุณสามารถคุยและเล่นบทบาทสมมติกับตัวละคร AI ได้อย่างเป็นธรรมชาติ',
  icons: { icon: '/favicon.png', apple: '/apple-touch-icon.png' },
};

/**
 * Only the document shell lives here. The signed-in chrome moved to
 * (app)/layout.tsx so that the public /[locale] pages can render standalone, the
 * way they do on the live site.
 */
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang={HTML_LANG[DEFAULT_LOCALE]} suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Athiti:wght@300;400;500;600;700&family=Barlow:wght@400;500;600;700&family=Noto+Sans+Thai:wght@400;500;600;700&display=swap" rel="stylesheet" />
      </head>
      <body className={`${barlow.variable} ${athiti.variable} font-sans antialiased`}>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
