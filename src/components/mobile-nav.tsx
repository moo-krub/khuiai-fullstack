'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Compass, MessageSquare, Plus, Sparkles, User } from 'lucide-react';

const ITEMS = [
  { href: '/discover', icon: Compass, label: 'หน้าหลัก' },
  { href: '/horoscope', icon: Sparkles, label: 'ดวง' },
  { href: '/creator', icon: Plus, label: 'สร้าง' },
  { href: '/chat', icon: MessageSquare, label: 'แชท' },
  { href: '/profile', icon: User, label: 'โปรไฟล์' },
];

/** Floating frosted-glass pill dock shown on mobile only. */
export function MobileNav() {
  const pathname = usePathname();

  // Hide floating dock inside immersive /chat so it never occludes the composer on mobile/tablet
  if (pathname === '/chat' || pathname.startsWith('/chat/')) return null;

  return (
    <nav
      aria-label="เมนูหลัก"
      className="pointer-events-none fixed bottom-0 left-0 right-0 z-50 px-4 pb-4 desktop:hidden"
    >
      <div className="pointer-events-auto mx-auto max-w-md">
        <div className="flex items-center justify-between gap-1 rounded-full border border-border/70 bg-card/85 px-2.5 py-1.5 shadow-2xl shadow-black/25 backdrop-blur-2xl">
          {ITEMS.map(({ href, icon: Icon, label }) => {
            const active = pathname === href || pathname.startsWith(`${href}/`);
            const isCreate = href === '/creator';
            return (
              <Link
                key={href}
                href={href}
                aria-label={label}
                aria-current={active ? 'page' : undefined}
                className={`flex h-10 flex-1 flex-col items-center justify-center gap-0.5 rounded-full transition-all duration-200 active:scale-95 ${
                  isCreate
                    ? 'khui-gradient text-white shadow-md shadow-[#F2572B]/25'
                    : active
                      ? 'bg-[#F2572B]/12 text-[#F2572B]'
                      : 'text-muted-foreground hover:bg-accent/60 hover:text-foreground'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span className="font-athiti text-[10px] font-semibold leading-none">{label}</span>
              </Link>
            );
          })}
        </div>
      </div>
    </nav>
  );
}
