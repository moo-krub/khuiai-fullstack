import Link from 'next/link';
import { Sparkles, HeartHandshake, Globe, ArrowRight } from 'lucide-react';
import { db } from '@/lib/db';
import { getDictionary, isLocale, type Locale } from '@/lib/i18n';
import { PublicHeader } from '@/components/public-header';
import { BannerCarousel, type HeroBanner } from '@/components/banner-carousel';
import { SignedInRedirect } from './signed-in-redirect';

/**
 * The public splash page with 2027 Atmospheric Minimalism aesthetic.
 * Visitors who already have a session are sent straight into the app.
 */
export default async function LocaleHome({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: rawLocale } = await params;
  const locale = (isLocale(rawLocale) ? rawLocale : 'th') as Locale;
  const dict = getDictionary(locale);

  const banners = (await db.banner.findMany({
    where: { placement: 'HERO', isActive: true },
    orderBy: { sortOrder: 'asc' },
    select: { id: true, title: true, description: true, href: true, gradientFrom: true, gradientTo: true, imageUrl: true },
  })) as HeroBanner[];

  const highlights = [
    { icon: Sparkles, label: locale === 'th' ? 'รองรับ Roleplay Markup' : 'Roleplay Markup' },
    { icon: HeartHandshake, label: locale === 'th' ? 'ระบบระดับความสัมพันธ์' : 'Relationship Meters' },
    { icon: Globe, label: locale === 'th' ? 'รองรับ 10 ภาษา' : '10 Languages' },
  ];

  return (
    <main className="relative flex min-h-[100svh] flex-col overflow-hidden bg-background text-foreground khui-ambient">
      <SignedInRedirect />
      <PublicHeader locale={locale} signInLabel={dict.signIn} />

      <div className="relative flex flex-1 flex-col items-center justify-center gap-8 px-4 py-10 desktop:gap-10 desktop:py-14">
        <BannerCarousel
          banners={banners}
          labels={{
            prev: dict.prevBanner,
            next: dict.nextBanner,
            dots: banners.map((_, i) => dict.goToBanner(i + 1)),
            nav: dict.bannerNav,
          }}
        />

        <div className="max-w-2xl px-2 text-center animate-slide-up">
          <div className="mb-4 inline-flex items-center gap-1.5 rounded-full border border-[#F2572B]/25 bg-[#F2572B]/10 px-3.5 py-1 font-barlow text-xs font-semibold tracking-wide text-[#F2572B]">
            <Sparkles className="h-3.5 w-3.5" />
            <span>AI CHARACTER &amp; ROLEPLAY</span>
          </div>

          <h1 className="font-athiti text-3xl font-bold tracking-tight text-foreground desktop:text-5xl desktop:leading-[1.15]">
            {dict.siteTitle.split('|')[0].trim()}
          </h1>
          <p className="mx-auto mt-3 max-w-xl font-athiti text-base text-muted-foreground desktop:text-lg">
            {dict.siteDescription}
          </p>
        </div>

        <div className="flex flex-col items-center gap-4">
          <Link
            href={`/${locale}/auth`}
            className="group inline-flex items-center gap-2 rounded-full khui-gradient px-9 py-3.5 font-athiti text-lg font-bold text-white shadow-xl shadow-[#F2572B]/25 transition-all duration-200 hover:scale-[1.03] hover:shadow-2xl hover:shadow-[#F2572B]/35 active:scale-[0.98]"
          >
            <span>{dict.chatNow}</span>
            <ArrowRight className="h-5 w-5 transition-transform duration-200 group-hover:translate-x-1" />
          </Link>

          <div className="flex flex-wrap items-center justify-center gap-2">
            {highlights.map(({ icon: Icon, label }) => (
              <span
                key={label}
                className="inline-flex items-center gap-1.5 rounded-full border border-border/70 bg-card/65 px-3.5 py-1.5 font-athiti text-xs font-medium text-muted-foreground backdrop-blur-md"
              >
                <Icon className="h-3.5 w-3.5 text-[#F2572B]" />
                {label}
              </span>
            ))}
          </div>
        </div>

        <nav className="mt-2 flex flex-wrap items-center justify-center gap-6 font-athiti text-sm text-muted-foreground">
          <Link href={`/${locale}/explore`} className="transition-colors hover:text-foreground">
            {dict.charactersSection}
          </Link>
          <Link href={`/${locale}/about`} className="transition-colors hover:text-foreground">
            {dict.aboutHeading}
          </Link>
          <Link href={`/${locale}/terms-and-policy`} className="transition-colors hover:text-foreground">
            {dict.termsHeading}
          </Link>
        </nav>
      </div>
    </main>
  );
}
