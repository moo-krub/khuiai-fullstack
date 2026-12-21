'use client';
import { memo, useState } from 'react';
import { Target } from 'lucide-react';
import { CharacterDetailDialog } from './character-detail-dialog';

export interface CharacterCardData {
  id: string;
  name: string;
  tagline?: string | null;
  personality: string;
  avatarUrl?: string | null;
  chatCount: number;
  isExclusive?: boolean;
  isAdult?: boolean;
  questCount?: number;
  /** Comma-separated emojis, e.g. "☺️,🎹" */
  badges?: string | null;
  tags?: string | null;
}

const GRADIENTS = [
  'from-[#3b1d4d] to-[#141428]',
  'from-[#1d3b4d] to-[#101a28]',
  'from-[#4d3b1d] to-[#281f10]',
  'from-[#1d4d33] to-[#10281c]',
  'from-[#4d1d2e] to-[#28101a]',
  'from-[#2a1d4d] to-[#151028]',
];

function formatCount(n: number) {
  if (n >= 1000) return `${(n / 1000).toFixed(1).replace(/\.0$/, '')}k`;
  return String(n);
}

function ExclusiveBadge() {
  return (
    <span className="inline-flex items-center gap-1 overflow-hidden rounded-full border border-amber-400/35 bg-black/75 py-0.5 pl-2 pr-1 text-[9px] font-semibold text-white">
      <span>Only on</span>
      <span className="text-[#FAAF40]">Khui AI</span>
      <span className="flex h-3.5 w-3.5 items-center justify-center rounded-full khui-gradient text-[7px] font-bold">
        K
      </span>
    </span>
  );
}

/** Poster-style character card (aspect 160/213) used in rails, grids, and collections. */
export const CharacterCard = memo(function CharacterCard({
  character,
  index = 0,
}: {
  character: CharacterCardData;
  index?: number;
}) {
  const gradient = GRADIENTS[index % GRADIENTS.length];
  const badges = (character.badges ?? '').split(',').filter(Boolean).slice(0, 3);
  const questCount = character.questCount ?? 0;
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        className="group flex w-full cursor-pointer flex-col text-left transition-transform duration-150 ease-out active:scale-[0.98] [content-visibility:auto] [contain-intrinsic-size:180px_280px]"
      >
        <div className="relative aspect-[160/213] w-full overflow-hidden rounded-2xl bg-card ring-1 ring-border/60 transition-[transform,box-shadow,border-color] duration-200 group-hover:-translate-y-1 group-hover:shadow-xl group-hover:shadow-black/25 group-hover:ring-[#F2572B]/50">
          {character.avatarUrl ? (
            <img
              src={character.avatarUrl}
              alt={character.name}
              draggable={false}
              loading="lazy"
              decoding="async"
              className="absolute inset-0 h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-105"
            />
          ) : (
            <div className={`absolute inset-0 bg-gradient-to-br ${gradient}`} />
          )}

          {/* Smooth multi-stop bottom scrim */}
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent" />

          {/* Top badge row */}
          <div className="absolute inset-x-2 top-2 z-10 flex items-start justify-between gap-1">
            <div className="flex flex-col items-start gap-1">
              {character.isExclusive && <ExclusiveBadge />}
              {questCount > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full border border-[#FAAF40]/40 bg-black/75 px-2 py-0.5 font-athiti text-[9px] font-bold text-[#FAAF40]">
                  <Target className="h-2.5 w-2.5" />
                  ภารกิจ ({questCount})
                </span>
              )}
            </div>
            {character.isAdult && (
              <span className="shrink-0 rounded-full border border-rose-400/40 bg-rose-600/90 px-1.5 py-0.5 font-barlow text-[9px] font-bold text-white">
                18+
              </span>
            )}
          </div>

          <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-1 px-2 py-2">
            <div className="flex gap-1">
              {badges.map((b) => (
                <span
                  key={b}
                  className="flex h-6 w-6 items-center justify-center rounded-full border border-white/10 bg-black/65 text-xs"
                >
                  {b}
                </span>
              ))}
            </div>
            <div className="flex items-center gap-1 rounded-full border border-white/10 bg-black/65 px-2 py-0.5">
              <span className="text-[10px]" aria-hidden>💬</span>
              <span className="font-barlow text-[10px] font-semibold text-white">
                {formatCount(character.chatCount)}
              </span>
            </div>
          </div>
        </div>

        <p className="mt-2.5 line-clamp-1 font-athiti text-sm font-bold text-foreground transition-colors group-hover:text-[#F2572B] md:text-[15px]">
          {character.name}
        </p>
        <p className="mt-0.5 line-clamp-2 font-athiti text-xs text-muted-foreground leading-snug md:text-[13px]">
          {character.tagline || character.personality}
        </p>
      </button>
      {open && <CharacterDetailDialog characterId={character.id} onClose={() => setOpen(false)} />}
    </>
  );
});
