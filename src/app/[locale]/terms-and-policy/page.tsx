import type { Metadata } from 'next';
import { SITE_URL, alternateLanguages, getDictionary, isLocale, type Locale } from '@/lib/i18n';
import { PublicHeader } from '@/components/public-header';

export function generateMetadata({ params }: { params: { locale: string } }): Metadata {
  if (!isLocale(params.locale)) return {};
  const dict = getDictionary(params.locale);
  return {
    title: dict.termsTitle,
    alternates: {
      canonical: `${SITE_URL}/${params.locale}/terms-and-policy`,
      languages: alternateLanguages('/terms-and-policy'),
    },
  };
}

export default function TermsPage({ params }: { params: { locale: string } }) {
  const locale = (isLocale(params.locale) ? params.locale : 'th') as Locale;
  const dict = getDictionary(locale);

  return (
    <main className="flex min-h-[100svh] flex-col">
      <PublicHeader locale={locale} signInLabel={dict.signIn} />
      <article className="mx-auto w-full max-w-2xl px-6 py-12">
        <h1 className="font-athiti text-3xl font-bold text-white">{dict.termsHeading}</h1>
        {/*
          Placeholder only. The live site's terms and privacy policy are a legal
          document that has to be supplied verbatim — writing substitute wording
          here would misrepresent what users are agreeing to.
        */}
        <p className="mt-6 font-athiti leading-relaxed text-zinc-400">
          เนื้อหาข้อกำหนดและนโยบายความเป็นส่วนตัวฉบับจริงต้องนำมาจากเอกสารทางกฎหมายของ Khui AI
          หน้านี้เตรียม route, metadata และ hreflang ไว้พร้อมแล้ว รอใส่เนื้อหาจริง
        </p>
      </article>
    </main>
  );
}
