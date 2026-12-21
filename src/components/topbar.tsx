'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Bell, Flame, Gift, Layers, Moon, Sparkles, Sun } from 'lucide-react';
import { useTheme } from 'next-themes';
import { useAuth } from '@/lib/auth-context';

/** Sticky frosted-glass top bar shown above the main column. */
export function Topbar() {
  const { user, isLoading } = useAuth();
  const { theme, setTheme } = useTheme();
  const [notifOpen, setNotifOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!notifOpen) return;
    function onDocClick(e: MouseEvent) {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setNotifOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setNotifOpen(false);
    }
    document.addEventListener('mousedown', onDocClick);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      window.removeEventListener('keydown', onKey);
    };
  }, [notifOpen]);

  return (
    <div className="sticky top-0 z-40 border-b border-border/50 bg-background/75 backdrop-blur-xl supports-[backdrop-filter]:bg-background/65">
      <div className="flex h-16 w-full items-center gap-2 px-4 md:px-6">
        <Link href="/discover" className="flex items-center gap-2 font-athiti text-xl font-bold desktop:hidden">
          <span className="flex h-7 w-7 items-center justify-center rounded-xl khui-gradient text-xs font-extrabold text-white shadow-sm">
            K
          </span>
          <span className="bg-gradient-to-r from-[#EE4036] to-[#FAAF40] bg-clip-text text-transparent">Khui AI</span>
        </Link>

        <div className="ml-auto flex items-center gap-2">
          {/* Mobile theme switcher */}
          <button
            type="button"
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            aria-label="สลับธีม"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-border/70 bg-card/80 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground desktop:hidden"
          >
            <Moon className="block h-4 w-4 dark:hidden" />
            <Sun className="hidden h-4 w-4 dark:block" />
          </button>

          <Link
            href="/shop"
            className="flex h-9 items-center gap-1.5 rounded-full border border-border/70 bg-card/80 px-3.5 text-sm shadow-sm transition-all hover:border-amber-500/40 hover:bg-amber-500/10"
          >
            <span aria-hidden>🪙</span>
            <span className="font-athiti font-bold text-foreground">{(user?.coins ?? 0).toLocaleString()}</span>
          </Link>

          {/* Notifications Popover */}
          <div className="relative" ref={wrapRef}>
            <button
              type="button"
              onClick={() => setNotifOpen((v) => !v)}
              aria-label="การแจ้งเตือน"
              aria-expanded={notifOpen}
              className={`relative flex h-9 w-9 items-center justify-center rounded-full border transition-all ${
                notifOpen
                  ? 'border-[#F2572B]/50 bg-[#F2572B]/10 text-[#F2572B]'
                  : 'border-border/70 bg-card/80 text-muted-foreground hover:bg-accent hover:text-foreground'
              }`}
            >
              <Bell className="h-4 w-4" />
              {user && <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-[#F2572B]" />}
            </button>

            {notifOpen && (
              <div className="absolute right-0 mt-2 w-72 overflow-hidden rounded-2xl khui-glass p-3 shadow-2xl animate-slide-up">
                <p className="px-2 pb-2 font-athiti text-xs font-bold text-muted-foreground">การแจ้งเตือน &amp; ทางลัด</p>
                {user ? (
                  <div className="space-y-1.5">
                    <Link
                      href="/profile"
                      onClick={() => setNotifOpen(false)}
                      className="flex items-start gap-2.5 rounded-xl bg-muted/50 p-2.5 transition-colors hover:bg-accent"
                    >
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-500">
                        <Flame className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="font-athiti text-sm font-bold text-foreground">
                          เช็คอินรายวัน ({user.streakCount} วัน)
                        </p>
                        <p className="font-athiti text-xs text-muted-foreground">รับคอยน์ฟรีและดูภารกิจวันนี้</p>
                      </div>
                    </Link>
                    <Link
                      href="/collections"
                      onClick={() => setNotifOpen(false)}
                      className="flex items-start gap-2.5 rounded-xl p-2.5 transition-colors hover:bg-accent"
                    >
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-500">
                        <Layers className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="font-athiti text-sm font-bold text-foreground">คลังสะสม R/SR/SSR</p>
                        <p className="font-athiti text-xs text-muted-foreground">ดูการ์ดภารกิจและตัวละครที่บันทึกไว้</p>
                      </div>
                    </Link>
                    <Link
                      href="/creator"
                      onClick={() => setNotifOpen(false)}
                      className="flex items-start gap-2.5 rounded-xl p-2.5 transition-colors hover:bg-accent"
                    >
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#F2572B]/15 text-[#F2572B]">
                        <Sparkles className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="font-athiti text-sm font-bold text-foreground">สร้างตัวละครใหม่</p>
                        <p className="font-athiti text-xs text-muted-foreground">ออกแบบบทบาทสมมติในแบบของคุณ</p>
                      </div>
                    </Link>
                    <Link
                      href="/horoscope"
                      onClick={() => setNotifOpen(false)}
                      className="flex items-start gap-2.5 rounded-xl p-2.5 transition-colors hover:bg-accent"
                    >
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-violet-500/15 text-violet-400">
                        <Gift className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="font-athiti text-sm font-bold text-foreground">เช็คดวงประจำวัน</p>
                        <p className="font-athiti text-xs text-muted-foreground">ดูสีมงคลและเลขนำโชควันนี้</p>
                      </div>
                    </Link>
                  </div>
                ) : (
                  <div className="rounded-xl bg-muted/50 p-3 text-center">
                    <p className="font-athiti text-xs text-muted-foreground">เข้าสู่ระบบเพื่อรับคอยน์ฟรีและแจ้งเตือนภารกิจ</p>
                    <Link
                      href="/login"
                      onClick={() => setNotifOpen(false)}
                      className="mt-2 inline-flex rounded-full khui-gradient px-4 py-1.5 font-athiti text-xs font-bold text-white"
                    >
                      เข้าสู่ระบบ
                    </Link>
                  </div>
                )}
              </div>
            )}
          </div>

          {!isLoading &&
            (user ? (
              <Link href="/profile" aria-label="โปรไฟล์" className="group">
                <span className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full khui-gradient text-sm font-bold text-white ring-2 ring-transparent transition-all group-hover:ring-[#F2572B]/50">
                  {user.avatarUrl ? (
                    <img src={user.avatarUrl} alt={user.username} className="h-full w-full object-cover" draggable={false} />
                  ) : (
                    user.username[0]?.toUpperCase()
                  )}
                </span>
              </Link>
            ) : (
              <Link
                href="/login"
                className="flex h-9 items-center rounded-full khui-gradient px-4 font-athiti text-sm font-bold text-white shadow-md shadow-[#F2572B]/20 transition-opacity hover:opacity-95"
              >
                เข้าสู่ระบบ
              </Link>
            ))}
        </div>
      </div>
    </div>
  );
}
