'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  X, Heart, Bookmark, Flag, MessageSquare, Gift, ChevronLeft, ChevronRight,
  Coins, Check, Users, Sparkles, Flame, Lock, AlertTriangle, UserRound,
} from 'lucide-react';
import { useAuth } from '@/lib/auth-context';
import { loginWithNext } from '@/lib/next-path';
import { compactNumber } from '@/lib/i18n';
import { questRarity } from '@/lib/persona';
import { ReportDialog } from './report-dialog';
import { CharacterComments } from './character-comments';

interface RelatedChar {
  id: string;
  name: string;
  tagline?: string | null;
  avatarUrl?: string | null;
  chatCount: number;
  isAdult?: boolean;
  isExclusive?: boolean;
}

interface DetailCharacter {
  id: string;
  name: string;
  tagline?: string | null;
  personality: string;
  background?: string | null;
  greeting?: string | null;
  scenario?: string | null;
  roleTemplate?: string | null;
  avatarUrl?: string | null;
  chatCount: number;
  likeCount: number;
  messageCount: number;
  giftCount: number;
  isAdult: boolean;
  relationshipStatus?: string | null;
  initialRomance?: number;
  initialIntimacy?: number;
  tags?: string | null;
  creator?: { id: string; username: string; displayName?: string | null; avatarUrl?: string | null } | null;
  images: Array<{ id: string; url: string }>;
  emojis: Array<{ id: string; emotion: string; url: string }>;
  supportCast: Array<{ id: string; name: string; avatarUrl?: string | null; description?: string | null }>;
  moreFromCreator?: RelatedChar[];
  similarCharacters?: RelatedChar[];
  viewer: { hasLiked: boolean; hasBookmarked: boolean };
}

interface Quest {
  id: string;
  title: string;
  description?: string | null;
  rewardCoins: number;
  isCompleted: boolean;
}

type Tab = 'about' | 'quests' | 'cast' | 'comments';

const RARITY_STYLES = {
  SSR: 'border-amber-400/60 bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-amber-500/30',
  SR: 'border-violet-400/50 bg-gradient-to-r from-violet-500 to-fuchsia-500 text-white shadow-violet-500/25',
  R: 'border-sky-400/40 bg-sky-500/90 text-white shadow-sky-500/20',
} as const;

export function CharacterDetailDialog({ characterId, onClose }: { characterId: string; onClose: () => void }) {
  const { token, refreshUser } = useAuth();
  const router = useRouter();
  const [activeId, setActiveId] = useState(characterId);
  const [character, setCharacter] = useState<DetailCharacter | null>(null);
  const [quests, setQuests] = useState<Quest[]>([]);
  const [tab, setTab] = useState<Tab>('about');
  const [slide, setSlide] = useState(0);
  const [reporting, setReporting] = useState(false);
  const [pendingLike, setPendingLike] = useState(false);
  const [pendingMark, setPendingMark] = useState(false);
  const [claiming, setClaiming] = useState<string | null>(null);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    setActiveId(characterId);
  }, [characterId]);

  const authHeaders = useCallback(
    () => (token ? { Authorization: `Bearer ${token}` } : undefined),
    [token],
  );

  useEffect(() => {
    let alive = true;
    setCharacter(null);
    setQuests([]);
    setTab('about');
    setSlide(0);
    setNotice('');
    setError('');
    Promise.all([
      fetch(`/api/characters/${activeId}`, { headers: authHeaders() }).then((r) => (r.ok ? r.json() : null)),
      fetch(`/api/characters/${activeId}/quests`, { headers: authHeaders() }).then((r) => (r.ok ? r.json() : [])),
    ])
      .then(([detail, questList]) => {
        if (!alive) return;
        if (detail?.character) setCharacter(detail.character);
        else setError('โหลดข้อมูลตัวละครไม่สำเร็จ');
        if (Array.isArray(questList)) setQuests(questList);
      })
      .catch(() => alive && setError('โหลดข้อมูลตัวละครไม่สำเร็จ'));
    return () => {
      alive = false;
    };
  }, [activeId, authHeaders]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  function requireLogin(): boolean {
    if (token) return false;
    router.push(loginWithNext());
    return true;
  }

  async function toggleLike() {
    if (requireLogin() || !character || pendingLike) return;
    setPendingLike(true);
    const method = character.viewer.hasLiked ? 'DELETE' : 'POST';
    const res = await fetch(`/api/characters/${activeId}/like`, { method, headers: authHeaders() });
    setPendingLike(false);
    if (!res.ok) return;
    const body = await res.json().catch(() => ({}));
    setCharacter((c) =>
      c
        ? {
            ...c,
            likeCount: typeof body.likeCount === 'number' ? body.likeCount : c.likeCount,
            viewer: { ...c.viewer, hasLiked: method === 'POST' },
          }
        : c,
    );
  }

  async function toggleBookmark() {
    if (requireLogin() || !character || pendingMark) return;
    setPendingMark(true);
    const method = character.viewer.hasBookmarked ? 'DELETE' : 'POST';
    const res = await fetch(`/api/characters/${activeId}/bookmark`, { method, headers: authHeaders() });
    setPendingMark(false);
    if (!res.ok) return;
    setCharacter((c) => (c ? { ...c, viewer: { ...c.viewer, hasBookmarked: method === 'POST' } } : c));
    setNotice(method === 'POST' ? 'บันทึกไว้ในคลังสะสมแล้ว' : 'เอาออกจากคลังสะสมแล้ว');
  }

  async function claimQuest(questId: string) {
    if (requireLogin() || claiming) return;
    setClaiming(questId);
    const res = await fetch(`/api/characters/${activeId}/quests/${questId}/complete`, {
      method: 'POST',
      headers: authHeaders(),
    });
    setClaiming(null);
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      setNotice(body.error === 'Quest already completed' ? 'ภารกิจนี้ปลดล็อกไปแล้ว' : 'ปลดล็อกไม่สำเร็จ');
      return;
    }
    setQuests((qs) => qs.map((q) => (q.id === questId ? { ...q, isCompleted: true } : q)));
    setNotice(`🎉 ปลดล็อกการ์ดสำเร็จ! รับ +${body.coinsEarned} คอยน์`);
    await refreshUser();
  }

  function startChat(newChat = false) {
    if (requireLogin()) return;
    onClose();
    router.push(`/chat?character=${activeId}${newChat ? '&new=1' : ''}`);
  }

  if (error) {
    return (
      <Overlay onClose={onClose}>
        <div className="p-8 text-center font-athiti text-muted-foreground">{error}</div>
      </Overlay>
    );
  }

  if (!character) {
    return (
      <Overlay onClose={onClose}>
        <div className="flex h-64 items-center justify-center">
          <span className="h-6 w-6 animate-spin rounded-full border-2 border-muted-foreground/30 border-t-[#F2572B]" />
        </div>
      </Overlay>
    );
  }

  const gallery = character.images.length > 0
    ? character.images.map((i) => i.url)
    : character.avatarUrl
      ? [character.avatarUrl]
      : [];
  const tags = (character.tags ?? '').split(',').map((t) => t.trim()).filter(Boolean);
  const creatorName = character.creator?.displayName || character.creator?.username;
  const openQuests = quests.filter((q) => !q.isCompleted).length;
  const initRomance = character.initialRomance ?? 0;
  const initIntimacy = character.initialIntimacy ?? 0;

  return (
    <>
      <Overlay onClose={onClose}>
        <div className="relative">
          {/* Gallery */}
          <div className="relative aspect-[4/3] w-full overflow-hidden bg-zinc-950 tablet:aspect-[16/9]">
            {gallery[slide] ? (
              <img src={gallery[slide]} alt={character.name} className="h-full w-full object-cover" />
            ) : (
              <div className="h-full w-full bg-gradient-to-br from-purple-900/40 to-zinc-900" />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-card via-card/20 to-transparent" />

            {gallery.length > 1 && (
              <>
                <GalleryArrow side="left" onClick={() => setSlide((s) => (s - 1 + gallery.length) % gallery.length)} />
                <GalleryArrow side="right" onClick={() => setSlide((s) => (s + 1) % gallery.length)} />
                <div className="absolute bottom-2 left-1/2 flex -translate-x-1/2 gap-1.5">
                  {gallery.map((url, i) => (
                    <button
                      key={url}
                      onClick={() => setSlide(i)}
                      aria-label={`รูปที่ ${i + 1}`}
                      className={`h-1.5 rounded-full transition-all ${i === slide ? 'w-5 bg-white' : 'w-1.5 bg-white/40'}`}
                    />
                  ))}
                </div>
              </>
            )}

            {character.isAdult && (
              <span className="absolute left-3 top-3 rounded-full border border-rose-400/40 bg-rose-600/90 px-2.5 py-0.5 font-barlow text-[10px] font-bold text-white shadow">
                18+
              </span>
            )}
            <button
              onClick={onClose}
              aria-label="ปิด"
              className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-black/60 text-white backdrop-blur-md hover:bg-black/80"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="px-5 pb-6 pt-1">
            <h2 className="font-athiti text-2xl font-bold tracking-tight text-foreground">{character.name}</h2>
            {character.tagline && (
              <p className="mt-1 font-athiti text-sm text-muted-foreground">{character.tagline}</p>
            )}

            {character.isAdult && (
              <div className="mt-3 flex items-center gap-2 rounded-2xl border border-amber-500/35 bg-amber-500/10 px-3 py-2 font-athiti text-xs text-amber-600 dark:text-amber-300">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>คำเตือนเนื้อหา: ตัวละครนี้เหมาะสำหรับผู้อ่านที่มีอายุ 18 ปีขึ้นไป</span>
              </div>
            )}

            {creatorName && character.creator && (
              <Link
                href={`/profile/${encodeURIComponent(character.creator.username)}`}
                className="mt-2.5 inline-flex items-center gap-1.5 rounded-full border border-border/60 bg-muted/50 px-2.5 py-1 font-barlow text-xs text-muted-foreground transition-colors hover:border-[#F2572B]/40 hover:text-foreground"
              >
                {character.creator.avatarUrl ? (
                  <img src={character.creator.avatarUrl} alt="" className="h-4 w-4 rounded-full object-cover" />
                ) : null}
                <span>@{character.creator.username}</span>
              </Link>
            )}

            <div className="mt-3 flex flex-wrap items-center gap-4 font-barlow text-xs text-muted-foreground">
              <Stat icon={<MessageSquare className="h-3.5 w-3.5" />} value={character.chatCount} label="แชท" />
              <Stat icon={<Heart className="h-3.5 w-3.5" />} value={character.likeCount} label="ไลก์" />
              <Stat icon={<Gift className="h-3.5 w-3.5" />} value={character.giftCount} label="ของขวัญ" />
            </div>

            {tags.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {tags.map((t) => (
                  <span key={t} className="rounded-full border border-border/60 bg-muted/60 px-2.5 py-0.5 font-athiti text-[11px] font-medium text-foreground/80">
                    {t}
                  </span>
                ))}
              </div>
            )}

            {/* Actions */}
            <div className="mt-5 flex gap-2">
              <button
                onClick={() => startChat(false)}
                className="flex flex-1 items-center justify-center gap-2 rounded-full khui-gradient py-3 font-athiti text-sm font-bold text-white shadow-lg shadow-[#F2572B]/25 transition-all hover:opacity-95 active:scale-[0.98]"
              >
                <MessageSquare className="h-4 w-4" />
                เริ่มคุยเลย
              </button>
              <button
                onClick={() => startChat(true)}
                className="rounded-full border border-border/80 bg-muted/40 px-5 font-athiti text-sm font-bold text-foreground transition-colors hover:bg-accent"
              >
                แชทใหม่
              </button>
            </div>

            <div className="mt-2 flex gap-2">
              <IconAction
                active={character.viewer.hasLiked}
                onClick={toggleLike}
                icon={<Heart className={`h-4 w-4 ${character.viewer.hasLiked ? 'fill-current' : ''}`} />}
                label={character.viewer.hasLiked ? 'ถูกใจแล้ว' : 'ถูกใจ'}
              />
              <IconAction
                active={character.viewer.hasBookmarked}
                onClick={toggleBookmark}
                icon={<Bookmark className={`h-4 w-4 ${character.viewer.hasBookmarked ? 'fill-current' : ''}`} />}
                label={character.viewer.hasBookmarked ? 'บันทึกแล้ว' : 'บันทึก'}
              />
              <IconAction onClick={() => setReporting(true)} icon={<Flag className="h-4 w-4" />} label="รายงาน" />
            </div>

            {notice && <p className="mt-2 font-athiti text-xs font-medium text-emerald-500">{notice}</p>}

            {/* Tabs */}
            <div className="mt-5 flex gap-1 overflow-x-auto border-b border-border/60 no-scrollbar">
              <TabButton active={tab === 'about'} onClick={() => setTab('about')}>
                เกี่ยวกับ
              </TabButton>
              <TabButton active={tab === 'quests'} onClick={() => setTab('quests')}>
                ภารกิจ{quests.length > 0 ? ` (${quests.length})` : ''}
                {openQuests > 0 && <span className="ml-1 inline-block h-1.5 w-1.5 rounded-full bg-[#F2572B]" />}
              </TabButton>
              {character.supportCast.length > 0 && (
                <TabButton active={tab === 'cast'} onClick={() => setTab('cast')}>
                  ตัวละครร่วม ({character.supportCast.length})
                </TabButton>
              )}
              <TabButton active={tab === 'comments'} onClick={() => setTab('comments')}>
                คอมเมนต์
              </TabButton>
            </div>

            <div className="pt-4">
              {tab === 'about' && (
                <div className="space-y-4">
                  {/* Player Role Template (Tunwalai-inspired) */}
                  {character.roleTemplate && (
                    <div className="rounded-2xl border border-[#F2572B]/30 bg-[#F2572B]/8 p-3.5">
                      <p className="mb-1 flex items-center gap-1.5 font-athiti text-xs font-bold text-[#F2572B]">
                        <UserRound className="h-3.5 w-3.5" />
                        บทบาทของคุณ (Player Role)
                      </p>
                      <p className="whitespace-pre-wrap font-athiti text-sm leading-relaxed text-foreground">
                        {character.roleTemplate}
                      </p>
                    </div>
                  )}

                  {/* Initial Relationship Preview */}
                  {(character.relationshipStatus || initRomance > 0 || initIntimacy > 0) && (
                    <div className="space-y-2.5 rounded-2xl border border-border/60 bg-muted/35 p-3.5">
                      <div className="flex items-center justify-between">
                        <p className="font-athiti text-xs font-bold text-muted-foreground">ค่าความสัมพันธ์เริ่มต้น</p>
                        {character.relationshipStatus && (
                          <span className="rounded-full border border-border/70 bg-background/80 px-2.5 py-0.5 font-athiti text-[11px] font-bold text-foreground">
                            {character.relationshipStatus}
                          </span>
                        )}
                      </div>
                      <div className="grid gap-2.5 sm:grid-cols-2">
                        <MiniMeter
                          icon={<Heart className="h-3.5 w-3.5 text-rose-500" />}
                          label="ความโรแมนติก"
                          value={initRomance}
                          percent={Math.min(100, Math.max(4, Math.round((initRomance / 1000) * 100)))}
                          barClass="bg-gradient-to-r from-rose-500 to-pink-400"
                        />
                        <MiniMeter
                          icon={<Flame className="h-3.5 w-3.5 text-[#F2572B]" />}
                          label="ความสนิทสนม"
                          value={initIntimacy}
                          percent={Math.min(100, Math.max(4, Math.round((initIntimacy / 1000) * 100)))}
                          barClass="bg-gradient-to-r from-[#EE4036] to-[#FAAF40]"
                        />
                      </div>
                    </div>
                  )}

                  <Section title="บุคลิก">{character.personality}</Section>
                  {character.scenario && <Section title="สถานการณ์">{character.scenario}</Section>}
                  {character.background && <Section title="เรื่องราว">{character.background}</Section>}
                  {character.greeting && <Section title="คำทักทาย">{character.greeting}</Section>}
                  {character.emojis.length > 0 && (
                    <div>
                      <p className="mb-2 font-athiti text-xs font-bold text-muted-foreground">อารมณ์</p>
                      <div className="flex flex-wrap gap-2">
                        {character.emojis.map((e) => (
                          <div key={e.id} className="flex flex-col items-center gap-1">
                            <img src={e.url} alt={e.emotion} className="h-14 w-14 rounded-xl object-cover" />
                            <span className="font-athiti text-[10px] text-muted-foreground">{e.emotion}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {tab === 'quests' && (
                <div className="grid gap-3 sm:grid-cols-2">
                  {quests.length === 0 ? (
                    <p className="col-span-full py-8 text-center font-athiti text-sm text-muted-foreground">
                      ตัวละครนี้ยังไม่มีภารกิจ
                    </p>
                  ) : (
                    quests.map((q) => {
                      const rarity = questRarity(q.rewardCoins);
                      return (
                        <div
                          key={q.id}
                          className={`group overflow-hidden rounded-2xl border transition-all ${
                            q.isCompleted
                              ? 'border-emerald-500/35 bg-emerald-500/5'
                              : 'border-border/70 bg-muted/30 hover:border-[#F2572B]/40'
                          }`}
                        >
                          <div className="relative h-24 w-full overflow-hidden bg-muted">
                            {character.avatarUrl ? (
                              <img
                                src={character.avatarUrl}
                                alt={q.title}
                                className={`h-full w-full object-cover transition-all duration-300 ${
                                  q.isCompleted ? 'scale-100 blur-0' : 'scale-110 blur-md brightness-50'
                                }`}
                              />
                            ) : (
                              <div className="h-full w-full khui-gradient opacity-50" />
                            )}
                            <span
                              className={`absolute left-2 top-2 rounded-full border px-2 py-0.5 font-barlow text-[10px] font-extrabold shadow ${RARITY_STYLES[rarity]}`}
                            >
                              {rarity}
                            </span>
                            {!q.isCompleted ? (
                              <span className="absolute inset-0 flex items-center justify-center">
                                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-md">
                                  <Lock className="h-4 w-4" />
                                </span>
                              </span>
                            ) : (
                              <span className="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500 text-white shadow">
                                <Check className="h-3.5 w-3.5" />
                              </span>
                            )}
                          </div>

                          <div className="p-3">
                            <p className="line-clamp-1 font-athiti text-sm font-bold text-foreground">{q.title}</p>
                            {q.description && (
                              <p className="mt-0.5 line-clamp-2 font-athiti text-[11px] text-muted-foreground">
                                {q.description}
                              </p>
                            )}
                            <div className="mt-2.5 flex items-center justify-between gap-2">
                              <span className="inline-flex items-center gap-1 font-barlow text-xs font-bold text-amber-500">
                                <Coins className="h-3.5 w-3.5" />
                                +{q.rewardCoins}
                              </span>
                              <button
                                onClick={() => claimQuest(q.id)}
                                disabled={q.isCompleted || claiming === q.id}
                                className={`rounded-full px-3 py-1 font-athiti text-[11px] font-bold transition-all disabled:opacity-45 ${
                                  q.isCompleted
                                    ? 'bg-emerald-500/15 text-emerald-500'
                                    : 'khui-gradient text-white shadow-sm hover:opacity-95'
                                }`}
                              >
                                {q.isCompleted ? 'ปลดล็อกแล้ว' : claiming === q.id ? '...' : 'ปลดล็อก'}
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              )}

              {tab === 'comments' && <CharacterComments characterId={activeId} />}

              {tab === 'cast' && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {character.supportCast.map((s) => (
                    <div key={s.id} className="flex items-center gap-2.5 rounded-2xl border border-border/60 bg-muted/40 p-3">
                      {s.avatarUrl ? (
                        <img src={s.avatarUrl} alt={s.name} className="h-10 w-10 rounded-full object-cover" />
                      ) : (
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-muted">
                          <Users className="h-4 w-4 text-muted-foreground" />
                        </span>
                      )}
                      <div className="min-w-0">
                        <p className="truncate font-athiti text-sm font-bold text-foreground">{s.name}</p>
                        {s.description && (
                          <p className="line-clamp-2 font-athiti text-[11px] text-muted-foreground">{s.description}</p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Similar Characters (Rust Tag-Similarity Recommender) */}
            {character.similarCharacters && character.similarCharacters.length > 0 && (
              <div className="mt-6 border-t border-border/60 pt-4">
                <div className="mb-2.5 flex items-center justify-between">
                  <p className="inline-flex items-center gap-1.5 font-athiti text-xs font-bold text-muted-foreground">
                    <Sparkles className="h-3.5 w-3.5 text-[#FAAF40]" />
                    ตัวละครคล้ายกันที่คุณน่าจะชอบ
                  </p>
                  <span className="rounded-full border border-orange-500/30 bg-orange-500/10 px-2 py-0.5 font-barlow text-[9px] font-bold text-orange-400">
                    🦀 Rust Match
                  </span>
                </div>
                <div className="flex gap-2.5 overflow-x-auto pb-1 no-scrollbar">
                  {character.similarCharacters.map((rel) => (
                    <button
                      key={rel.id}
                      type="button"
                      onClick={() => setActiveId(rel.id)}
                      className="group w-28 shrink-0 text-left"
                    >
                      <div className="relative aspect-[3/4] w-full overflow-hidden rounded-xl border border-border/60 bg-muted">
                        {rel.avatarUrl ? (
                          <img
                            src={rel.avatarUrl}
                            alt={rel.name}
                            loading="lazy"
                            decoding="async"
                            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                          />
                        ) : (
                          <div className="h-full w-full khui-gradient opacity-50" />
                        )}
                        {rel.isAdult && (
                          <span className="absolute right-1.5 top-1.5 rounded-full bg-rose-600/90 px-1.5 py-0.5 font-barlow text-[8px] font-bold text-white">
                            18+
                          </span>
                        )}
                      </div>
                      <p className="mt-1.5 line-clamp-1 font-athiti text-xs font-bold text-foreground group-hover:text-[#F2572B]">
                        {rel.name}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* More from the same Creator */}
            {character.moreFromCreator && character.moreFromCreator.length > 0 && (
              <div className="mt-6 border-t border-border/60 pt-4">
                <div className="mb-2.5 flex items-center justify-between">
                  <p className="inline-flex items-center gap-1.5 font-athiti text-xs font-bold text-muted-foreground">
                    <Sparkles className="h-3.5 w-3.5 text-[#F2572B]" />
                    ตัวละครอื่นจากครีเอเตอร์คนนี้
                  </p>
                  {character.creator && (
                    <Link
                      href={`/profile/${encodeURIComponent(character.creator.username)}`}
                      className="font-athiti text-xs font-semibold text-[#F2572B] hover:underline"
                    >
                      ดูทั้งหมด
                    </Link>
                  )}
                </div>
                <div className="flex gap-2.5 overflow-x-auto pb-1 no-scrollbar">
                  {character.moreFromCreator.map((rel) => (
                    <button
                      key={rel.id}
                      type="button"
                      onClick={() => setActiveId(rel.id)}
                      className="group w-28 shrink-0 text-left"
                    >
                      <div className="relative aspect-[3/4] w-full overflow-hidden rounded-xl border border-border/60 bg-muted">
                        {rel.avatarUrl ? (
                          <img
                            src={rel.avatarUrl}
                            alt={rel.name}
                            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                          />
                        ) : (
                          <div className="h-full w-full khui-gradient opacity-50" />
                        )}
                        {rel.isAdult && (
                          <span className="absolute right-1.5 top-1.5 rounded-full bg-rose-600/90 px-1.5 py-0.5 font-barlow text-[8px] font-bold text-white">
                            18+
                          </span>
                        )}
                      </div>
                      <p className="mt-1.5 line-clamp-1 font-athiti text-xs font-bold text-foreground group-hover:text-[#F2572B]">
                        {rel.name}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </Overlay>

      {reporting && (
        <ReportDialog
          targetType="CHARACTER"
          targetId={activeId}
          targetName={character.name}
          onClose={() => setReporting(false)}
        />
      )}
    </>
  );
}

function MiniMeter({
  icon,
  label,
  value,
  percent,
  barClass,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
  percent: number;
  barClass: string;
}) {
  return (
    <div>
      <div className="mb-1 flex items-center justify-between font-athiti text-[11px]">
        <span className="flex items-center gap-1 text-muted-foreground">
          {icon}
          {label}
        </span>
        <span className="font-barlow font-bold text-foreground">{value.toLocaleString('th-TH')}</span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
        <div className={`h-full rounded-full ${barClass}`} style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}

function Overlay({ children, onClose }: { children: React.ReactNode; onClose: () => void }) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-0 backdrop-blur-sm animate-fade-in tablet:p-6"
      onClick={onClose}
      role="presentation"
    >
      <div
        className="max-h-full w-full max-w-2xl overflow-y-auto bg-card text-card-foreground shadow-2xl animate-slide-up tablet:max-h-[90vh] tablet:rounded-3xl tablet:border tablet:border-border/70 no-scrollbar"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        {children}
      </div>
    </div>
  );
}

function GalleryArrow({ side, onClick }: { side: 'left' | 'right'; onClick: () => void }) {
  const Icon = side === 'left' ? ChevronLeft : ChevronRight;
  return (
    <button
      onClick={onClick}
      aria-label={side === 'left' ? 'รูปก่อนหน้า' : 'รูปถัดไป'}
      className={`absolute top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur-md hover:bg-black/70 ${
        side === 'left' ? 'left-2' : 'right-2'
      }`}
    >
      <Icon className="h-5 w-5" />
    </button>
  );
}

function Stat({ icon, value, label }: { icon: React.ReactNode; value: number; label: string }) {
  return (
    <span className="flex items-center gap-1" title={label}>
      {icon}
      {compactNumber(value)}
    </span>
  );
}

function IconAction({
  icon,
  label,
  onClick,
  active,
}: {
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
  active?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      className={`flex flex-1 items-center justify-center gap-1.5 rounded-full border py-2 font-athiti text-xs font-bold transition-colors ${
        active
          ? 'border-[#F2572B]/50 bg-[#F2572B]/12 text-[#F2572B]'
          : 'border-border/70 bg-muted/30 text-muted-foreground hover:bg-accent hover:text-foreground'
      }`}
    >
      {icon}
      {label}
    </button>
  );
}

function TabButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={`relative shrink-0 px-3.5 pb-2.5 font-athiti text-sm font-bold transition-colors ${
        active ? 'text-[#F2572B]' : 'text-muted-foreground hover:text-foreground'
      }`}
    >
      {children}
      {active && <span className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-[#F2572B]" />}
    </button>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-1 font-athiti text-xs font-bold text-muted-foreground">{title}</p>
      <p className="whitespace-pre-wrap font-athiti text-sm leading-relaxed text-foreground/90">{children}</p>
    </div>
  );
}
