import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { HTML_LANG, LOCALES, SITE_URL, alternateLanguages, getDictionary, isLocale } from '@/lib/i18n';

/** Pre-render every locale shell; the list is small and fixed. */
export function generateStaticParams() {
  return LOCALES.map(locale => ({ locale }));
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const dict = getDictionary(locale);
  return {
    title: dict.siteTitle,
    description: dict.siteDescription,
    alternates: {
      canonical: `${SITE_URL}/${locale}`,
      languages: alternateLanguages('/'),
    },
    openGraph: {
      title: dict.siteTitle,
      description: dict.siteDescription,
      url: `${SITE_URL}/${locale}`,
      type: 'website',
      locale: HTML_LANG[locale],
    },
  };
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  // An unknown segment must 404 rather than render an English page at a bogus URL.
  if (!isLocale(locale)) notFound();
  return <div className="min-h-[100svh] bg-background">{children}</div>;
}
