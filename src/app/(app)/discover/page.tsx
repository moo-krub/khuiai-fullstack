'use client';
import { memo, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Dices, MessageSquare, Search, ShieldCheck, Sparkles, Tag, Trophy, X, Shuffle, Eye, Layers,
} from 'lucide-react';
import { CharacterCard, type CharacterCardData } from '@/components/character-card';
import { CharacterDetailDialog } from '@/components/character-detail-dialog';
import { CharacterRail } from '@/components/character-rail';
import { TagExplorerModal } from '@/components/tag-explorer-modal';
import { RankingsTab } from '@/components/rankings-tab';
import { CreatorTab } from '@/components/creator-tab';
import { UniverseTab } from '@/components/universe-tab';
import { useSiteContent } from '@/lib/use-site-content';

const SAFE_MODE_KEY = 'khuiai:safe-mode';

const CATEGORIES = [
  { emoji: '👨🏻‍✈️', label: 'ตัวละคร' },
  { emoji: '🌍', label: 'จักรวาล' },
  { emoji: '✍🏻', label: 'ครีเอเตอร์' },
  { emoji: '🏆', label: 'จัดอันดับ' },
];

const TABS = [
  { emoji: '🌱', label: 'ใหม่ล่าสุด', key: 'new' },
  { emoji: '🔥', label: 'กำลังมาแรง', key: 'trending' },
  { emoji: '🏆', label: 'ยอดนิยม', key: 'popular' },
  { emoji: '👥', label: 'จากคนที่ติดตาม', key: 'following' },
] as const;

interface ApiCharacter extends CharacterCardData {
  createdAt: string;
}

const PAGE_SIZE = 36;

interface HeroBanner {
  id: string;
  href: string;
  title: string;
  description: string;
  gradientFrom: string;
  gradientTo: string;
}

/** Isolated hero carousel so its 5.5s auto-rotation never re-renders the 297-card grid. */
const HeroCarousel = memo(function HeroCarousel({ items }: { items: HeroBanner[] }) {
  const [banner, setBanner] = useState(0);

  useEffect(() => {
    if (items.length < 2) return;
    const t = setInterval(() => setBanner((b) => (b + 1) % items.length), 5500);
    return () => clearInterval(t);
  }, [items.length]);

  const hero = items[banner];
  if (!hero) return null;

  return (
    <div className="mb-2 mt-3 px-4 md:px-10">
      <Link href={hero.href} className="group block">
        <div
          className="relative flex aspect-[375/96] w-full flex-col justify-center overflow-hidden rounded-2xl border border-white/10 px-6 shadow-lg shadow-black/10 transition-transform duration-300 group-hover:scale-[1.005] md:aspect-[1000/125] md:px-10"
          style={{ background: `linear-gradient(225deg, ${hero.gradientFrom} 0%, ${hero.gradientTo} 100%)` }}
        >
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-black/25 via-transparent to-white/10" />
          <p className="relative font-athiti text-sm font-bold text-white drop-shadow md:text-lg">{hero.title}</p>
          <p className="relative font-athiti text-xs text-white/90 drop-shadow md:text-sm">{hero.description}</p>
        </div>
      </Link>
      <div className="mt-2.5 flex items-center justify-center gap-1.5">
        {items.map((b, i) => (
          <button
            key={b.id}
            type="button"
            onClick={() => setBanner(i)}
            aria-label={`ไปที่แบนเนอร์ ${i + 1}`}
            className={`h-1.5 rounded-full transition-all duration-300 ${
              i === banner ? 'w-5 bg-[#F2572B]' : 'w-1.5 bg-muted-foreground/30 hover:bg-muted-foreground/60'
            }`}
          />
        ))}
      </div>
    </div>
  );
});

export default function DiscoverPage() {
  const router = useRouter();
  const { banners, tags, sections } = useSiteContent();
  const [characters, setCharacters] = useState<ApiCharacter[]>([]);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState('ตัวละคร');
  const [tab, setTab] = useState<(typeof TABS)[number]['key']>('new');
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const deferredSearch = useDeferredValue(searchQuery);
  const [exclusiveOnly, setExclusiveOnly] = useState(false);
  const [safeMode, setSafeMode] = useState(false);
  const [tagModalOpen, setTagModalOpen] = useState(false);
  const [surprise, setSurprise] = useState<ApiCharacter | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const loadMoreRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      setSafeMode(localStorage.getItem(SAFE_MODE_KEY) === '1');
    } catch {
      // ignore storage errors
    }
  }, []);

  useEffect(() => {
    fetch('/api/characters')
      .then((r) => r.json())
      .then((data) => Array.isArray(data) && setCharacters(data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === '/' && document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'TEXTAREA') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
      if (e.key === 'Escape' && surprise) setSurprise(null);
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [surprise]);

  function toggleSafeMode() {
    setSafeMode((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SAFE_MODE_KEY, next ? '1' : '0');
      } catch {
        // ignore
      }
      return next;
    });
  }

  function toggleTag(key: string) {
    setSelectedTags((prev) => (prev.includes(key) ? prev.filter((v) => v !== key) : [...prev, key]));
  }

  // Apply Safe Mode across both rails and grid so 18+ never leaks when enabled.
  const safePool = useMemo(
    () => (safeMode ? characters.filter((c) => !c.isAdult) : characters),
    [characters, safeMode],
  );

  const missionCharacters = useMemo(
    () =>
      safePool
        .filter((c) => (c.questCount ?? 0) > 0)
        .sort((a, b) => (b.questCount ?? 0) - (a.questCount ?? 0) || b.chatCount - a.chatCount)
        .slice(0, 12),
    [safePool],
  );

  const typeFilters = useMemo(() => tags.filter((t) => t.filterRow === 'type'), [tags]);
  const roleFilters = useMemo(() => tags.filter((t) => t.filterRow === 'role'), [tags]);

  const sectionRails = useMemo(() => {
    return sections.map((s) => {
      let items: ApiCharacter[];
      switch (s.source) {
        case 'EXCLUSIVE':
          items = safePool.filter((c) => c.isExclusive).sort((a, b) => b.chatCount - a.chatCount).slice(0, 12);
          break;
        case 'POPULAR':
          items = [...safePool].sort((a, b) => b.chatCount - a.chatCount).slice(0, 12);
          break;
        case 'NEWEST':
          items = [...safePool].sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt)).slice(0, 12);
          break;
        case 'TAG':
          items = safePool.filter((c) => (c.tags ?? '').split(',').includes(s.tagKey ?? '')).slice(0, 12);
          break;
        default:
          items = safePool.slice(0, 12);
      }
      return { ...s, items };
    });
  }, [sections, safePool]);

  const activeFilterCount = selectedTags.length + (exclusiveOnly ? 1 : 0);
  const isSearching = deferredSearch.trim().length > 0 || activeFilterCount > 0;

  const grid = useMemo(() => {
    const q = deferredSearch.trim().toLowerCase();
    const list = safePool.filter((c) => {
      if (exclusiveOnly && !c.isExclusive) return false;
      if (selectedTags.length > 0) {
        const own = (c.tags ?? '').split(',').map((t) => t.trim());
        if (!selectedTags.every((t) => own.includes(t))) return false;
      }
      if (q) {
        const haystack = `${c.name} ${c.tagline ?? ''} ${c.personality ?? ''} ${c.tags ?? ''}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
    if (tab === 'new') list.sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt));
    else list.sort((a, b) => b.chatCount - a.chatCount);
    return list;
  }, [safePool, tab, selectedTags, deferredSearch, exclusiveOnly]);

  // Reset visible window when filters or tab change
  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [tab, selectedTags, deferredSearch, exclusiveOnly, safeMode]);

  // Auto-load next batch smoothly as the user scrolls down
  useEffect(() => {
    const el = loadMoreRef.current;
    if (!el || visibleCount >= grid.length) return;
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisibleCount((v) => Math.min(grid.length, v + PAGE_SIZE));
        }
      },
      { rootMargin: '600px' },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [visibleCount, grid.length]);

  const visibleGrid = useMemo(() => grid.slice(0, visibleCount), [grid, visibleCount]);

  function clearAllFilters() {
    setSearchQuery('');
    setSelectedTags([]);
    setExclusiveOnly(false);
  }

  function pickRandom(excludeId?: string) {
    if (safePool.length === 0) return;
    const pool = safePool.length > 1 && excludeId ? safePool.filter((c) => c.id !== excludeId) : safePool;
    const next = pool[Math.floor(Math.random() * pool.length)];
    setSurprise(next);
  }

  return (
    <div className="min-h-screen bg-background text-foreground pb-12">
      {/* Hero banner carousel */}
      <HeroCarousel items={banners.hero} />

      {/* Category pills */}
      <div className="flex items-center gap-2.5 overflow-x-auto px-4 pb-1 pt-5 no-scrollbar md:overflow-visible md:px-10">
        {CATEGORIES.map((c) => {
          const active = c.label === category;
          return (
            <button
              key={c.label}
              type="button"
              onClick={() => setCategory(c.label)}
              className={`flex flex-shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full px-5 py-2 font-athiti text-sm font-semibold transition-all duration-200 ${
                active
                  ? 'khui-gradient text-white shadow-md shadow-[#F2572B]/25'
                  : 'border border-border/70 bg-card/60 text-foreground/85 hover:border-[#F2572B]/40 hover:bg-accent'
              }`}
            >
              <span aria-hidden>{c.emoji}</span>
              <span>{c.label}</span>
            </button>
          );
        })}

        <Link
          href="/collections"
          className="ml-auto hidden flex-shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-amber-500/35 bg-amber-500/10 px-4 py-2 font-athiti text-xs font-bold text-amber-600 transition-colors hover:bg-amber-500/20 dark:text-amber-400 md:flex"
        >
          <Layers className="h-3.5 w-3.5" />
          คลังสะสม R/SR/SSR
        </Link>
      </div>

      {category === 'จัดอันดับ' ? (
        <RankingsTab />
      ) : category === 'จักรวาล' ? (
        <UniverseTab />
      ) : category === 'ครีเอเตอร์' ? (
        <CreatorTab />
      ) : (
        <>
          {/* Live Search + 7-Facet Tag Explorer + Safe Mode + Surprise */}
          <div className="flex flex-wrap items-center gap-2 px-4 py-3 md:flex-nowrap md:gap-2.5 md:px-10">
            <button
              type="button"
              onClick={() => setTagModalOpen(true)}
              aria-label="แท็กทั้งหมด 7 หมวด"
              title="สำรวจแท็กทั้งหมด 7 หมวด"
              className={`relative flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-2xl border px-3.5 font-athiti text-xs font-bold transition-all ${
                selectedTags.length > 0
                  ? 'border-[#F2572B]/50 bg-[#F2572B]/12 text-[#F2572B]'
                  : 'border-border/70 bg-card/70 text-foreground hover:border-[#F2572B]/40 hover:bg-accent'
              }`}
            >
              <Tag className="h-4 w-4" />
              <span className="hidden sm:inline">แท็ก 7 หมวด</span>
              {selectedTags.length > 0 && (
                <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[#F2572B] px-1 font-barlow text-[10px] font-bold text-white">
                  {selectedTags.length}
                </span>
              )}
            </button>

            <div className="relative flex min-w-[180px] flex-1 items-center">
              <Search className="pointer-events-none absolute left-3.5 h-4 w-4 text-muted-foreground" />
              <input
                ref={searchInputRef}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ค้นหาชื่อตัวละคร นิสัย หรือแท็ก..."
                className="h-11 w-full rounded-2xl border border-border/70 bg-card/80 pl-10 pr-14 font-athiti text-sm text-foreground placeholder:text-muted-foreground shadow-sm transition-all focus:border-[#F2572B]/50 focus:outline-none focus:ring-2 focus:ring-[#F2572B]/15"
              />
              {searchQuery ? (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="ล้างคำค้นหา"
                  className="absolute right-3 flex h-6 w-6 items-center justify-center rounded-full bg-muted text-muted-foreground hover:text-foreground"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              ) : (
                <kbd className="pointer-events-none absolute right-3 hidden rounded-md border border-border/80 bg-muted/60 px-1.5 py-0.5 font-barlow text-[10px] font-semibold text-muted-foreground md:inline-block">
                  /
                </kbd>
              )}
            </div>

            <button
              type="button"
              onClick={toggleSafeMode}
              aria-pressed={safeMode}
              aria-label="ซ่อนเนื้อหา 18+"
              title={safeMode ? 'กำลังซ่อนตัวละคร 18+' : 'กดเพื่อซ่อนตัวละคร 18+'}
              className={`flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-2xl border px-3 font-athiti text-xs font-bold transition-all ${
                safeMode
                  ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-500'
                  : 'border-border/70 bg-card/70 text-muted-foreground hover:border-border hover:text-foreground'
              }`}
            >
              <ShieldCheck className="h-4 w-4" />
              <span className="hidden lg:inline">{safeMode ? 'Safe Mode' : 'ซ่อน 18+'}</span>
            </button>

            <button
              type="button"
              onClick={() => pickRandom()}
              disabled={safePool.length === 0}
              aria-label="สุ่มตัวละคร"
              title="สุ่มตัวละครน่าคุย"
              className="group relative flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-2xl khui-gradient px-3.5 shadow-md shadow-[#F2572B]/25 transition-all duration-200 hover:scale-[1.03] active:scale-95 disabled:opacity-50 md:px-4"
            >
              <Dices className="h-4 w-4 text-white transition-transform duration-300 group-hover:rotate-12" />
              <span className="hidden whitespace-nowrap font-athiti text-sm font-bold text-white md:inline">
                สุ่มตัวละคร
              </span>
            </button>

            <div className="hidden shrink-0 items-center gap-1 rounded-2xl border border-border/70 bg-card/70 p-1 desktop:flex">
              <button
                type="button"
                onClick={() => setExclusiveOnly((v) => !v)}
                aria-label="เฉพาะตัวละคร Exclusive"
                title="เฉพาะตัวละคร Only on Khui AI"
                aria-pressed={exclusiveOnly}
                className={`flex h-9 w-9 items-center justify-center rounded-xl transition-all ${
                  exclusiveOnly
                    ? 'khui-gradient text-white shadow-sm'
                    : 'text-muted-foreground hover:bg-accent hover:text-[#F2572B]'
                }`}
              >
                <Sparkles className="h-4 w-4" />
              </button>
              <Link
                href="/horoscope"
                aria-label="ดวงประจำวัน"
                title="ดวงประจำวัน"
                className="flex h-9 w-9 items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-accent hover:text-violet-400"
              >
                <span aria-hidden className="text-sm">🔮</span>
              </Link>
              <Link
                href="/leaderboard"
                aria-label="ลีดเดอร์บอร์ด"
                title="ตารางอันดับของขวัญ"
                className="flex h-9 w-9 items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-accent hover:text-amber-500"
              >
                <Trophy className="h-4 w-4" />
              </Link>
            </div>
          </div>

          {/* Active Filters Strip */}
          {(isSearching || safeMode) && (
            <div className="mb-2 flex flex-wrap items-center gap-2 px-4 md:px-10">
              <p className="font-athiti text-sm font-semibold text-foreground">
                พบ <span className="text-[#F2572B]">{grid.length}</span> ตัวละคร
                {searchQuery.trim() ? ` สำหรับ “${searchQuery.trim()}”` : ''}
                {safeMode && <span className="ml-1.5 text-xs font-medium text-emerald-500">• ซ่อน 18+ อยู่</span>}
              </p>
              {selectedTags.map((tk) => (
                <button
                  key={tk}
                  type="button"
                  onClick={() => toggleTag(tk)}
                  className="inline-flex items-center gap-1 rounded-full border border-[#F2572B]/35 bg-[#F2572B]/12 px-2.5 py-0.5 font-athiti text-xs font-semibold text-[#F2572B]"
                >
                  {tk}
                  <X className="h-3 w-3" />
                </button>
              ))}
              {isSearching && (
                <button
                  type="button"
                  onClick={clearAllFilters}
                  className="inline-flex items-center gap-1 rounded-full border border-border bg-card px-2.5 py-0.5 font-athiti text-xs text-muted-foreground transition-colors hover:border-[#F2572B]/40 hover:text-foreground"
                >
                  <X className="h-3 w-3" />
                  ล้างตัวกรองทั้งหมด
                </button>
              )}
            </div>
          )}

          {/* Rails (hidden while actively filtering so results appear immediately) */}
          <div className="mt-2 w-full space-y-9">
            {!isSearching && !loading && (
              <>
                {missionCharacters.length > 0 && (
                  <CharacterRail
                    emoji="🎯"
                    title="ตัวละครมีภารกิจ (ปลดล็อกการ์ด R/SR/SSR)"
                    characters={missionCharacters}
                  />
                )}
                {sectionRails.map((s) => (
                  <CharacterRail key={s.key} emoji={s.emoji} title={s.title} characters={s.items} />
                ))}
              </>
            )}

            {/* Tabs + quick filter rows + grid */}
            <div className="space-y-4">
              <div className="sticky top-16 z-30 space-y-2.5 border-b border-border/50 bg-background/85 pb-3 pt-2 backdrop-blur-xl">
                <div className="flex items-center overflow-x-auto px-4 no-scrollbar md:px-10">
                  {TABS.map((t) => {
                    const active = t.key === tab;
                    return (
                      <button
                        key={t.key}
                        type="button"
                        onClick={() => setTab(t.key)}
                        className={`relative flex h-11 flex-shrink-0 items-center justify-center gap-1.5 px-4 font-athiti text-sm font-semibold transition-colors ${
                          active ? 'text-[#F2572B]' : 'text-muted-foreground hover:text-foreground'
                        }`}
                      >
                        <span aria-hidden>{t.emoji}</span>
                        <span>{t.label}</span>
                        {active && (
                          <span className="absolute inset-x-3 bottom-0 h-0.5 rounded-full bg-[#F2572B]" />
                        )}
                      </button>
                    );
                  })}
                </div>

                <div className="space-y-2">
                  <FilterRow label="ประเภท:" options={typeFilters} selected={selectedTags} onToggle={toggleTag} />
                  <FilterRow label="บทบาท:" options={roleFilters} selected={selectedTags} onToggle={toggleTag} />
                </div>
              </div>

              {loading ? (
                <div className="grid grid-cols-2 gap-3.5 px-4 pt-1 sm:grid-cols-3 md:grid-cols-4 md:gap-4 md:px-10 xl:grid-cols-5 2xl:grid-cols-6">
                  {Array.from({ length: 12 }).map((_, i) => (
                    <div key={i} className="space-y-2.5 animate-pulse">
                      <div className="aspect-[160/213] w-full rounded-2xl bg-muted/70" />
                      <div className="h-4 w-3/4 rounded-md bg-muted/70" />
                      <div className="h-3 w-full rounded-md bg-muted/50" />
                    </div>
                  ))}
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-2 gap-3.5 px-4 pt-1 sm:grid-cols-3 md:grid-cols-4 md:gap-4 md:px-10 xl:grid-cols-5 2xl:grid-cols-6">
                    {visibleGrid.map((c, i) => (
                      <CharacterCard key={c.id} character={c} index={i} />
                    ))}
                  </div>
                  {visibleCount < grid.length && (
                    <div ref={loadMoreRef} className="flex justify-center pt-6">
                      <button
                        type="button"
                        onClick={() => setVisibleCount((v) => Math.min(grid.length, v + PAGE_SIZE))}
                        className="rounded-full border border-border/80 bg-card/80 px-6 py-2 font-athiti text-xs font-bold text-foreground transition-colors hover:border-[#F2572B]/50 hover:text-[#F2572B]"
                      >
                        โหลดเพิ่ม ({visibleCount}/{grid.length})
                      </button>
                    </div>
                  )}
                </>
              )}

              {!loading && grid.length === 0 && (
                <div className="mx-auto max-w-md px-4 py-16 text-center">
                  <p className="font-athiti text-base font-bold text-foreground">ไม่พบตัวละครที่ตรงเงื่อนไข</p>
                  <p className="mt-1 font-athiti text-sm text-muted-foreground">
                    ลองเปลี่ยนคำค้นหา ปิด Safe Mode หรือล้างตัวกรองเพื่อดูตัวละครทั้งหมด
                  </p>
                  {isSearching && (
                    <button
                      type="button"
                      onClick={clearAllFilters}
                      className="mt-4 inline-flex items-center gap-1.5 rounded-full khui-gradient px-5 py-2 font-athiti text-sm font-bold text-white shadow-md shadow-[#F2572B]/20"
                    >
                      <X className="h-4 w-4" />
                      ล้างตัวกรอง
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {/* 7-Facet Tag Explorer Modal */}
      {tagModalOpen && (
        <TagExplorerModal
          tags={tags}
          selected={selectedTags}
          safeMode={safeMode}
          onToggleTag={toggleTag}
          onToggleSafeMode={toggleSafeMode}
          onClearAll={clearAllFilters}
          onClose={() => setTagModalOpen(false)}
        />
      )}

      {/* Surprise Character Modal */}
      {surprise && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm animate-fade-in"
          onClick={() => setSurprise(null)}
          role="presentation"
        >
          <div
            className="w-full max-w-sm overflow-hidden rounded-3xl khui-glass shadow-2xl animate-slide-up"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label="ตัวละครสุ่ม"
          >
            <div className="relative aspect-[4/3] w-full overflow-hidden bg-muted">
              {surprise.avatarUrl ? (
                <img src={surprise.avatarUrl} alt={surprise.name} className="h-full w-full object-cover" />
              ) : (
                <div className="h-full w-full khui-gradient opacity-60" />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-card via-card/15 to-transparent" />
              <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-black/60 px-2.5 py-1 font-athiti text-xs font-bold text-white backdrop-blur-md">
                <Dices className="h-3.5 w-3.5 text-[#FAAF40]" />
                สุ่มได้คนนี้!
              </span>
              <button
                type="button"
                onClick={() => setSurprise(null)}
                aria-label="ปิด"
                className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-md hover:bg-black/75"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-5">
              <h3 className="font-athiti text-xl font-bold text-foreground">{surprise.name}</h3>
              <p className="mt-1 line-clamp-3 font-athiti text-sm text-muted-foreground">
                {surprise.tagline || surprise.personality}
              </p>

              <div className="mt-5 flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const id = surprise.id;
                    setSurprise(null);
                    router.push(`/chat?character=${id}`);
                  }}
                  className="flex w-full items-center justify-center gap-2 rounded-full khui-gradient py-2.5 font-athiti text-sm font-bold text-white shadow-lg shadow-[#F2572B]/25 transition-opacity hover:opacity-95"
                >
                  <MessageSquare className="h-4 w-4" />
                  เริ่มคุยเลย
                </button>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => pickRandom(surprise.id)}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-full border border-border/80 bg-muted/40 py-2 font-athiti text-xs font-bold text-foreground transition-colors hover:bg-accent"
                  >
                    <Shuffle className="h-3.5 w-3.5" />
                    สุ่มใหม่
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const id = surprise.id;
                      setSurprise(null);
                      setDetailId(id);
                    }}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-full border border-border/80 bg-muted/40 py-2 font-athiti text-xs font-bold text-foreground transition-colors hover:bg-accent"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    ดูโปรไฟล์
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {detailId && <CharacterDetailDialog characterId={detailId} onClose={() => setDetailId(null)} />}
    </div>
  );
}

function FilterRow({
  label,
  options,
  selected,
  onToggle,
}: {
  label: string;
  options: { key: string; label: string }[];
  selected: string[];
  onToggle: (value: string) => void;
}) {
  if (options.length === 0) return null;
  return (
    <div className="flex items-center gap-2 px-4 md:px-10">
      <span className="flex-shrink-0 whitespace-nowrap font-athiti text-xs font-bold text-muted-foreground">
        {label}
      </span>
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
        {options.map((o) => {
          const active = selected.includes(o.key);
          return (
            <button
              key={o.key}
              type="button"
              onClick={() => onToggle(o.key)}
              className={`flex h-7 flex-shrink-0 items-center rounded-full px-3 font-athiti text-xs font-semibold transition-all ${
                active
                  ? 'khui-gradient text-white shadow-sm shadow-[#F2572B]/20'
                  : 'border border-border/70 bg-card/60 text-foreground/85 hover:border-[#F2572B]/40 hover:bg-accent'
              }`}
            >
              {o.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
