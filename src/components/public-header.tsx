'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { LOCALES, LOCALE_LABELS, type Locale } from '@/lib/i18n';

/**
 * Header for the public pages: logo, sign-in, language switcher.
 */
export function PublicHeader({ locale, signInLabel }: { locale: Locale; signInLabel: string }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onDocClick(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false);
    }
    document.addEventListener('mousedown', onDocClick);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  /** Same page, different locale — keeps the visitor where they were. */
  function swapLocale(next: Locale) {
    const rest = pathname.replace(/^\/[^/]+/, '');
    return `/${next}${rest}`;
  }

  return (
    <header className="sticky top-0 z-40 flex items-center justify-between gap-3 border-b border-border/40 bg-background/70 px-4 py-3 backdrop-blur-xl desktop:px-8">
      <Link href={`/${locale}`} className="flex items-center gap-2" aria-label="Khui AI">
        <span className="flex h-8 w-8 items-center justify-center rounded-xl khui-gradient text-sm font-extrabold text-white shadow-md shadow-[#F2572B]/25">
          K
        </span>
        <span className="font-athiti text-xl font-bold tracking-tight bg-gradient-to-r from-[#EE4036] via-[#F2572B] to-[#FAAF40] bg-clip-text text-transparent">
          Khui AI
        </span>
      </Link>

      <div className="flex items-center gap-2">
        <Link
          href={`/${locale}/auth`}
          className="rounded-full border border-border/80 bg-card/70 px-4 py-2 font-athiti text-sm font-semibold text-foreground transition-all hover:border-[#F2572B]/40 hover:bg-accent"
        >
          {signInLabel}
        </Link>

        <div className="relative" ref={menuRef}>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-haspopup="menu"
            className="flex items-center gap-1.5 rounded-full border border-border/80 bg-card/70 px-3 py-2 text-sm text-foreground transition-all hover:border-[#F2572B]/40 hover:bg-accent"
          >
            <span aria-hidden>{LOCALE_LABELS[locale].flag}</span>
            <span className="font-barlow font-medium">{LOCALE_LABELS[locale].short}</span>
            <ChevronDown className={`h-3.5 w-3.5 text-muted-foreground transition-transform ${open ? 'rotate-180' : ''}`} />
          </button>

          {open && (
            <div
              role="menu"
              className="absolute right-0 z-50 mt-2 w-48 overflow-hidden rounded-2xl khui-glass py-1.5 shadow-2xl animate-slide-up"
            >
              {LOCALES.map((l) => {
                const active = l === locale;
                return (
                  <Link
                    key={l}
                    role="menuitem"
                    href={swapLocale(l)}
                    onClick={() => setOpen(false)}
                    className={`flex items-center gap-2.5 px-3.5 py-2 font-athiti text-sm transition-colors hover:bg-accent ${
                      active ? 'font-bold text-foreground' : 'text-muted-foreground'
                    }`}
                  >
                    <span aria-hidden>{LOCALE_LABELS[l].flag}</span>
                    <span className="flex-1">{LOCALE_LABELS[l].name}</span>
                    {active && <Check className="h-3.5 w-3.5 text-[#F2572B]" />}
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
