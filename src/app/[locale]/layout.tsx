import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { HTML_LANG, LOCALES, SITE_URL, alternateLanguages, getDictionary, isLocale } from '@/lib/i18n';

/** Pre-render every locale shell; the list is small and fixed. */
export function generateStaticParams() {
  return LOCALES.map(locale => ({ locale }));
}

export function generateMetadata({ params }: { params: { locale: string } }): Metadata {
  if (!isLocale(params.locale)) return {};
  const dict = getDictionary(params.locale);
  return {
    title: dict.siteTitle,
    description: dict.siteDescription,
    alternates: {
      canonical: `${SITE_URL}/${params.locale}`,
      languages: alternateLanguages('/'),
    },
    openGraph: {
      title: dict.siteTitle,
      description: dict.siteDescription,
      url: `${SITE_URL}/${params.locale}`,
      type: 'website',
      locale: HTML_LANG[params.locale],
    },
  };
}

export default function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: { locale: string };
}) {
  // An unknown segment must 404 rather than render an English page at a bogus URL.
  if (!isLocale(params.locale)) notFound();
  return <div className="min-h-[100svh] bg-background">{children}</div>;
}
