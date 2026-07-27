'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Calendar, Home, MessageSquare, MoreHorizontal, Plus } from 'lucide-react';

const ITEMS = [
  { href: '/', icon: Home, label: 'หน้าหลัก' },
  { href: '/horoscope', icon: Calendar, label: 'เช็คอิน' },
  { href: '/creator', icon: Plus, label: 'สร้าง' },
  { href: '/chat', icon: MessageSquare, label: 'แชท' },
  { href: '/profile', icon: MoreHorizontal, label: 'เพิ่มเติม' },
];

/** Floating pill navigation bar shown on mobile only. */
export function MobileNav() {
  const pathname = usePathname();

  return (
    <div className="pointer-events-none fixed bottom-0 left-0 right-0 z-50 px-4 pb-4 desktop:hidden">
      <div className="pointer-events-auto mx-auto max-w-md">
        <div className="flex items-center justify-between rounded-full border border-border/70 bg-white px-3 py-1.5 shadow-lg dark:border-transparent dark:bg-[#1A1A1A]">
          {ITEMS.map(({ href, icon: Icon, label }) => {
            const active = pathname === href;
            return (
              <Link
                key={href}
                href={href}
                aria-label={label}
                className={`mx-0.5 flex h-9 flex-1 items-center justify-center rounded-full transition-colors ${
                  active ? 'bg-orange-100 dark:bg-[#301109]' : 'hover:bg-muted/80 dark:hover:bg-white/5'
                }`}
              >
                <Icon className={`h-5 w-5 transition-colors ${active ? 'text-[#F2572B]' : 'text-muted-foreground dark:text-[#575757]'}`} />
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}
