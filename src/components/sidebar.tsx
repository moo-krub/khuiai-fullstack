'use client';
import { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/lib/auth-context';
import {
  Archive, ChevronRight, Code, Compass, Globe, Layers, Link2,
  MessageSquare, Moon, Plus, Search, Sun, Trash2, X, Sparkles,
} from 'lucide-react';
import { useTheme } from 'next-themes';
import { useSiteContent } from '@/lib/use-site-content';
import { ACTIVE_CONVERSATION_CHANGED, CHAT_LIST_CHANGED, CHAT_ZEN_CHANGED, notifyChatListChanged } from '@/lib/chat-events';

interface ChatItem {
  id: string;
  title: string;
  avatarUrl?: string | null;
}

/** Desktop-only left sidebar: brand, promo banner, coin balance, quick actions, chat list. */
export function Sidebar() {
  const { user, token } = useAuth();
  const { theme, setTheme } = useTheme();
  const { banners } = useSiteContent();
  const [banner, setBanner] = useState(0);
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState<'private' | 'universe'>('private');
  const [showArchived, setShowArchived] = useState(false);
  const [chats, setChats] = useState<ChatItem[]>([]);
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [codeModalOpen, setCodeModalOpen] = useState(false);
  const [promoCode, setPromoCode] = useState('');
  const [codeFeedback, setCodeFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [rustOnline, setRustOnline] = useState(false);
  const [chatZen, setChatZen] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    const syncZen = () => {
      try {
        setChatZen(localStorage.getItem('khuiai:chat-theme-mode') === 'zen');
      } catch {
        setChatZen(false);
      }
    };
    syncZen();
    const onZen = (e: Event) => {
      const detail = (e as CustomEvent<{ zen?: boolean }>).detail;
      if (typeof detail?.zen === 'boolean') setChatZen(detail.zen);
      else syncZen();
    };
    window.addEventListener(CHAT_ZEN_CHANGED, onZen);
    return () => window.removeEventListener(CHAT_ZEN_CHANGED, onZen);
  }, []);

  useEffect(() => {
    fetch('/api/engine/status', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setRustOnline(Boolean(d?.online)))
      .catch(() => setRustOnline(false));
  }, []);

  useEffect(() => {
    if (banners.sidebar.length < 2) return;
    const t = setInterval(() => setBanner((b) => (b + 1) % banners.sidebar.length), 5500);
    return () => clearInterval(t);
  }, [banners.sidebar.length]);

  useEffect(() => {
    function onChanged() { setRefreshKey((k) => k + 1); }
    window.addEventListener(CHAT_LIST_CHANGED, onChanged);
    return () => window.removeEventListener(CHAT_LIST_CHANGED, onChanged);
  }, []);

  // Keep active ?conversation= highlight in sync across soft navigations & lazy chat creation
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    setActiveConvId(params.get('conversation'));
  }, [pathname, refreshKey]);

  useEffect(() => {
    function onActiveChanged(e: Event) {
      const detail = (e as CustomEvent<{ conversationId?: string | null }>).detail;
      setActiveConvId(detail?.conversationId ?? null);
    }
    window.addEventListener(ACTIVE_CONVERSATION_CHANGED, onActiveChanged);
    return () => window.removeEventListener(ACTIVE_CONVERSATION_CHANGED, onActiveChanged);
  }, []);

  useEffect(() => {
    if (!user || !token) { setChats([]); return; }
    // Only show real conversations that have at least 1 message (no empty ghost chats!)
    const url = showArchived ? '/api/conversations?archived=true&hasMessages=true' : '/api/conversations?hasMessages=true';
    fetch(url, { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => {
        if (!Array.isArray(data)) return;
        setChats(
          data.map((c: any) => ({
            id: c.id,
            title: c.character?.name ?? c.title ?? 'แชท',
            avatarUrl: c.character?.avatarUrl ?? null,
          })),
        );
      })
      .catch(() => {});
  }, [user, token, pathname, refreshKey, showArchived]);

  async function handleDeleteChat(id: string) {
    if (!token || deletingId) return;
    if (confirmDeleteId !== id) {
      setConfirmDeleteId(id);
      return;
    }
    setDeletingId(id);
    try {
      const res = await fetch(`/api/conversations/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        setChats((prev) => prev.filter((c) => c.id !== id));
        setConfirmDeleteId(null);
        notifyChatListChanged();
        if (activeConvId === id) {
          setActiveConvId(null);
          router.replace('/chat');
        }
      }
    } finally {
      setDeletingId(null);
    }
  }

  useEffect(() => {
    if (!codeModalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setCodeModalOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [codeModalOpen]);

  function submitPromoCode(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = promoCode.trim();
    if (!cleaned) return;
    setCodeFeedback({
      type: 'err',
      text: `ไม่พบโค้ดกิจกรรม "${cleaned}" ที่เปิดใช้งานอยู่ในขณะนี้`,
    });
  }

  const visible = chats.filter((c) => c.title.toLowerCase().includes(query.toLowerCase()));
  const active = banners.sidebar[banner];
  const isDiscover = pathname === '/discover';
  const isCreator = pathname === '/creator';
  const isCollections = pathname === '/collections';
  const isChatRoute = pathname === '/chat' || pathname.startsWith('/chat/');

  if (isChatRoute && chatZen) return null;

  return (
    <>
      <aside className="sticky top-0 hidden h-screen w-64 min-w-64 max-w-64 flex-col border-r border-border/60 bg-card/50 backdrop-blur-xl desktop:flex">
        {/* Brand */}
        <div className="flex h-16 items-center gap-2 px-4">
          <Link href="/discover" className="flex items-center gap-2 font-athiti text-xl font-bold tracking-tight">
            <span className="flex h-7 w-7 items-center justify-center rounded-xl khui-gradient text-xs font-extrabold text-white shadow-md shadow-[#F2572B]/25">
              K
            </span>
            <span className="bg-gradient-to-r from-[#EE4036] via-[#F2572B] to-[#FAAF40] bg-clip-text text-transparent">
              Khui AI
            </span>
          </Link>
          <button
            type="button"
            onClick={() => { setCodeModalOpen(true); setCodeFeedback(null); setPromoCode(''); }}
            className="ml-auto flex h-8 items-center gap-1 rounded-full border border-border/80 bg-background/70 px-2.5 text-xs text-muted-foreground shadow-sm transition-all hover:border-[#F2572B]/40 hover:text-foreground"
          >
            <Code className="h-3 w-3" />
            <span className="font-athiti font-medium">กรอกโค้ด</span>
          </button>
        </div>

        <div className="flex min-h-0 w-full flex-grow flex-col space-y-3 overflow-y-auto px-3.5 py-2.5 no-scrollbar">
          {/* Promo banner */}
          {active && (
            <div className="w-full">
              <Link href={active.href} className="group block">
                <div className="relative flex min-h-[74px] w-full items-center justify-between gap-2 overflow-hidden rounded-2xl border border-white/10 bg-[#18181b] p-3.5 text-left transition-transform duration-200 group-hover:-translate-y-0.5">
                  <div
                    className="absolute inset-0 opacity-45 transition-opacity duration-200 group-hover:opacity-60"
                    style={{ background: `linear-gradient(225deg, ${active.gradientFrom} 0%, ${active.gradientTo} 100%)` }}
                  />
                  <div className="relative flex w-[82%] flex-col items-start gap-0.5">
                    <p className="font-athiti text-sm font-bold text-white leading-snug">{active.title}</p>
                    <p className="line-clamp-2 max-w-full text-[11px] text-white/80">{active.description}</p>
                  </div>
                  <ChevronRight className="relative h-4 w-4 shrink-0 text-white/80 transition-transform group-hover:translate-x-0.5" />
                </div>
              </Link>
              <div className="mt-2 flex justify-center gap-1.5">
                {banners.sidebar.map((b, i) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => setBanner(i)}
                    aria-label={`ไปที่แบนเนอร์ ${i + 1}`}
                    className={`h-1 rounded-full transition-all duration-300 ${
                      i === banner ? 'w-4 bg-[#F2572B]' : 'w-1 bg-muted-foreground/30 hover:bg-muted-foreground/60'
                    }`}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Coin balance */}
          <Link href="/shop" className="group block">
            <div className="flex h-11 w-full items-center justify-between gap-3 rounded-2xl border border-border/70 bg-background/80 px-3.5 shadow-sm transition-all hover:border-amber-500/40 hover:bg-amber-500/5">
              <div className="flex items-center gap-1.5 font-athiti text-sm">
                <span aria-hidden>🪙</span>
                <span className="font-bold text-foreground">{(user?.coins ?? 0).toLocaleString()}</span>
                <span className="text-xs text-muted-foreground">คอยน์</span>
              </div>
              <span className="flex h-6 items-center justify-center rounded-full bg-amber-500/15 px-3 font-athiti text-xs font-bold text-amber-600 transition-colors group-hover:bg-amber-500 group-hover:text-white dark:text-amber-400">
                เติม
              </span>
            </div>
          </Link>

          {/* Quick actions */}
          <div className="flex flex-col gap-1.5">
            <Link
              href="/discover"
              className={`flex h-9 w-full items-center justify-center gap-1.5 rounded-xl border px-4 font-athiti text-sm font-bold transition-all ${
                isDiscover
                  ? 'border-[#F2572B]/40 bg-[#F2572B]/10 text-[#F2572B]'
                  : 'border-border/70 bg-background/60 text-foreground hover:bg-accent'
              }`}
            >
              <Compass className="h-4 w-4" />
              <span>สำรวจตัวละคร</span>
            </Link>
            <Link
              href="/collections"
              className={`flex h-9 w-full items-center justify-center gap-1.5 rounded-xl border px-4 font-athiti text-sm font-bold transition-all ${
                isCollections
                  ? 'border-amber-500/45 bg-amber-500/12 text-amber-500'
                  : 'border-border/70 bg-background/60 text-foreground hover:bg-accent'
              }`}
            >
              <Layers className="h-4 w-4" />
              <span>คลังสะสม</span>
            </Link>
            <Link
              href="/creator"
              className={`flex h-9 w-full items-center justify-center gap-1.5 rounded-xl px-4 font-athiti text-sm font-bold text-white shadow-md shadow-[#F2572B]/20 transition-all hover:opacity-95 active:scale-[0.98] ${
                isCreator ? 'ring-2 ring-[#FAAF40]/60 khui-gradient' : 'khui-gradient'
              }`}
            >
              <Plus className="h-4 w-4" />
              <span>สร้างตัวละคร</span>
            </Link>
          </div>

          {/* Chat list */}
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-border/60 bg-background/50">
            <div className="flex h-10 w-full shrink-0 border-b border-border/60">
              {([['private', 'แชทส่วนตัว'], ['universe', 'จักรวาล']] as const).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setTab(key)}
                  className={`relative h-full w-full font-athiti text-xs font-bold transition-colors duration-200 ${
                    tab === key ? 'text-foreground' : 'text-muted-foreground hover:text-foreground/80'
                  }`}
                >
                  {label}
                  {tab === key && (
                    <span className="absolute bottom-0 left-1/2 h-0.5 w-8 -translate-x-1/2 rounded-full bg-[#F2572B]" />
                  )}
                </button>
              ))}
            </div>

            <div className="flex min-h-0 flex-1 flex-col gap-2 px-2 pb-2">
              <div className="mt-2 flex h-9 shrink-0 items-center gap-1.5">
                <div className="relative min-w-0 flex-1">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                  <input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={showArchived ? 'ค้นหาแชทที่จัดเก็บ...' : 'ค้นหาแชท...'}
                    className="h-9 w-full rounded-xl border border-border/60 bg-muted/40 pl-8 pr-3 font-athiti text-xs text-foreground placeholder:text-muted-foreground focus:border-[#F2572B]/50 focus:outline-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setShowArchived((v) => !v)}
                  title={showArchived ? 'กลับไปแชทปกติ' : 'ดูแชทที่จัดเก็บ'}
                  aria-label={showArchived ? 'กลับไปแชทปกติ' : 'ดูแชทที่จัดเก็บ'}
                  aria-pressed={showArchived}
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition-all ${
                    showArchived
                      ? 'border-[#F2572B]/50 bg-[#F2572B]/15 text-[#F2572B]'
                      : 'border-border/60 bg-muted/40 text-muted-foreground hover:bg-accent hover:text-foreground'
                  }`}
                >
                  <Archive className="h-3.5 w-3.5" />
                </button>
              </div>

              {showArchived && (
                <p className="px-1 font-athiti text-[11px] font-medium text-[#F2572B]">
                  กำลังดูแชทที่จัดเก็บ
                </p>
              )}

              <div className="min-h-0 flex-1 overflow-y-auto no-scrollbar">
                {tab === 'private' && visible.length > 0 ? (
                  visible.map((c) => {
                    const isActive = activeConvId === c.id;
                    const confirming = confirmDeleteId === c.id;
                    return (
                      <div
                        key={c.id}
                        onMouseLeave={() => confirming && setConfirmDeleteId(null)}
                        className={`group/chat my-0.5 flex w-full items-center gap-1 rounded-xl p-1 pr-1.5 transition-all ${
                          isActive
                            ? 'bg-[#F2572B]/14 text-foreground ring-1 ring-[#F2572B]/35'
                            : 'text-foreground/90 hover:bg-accent/70'
                        }`}
                      >
                        <Link
                          href={`/chat?conversation=${c.id}`}
                          onClick={() => setActiveConvId(c.id)}
                          className="flex min-w-0 flex-1 items-center gap-2.5 p-0.5"
                        >
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full khui-gradient text-xs font-bold text-white ring-1 ring-border/50">
                            {c.avatarUrl ? (
                              <img src={c.avatarUrl} alt={c.title} className="h-full w-full object-cover" draggable={false} />
                            ) : (
                              c.title.slice(0, 1)
                            )}
                          </span>
                          <span className="truncate font-athiti text-sm font-medium">{c.title}</span>
                        </Link>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            handleDeleteChat(c.id);
                          }}
                          disabled={deletingId === c.id}
                          aria-label={confirming ? 'กดอีกครั้งเพื่อยืนยันลบแชท' : 'ลบแชทนี้'}
                          title={confirming ? 'กดอีกครั้งเพื่อยืนยันลบถาวร' : 'ลบแชทนี้'}
                          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition-all ${
                            confirming
                              ? 'bg-destructive text-white opacity-100'
                              : 'text-muted-foreground opacity-0 hover:bg-destructive/15 hover:text-destructive group-hover/chat:opacity-100 focus:opacity-100'
                          }`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    );
                  })
                ) : (
                  <p className="px-2 py-8 text-center font-athiti text-xs text-muted-foreground leading-relaxed">
                    {tab === 'private'
                      ? showArchived
                        ? 'ยังไม่มีแชทที่จัดเก็บ'
                        : 'ยังไม่มีแชท\nเลือกตัวละครเพื่อเริ่มคุยได้เลย'
                      : 'โหมดจักรวาลกำลังพัฒนา เร็ว ๆ นี้'}
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex min-h-14 shrink-0 flex-row items-center justify-between gap-2 border-t border-border/60 px-3.5 py-2">
          <div className="flex flex-row items-center gap-0.5">
            <a
              href="https://discord.com"
              target="_blank"
              rel="noreferrer"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              aria-label="Discord"
            >
              <MessageSquare className="h-3.5 w-3.5" />
            </a>
            <a
              href="https://facebook.com"
              target="_blank"
              rel="noreferrer"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              aria-label="Community"
            >
              <Globe className="h-3.5 w-3.5" />
            </a>
            <Link
              href="/horoscope"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              aria-label="ดวงประจำวัน"
              title="ดวงประจำวัน"
            >
              <Link2 className="h-3.5 w-3.5" />
            </Link>
            <button
              type="button"
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              aria-label="สลับธีม"
              title="สลับธีม สว่าง/มืด"
            >
              <Moon className="block h-3.5 w-3.5 dark:hidden" />
              <Sun className="hidden h-3.5 w-3.5 dark:block" />
            </button>
            <Link
              href="/profile"
              title={rustOnline ? 'Rust Core Engine ออนไลน์ (port 4001)' : 'Rust Core Engine (TS Fallback)'}
              aria-label="สถานะ Rust Core Engine"
              className="ml-0.5 flex h-7 items-center gap-1 rounded-full border border-border/60 bg-background/60 px-2 text-[11px] font-bold transition-colors hover:border-orange-500/40"
            >
              <span aria-hidden>🦀</span>
              <span className={`h-1.5 w-1.5 rounded-full ${rustOnline ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'}`} />
            </Link>
          </div>
          <Link
            href="/th/terms-and-policy"
            className="shrink-0 whitespace-nowrap font-athiti text-[11px] text-muted-foreground transition-colors hover:text-foreground"
          >
            ข้อกำหนดฯ
          </Link>
        </div>
      </aside>

      {/* Redeem Code Modal */}
      {codeModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm animate-fade-in"
          onClick={() => setCodeModalOpen(false)}
          role="presentation"
        >
          <div
            className="w-full max-w-sm rounded-3xl khui-glass p-6 shadow-2xl animate-slide-up"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label="กรอกโค้ดกิจกรรม"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-[#F2572B]/15 text-[#F2572B]">
                  <Sparkles className="h-4 w-4" />
                </span>
                <h3 className="font-athiti text-lg font-bold text-foreground">กรอกโค้ดรับของรางวัล</h3>
              </div>
              <button
                type="button"
                onClick={() => setCodeModalOpen(false)}
                aria-label="ปิด"
                className="flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-2 font-athiti text-xs text-muted-foreground">
              กรอกโค้ดจากกิจกรรมหรือพาร์ทเนอร์เพื่อรับคอยน์และไอเทมพิเศษ
            </p>
            <form onSubmit={submitPromoCode} className="mt-4 space-y-3">
              <input
                value={promoCode}
                onChange={(e) => { setPromoCode(e.target.value); setCodeFeedback(null); }}
                placeholder="เช่น KHUI2027"
                autoFocus
                className="h-11 w-full rounded-xl border border-border bg-background px-4 font-barlow text-sm uppercase tracking-wider text-foreground placeholder:normal-case placeholder:tracking-normal placeholder:text-muted-foreground focus:border-[#F2572B]/60 focus:outline-none focus:ring-2 focus:ring-[#F2572B]/20"
              />
              {codeFeedback && (
                <p className={`font-athiti text-xs ${codeFeedback.type === 'ok' ? 'text-emerald-500' : 'text-amber-500'}`}>
                  {codeFeedback.text}
                </p>
              )}
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setCodeModalOpen(false)}
                  className="flex-1 rounded-xl border border-border py-2.5 font-athiti text-sm font-semibold text-foreground hover:bg-accent"
                >
                  ปิด
                </button>
                <button
                  type="submit"
                  disabled={!promoCode.trim()}
                  className="flex-1 rounded-xl khui-gradient py-2.5 font-athiti text-sm font-bold text-white shadow-md shadow-[#F2572B]/20 transition-opacity hover:opacity-95 disabled:opacity-40"
                >
                  ยืนยันโค้ด
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
