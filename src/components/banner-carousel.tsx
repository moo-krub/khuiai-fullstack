'use client';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export type HeroBanner = {
  id: string;
  title: string;
  description: string;
  href: string;
  gradientFrom: string;
  gradientTo: string;
  imageUrl?: string | null;
};

/**
 * The splash carousel with subtle glass framing and hover-revealed controls.
 */
export function BannerCarousel({
  banners,
  labels,
}: {
  banners: HeroBanner[];
  labels: { prev: string; next: string; dots: string[]; nav: string };
}) {
  const [index, setIndex] = useState(0);
  const count = banners.length;

  const go = useCallback((next: number) => setIndex(((next % count) + count) % count), [count]);

  useEffect(() => {
    if (count < 2) return;
    const timer = setInterval(() => setIndex((i) => (i + 1) % count), 6000);
    return () => clearInterval(timer);
  }, [count]);

  if (count === 0) return null;
  const active = banners[index];

  return (
    <section className="relative mx-auto w-full max-w-3xl">
      <div className="group relative overflow-hidden rounded-3xl border border-white/15 shadow-2xl shadow-black/25">
        <Link
          href={active.href}
          className="relative flex min-h-[9.5rem] flex-col justify-center px-8 py-6 transition-all duration-300 desktop:min-h-[10.5rem] desktop:px-12"
          style={{ backgroundImage: `linear-gradient(135deg, ${active.gradientFrom}, ${active.gradientTo})` }}
        >
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-black/25 via-transparent to-white/10" />
          <h2 className="relative font-athiti text-xl font-bold text-white drop-shadow-sm desktop:text-2xl">
            {active.title}
          </h2>
          <p className="relative mt-1.5 max-w-lg font-athiti text-sm text-white/90 drop-shadow-sm desktop:text-base">
            {active.description}
          </p>
        </Link>

        {count > 1 && (
          <>
            <button
              type="button"
              aria-label={labels.prev}
              onClick={() => go(index - 1)}
              className="absolute left-3 top-1/2 -translate-y-1/2 rounded-full border border-white/15 bg-black/30 p-2 text-white backdrop-blur-md transition-all hover:bg-black/50 focus-visible:opacity-100 md:opacity-0 md:group-hover:opacity-100"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              aria-label={labels.next}
              onClick={() => go(index + 1)}
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full border border-white/15 bg-black/30 p-2 text-white backdrop-blur-md transition-all hover:bg-black/50 focus-visible:opacity-100 md:opacity-0 md:group-hover:opacity-100"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </>
        )}
      </div>

      {count > 1 && (
        <div className="mt-3.5 flex items-center justify-center gap-1.5" aria-label={labels.nav}>
          {banners.map((banner, i) => (
            <button
              key={banner.id}
              type="button"
              aria-label={labels.dots[i]}
              aria-current={i === index}
              onClick={() => go(i)}
              className={`h-1.5 rounded-full transition-all duration-300 ${
                i === index ? 'w-6 bg-[#F2572B]' : 'w-1.5 bg-muted-foreground/30 hover:bg-muted-foreground/60'
              }`}
            />
          ))}
        </div>
      )}
    </section>
  );
}
