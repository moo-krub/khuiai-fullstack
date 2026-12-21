'use client';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Bookmark, Check, Coins, Layers, Loader2, Lock, Sparkles, Trophy,
} from 'lucide-react';
import { useAuth } from '@/lib/auth-context';
import { loginWithNext } from '@/lib/next-path';
import { CharacterCard, type CharacterCardData } from '@/components/character-card';
import { CharacterDetailDialog } from '@/components/character-detail-dialog';

interface CollectionQuest {
  id: string;
  title: string;
  description: string | null;
  rewardCoins: number;
  rarity: 'SSR' | 'SR' | 'R';
  isCompleted: boolean;
  completedAt: string | null;
  character: {
    id: string;
    name: string;
    tagline: string | null;
    avatarUrl: string | null;
    isAdult: boolean;
    tags: string | null;
  };
}

interface CollectionResponse {
  quests: CollectionQuest[];
  bookmarks: CharacterCardData[];
  stats: {
    unlockedCount: number;
    totalCount: number;
    bookmarkCount: number;
    ssrCount: number;
  };
}

const RARITY_FILTERS = ['ทั้งหมด', 'SSR', 'SR', 'R', 'ปลดล็อกแล้ว'] as const;
type RarityFilter = (typeof RARITY_FILTERS)[number];

const RARITY_BADGE = {
  SSR: 'border-amber-400/60 bg-gradient-to-r from-amber-500 to-orange-500 text-white',
  SR: 'border-violet-400/50 bg-gradient-to-r from-violet-500 to-fuchsia-500 text-white',
  R: 'border-sky-400/40 bg-sky-500/90 text-white',
} as const;

export default function CollectionsPage() {
  const { token, isLoading: authLoading } = useAuth();
  const router = useRouter();
  const [data, setData] = useState<CollectionResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'quests' | 'bookmarks'>('quests');
  const [filter, setFilter] = useState<RarityFilter>('ทั้งหมด');
  const [openCharId, setOpenCharId] = useState<string | null>(null);

  useEffect(() => {
    if (authLoading) return;
    if (!token) {
      router.push(loginWithNext());
      return;
    }
    let alive = true;
    setLoading(true);
    fetch('/api/collections', { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => (r.ok ? r.json() : null))
      .then((body) => {
        if (alive && body && Array.isArray(body.quests)) setData(body);
      })
      .catch(() => {})
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [token, authLoading, router]);

  // Refresh when closing a character dialog in case the reader unlocked a quest or toggled bookmark.
  function handleCloseDialog() {
    setOpenCharId(null);
    if (!token) return;
    fetch('/api/collections', { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => (r.ok ? r.json() : null))
      .then((body) => {
        if (body && Array.isArray(body.quests)) setData(body);
      })
      .catch(() => {});
  }

  const visibleQuests = useMemo(() => {
    const list = data?.quests ?? [];
    if (filter === 'ทั้งหมด') return list;
    if (filter === 'ปลดล็อกแล้ว') return list.filter((q) => q.isCompleted);
    return list.filter((q) => q.rarity === filter);
  }, [data, filter]);

  if (authLoading || loading) {
    return (
      <div className="flex min-h-[calc(100svh-4rem)] items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-[#F2572B]" />
      </div>
    );
  }

  const stats = data?.stats ?? { unlockedCount: 0, totalCount: 0, bookmarkCount: 0, ssrCount: 0 };

  return (
    <div className="min-h-screen bg-background px-4 py-8 text-foreground khui-ambient md:px-10">
      <div className="mx-auto max-w-6xl space-y-6">
        {/* Hero Header */}
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <div className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-amber-500/35 bg-amber-500/10 px-3 py-0.5 font-barlow text-[11px] font-bold tracking-wider text-amber-500">
              <Sparkles className="h-3.5 w-3.5" />
              DREAM COLLECTION
            </div>
            <h1 className="font-athiti text-3xl font-bold tracking-tight text-foreground">คลังสะสมของฉัน</h1>
            <p className="mt-1 font-athiti text-sm text-muted-foreground">
              สะสมการ์ดภารกิจระดับ R / SR / SSR และตัวละครที่คุณบันทึกไว้ทั้งหมด
            </p>
          </div>
          <Link
            href="/discover"
            className="inline-flex w-fit items-center gap-2 rounded-full border border-border/80 bg-card/80 px-5 py-2 font-athiti text-sm font-bold text-foreground transition-colors hover:border-[#F2572B]/40 hover:bg-accent"
          >
            ออกสำรวจเพิ่ม
          </Link>
        </div>

        {/* Summary Stats */}
        <div className="grid grid-cols-3 gap-3 md:gap-4">
          <div className="rounded-3xl khui-glass p-4 md:p-5">
            <div className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-muted-foreground font-athiti">
              <Layers className="h-4 w-4 text-[#F2572B]" />
              การ์ดที่ปลดล็อก
            </div>
            <p className="font-barlow text-2xl font-bold text-foreground md:text-3xl">
              {stats.unlockedCount}
              <span className="text-base font-medium text-muted-foreground"> / {stats.totalCount}</span>
            </p>
          </div>
          <div className="rounded-3xl khui-glass p-4 md:p-5">
            <div className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-muted-foreground font-athiti">
              <Trophy className="h-4 w-4 text-amber-500" />
              ระดับ SSR
            </div>
            <p className="font-barlow text-2xl font-bold text-amber-500 md:text-3xl">{stats.ssrCount}</p>
          </div>
          <div className="rounded-3xl khui-glass p-4 md:p-5">
            <div className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-muted-foreground font-athiti">
              <Bookmark className="h-4 w-4 text-rose-500" />
              บันทึกไว้
            </div>
            <p className="font-barlow text-2xl font-bold text-foreground md:text-3xl">{stats.bookmarkCount}</p>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/60 pb-2">
          <div className="flex items-center gap-1">
            {([
              { key: 'quests', label: 'การ์ดภารกิจ & Rarity', count: stats.totalCount },
              { key: 'bookmarks', label: 'ตัวละครที่บันทึกไว้', count: stats.bookmarkCount },
            ] as const).map((t) => {
              const active = tab === t.key;
              return (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setTab(t.key)}
                  className={`relative px-4 pb-2 font-athiti text-sm font-bold transition-colors ${
                    active ? 'text-[#F2572B]' : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {t.label} ({t.count})
                  {active && <span className="absolute inset-x-3 -bottom-2 h-0.5 rounded-full bg-[#F2572B]" />}
                </button>
              );
            })}
          </div>

          {tab === 'quests' && (
            <div className="flex flex-wrap gap-1.5">
              {RARITY_FILTERS.map((rf) => {
                const active = filter === rf;
                return (
                  <button
                    key={rf}
                    type="button"
                    onClick={() => setFilter(rf)}
                    className={`rounded-full px-3 py-1 font-athiti text-xs font-bold transition-all ${
                      active
                        ? 'khui-gradient text-white shadow-sm'
                        : 'border border-border/70 bg-card/70 text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    {rf}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Quests Gallery */}
        {tab === 'quests' ? (
          visibleQuests.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-border/80 bg-card/40 py-16 text-center">
              <p className="font-athiti text-sm text-muted-foreground">ยังไม่มีการ์ดในหมวดนี้</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5">
              {visibleQuests.map((q) => (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => setOpenCharId(q.character.id)}
                  className={`group flex flex-col overflow-hidden rounded-2xl border text-left transition-all duration-200 hover:-translate-y-1 hover:shadow-xl ${
                    q.isCompleted
                      ? 'border-emerald-500/40 bg-card shadow-emerald-500/10'
                      : 'border-border/70 bg-card/70 hover:border-[#F2572B]/45'
                  }`}
                >
                  <div className="relative aspect-[3/4] w-full overflow-hidden bg-muted">
                    {q.character.avatarUrl ? (
                      <img
                        src={q.character.avatarUrl}
                        alt={q.title}
                        className={`h-full w-full object-cover transition-all duration-300 ${
                          q.isCompleted
                            ? 'scale-100 blur-0 group-hover:scale-105'
                            : 'scale-110 blur-md brightness-50 group-hover:blur-sm'
                        }`}
                      />
                    ) : (
                      <div className="h-full w-full khui-gradient opacity-50" />
                    )}

                    <span
                      className={`absolute left-2 top-2 rounded-full border px-2 py-0.5 font-barlow text-[10px] font-extrabold shadow ${RARITY_BADGE[q.rarity]}`}
                    >
                      {q.rarity}
                    </span>

                    {q.isCompleted ? (
                      <span className="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500 text-white shadow">
                        <Check className="h-3.5 w-3.5" />
                      </span>
                    ) : (
                      <span className="absolute inset-0 flex items-center justify-center">
                        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-md">
                          <Lock className="h-4 w-4" />
                        </span>
                      </span>
                    )}

                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent p-2.5">
                      <span className="inline-flex items-center gap-1 font-barlow text-[11px] font-bold text-amber-400">
                        <Coins className="h-3 w-3" />
                        +{q.rewardCoins}
                      </span>
                    </div>
                  </div>

                  <div className="p-3">
                    <p className="line-clamp-1 font-athiti text-xs font-bold text-foreground">{q.title}</p>
                    <p className="mt-0.5 line-clamp-1 font-athiti text-[11px] text-muted-foreground">
                      {q.character.name}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )
        ) : (
          /* Bookmarks Tab */
          (data?.bookmarks.length ?? 0) === 0 ? (
            <div className="rounded-3xl border border-dashed border-border/80 bg-card/40 py-16 text-center">
              <p className="font-athiti text-base font-bold text-foreground">ยังไม่มีตัวละครที่บันทึกไว้</p>
              <p className="mt-1 font-athiti text-sm text-muted-foreground">
                กดปุ่ม “บันทึก” ในหน้ารายละเอียดตัวละครเพื่อเก็บไว้ในคลังสะสมของคุณ
              </p>
              <Link
                href="/discover"
                className="mt-4 inline-flex rounded-full khui-gradient px-6 py-2 font-athiti text-sm font-bold text-white shadow-md shadow-[#F2572B]/25"
              >
                ไปสำรวจตัวละคร
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5">
              {data?.bookmarks.map((c, i) => (
                <CharacterCard key={c.id} character={c} index={i} />
              ))}
            </div>
          )
        )}
      </div>

      {openCharId && <CharacterDetailDialog characterId={openCharId} onClose={handleCloseDialog} />}
    </div>
  );
}
