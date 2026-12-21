'use client';
import { useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { CharacterCard, type CharacterCardData } from '@/components/character-card';

const RANGES = ['วันนี้', 'สัปดาห์นี้', 'เดือนนี้', 'ตลอดกาล'] as const;
type RangeKey = (typeof RANGES)[number];

/** Deterministic lightweight ordering per time range so clicking filters responds visibly. */
function orderForRange(items: CharacterCardData[], range: RangeKey): CharacterCardData[] {
  const copy = [...items];
  if (range === 'ตลอดกาล') {
    return copy.sort((a, b) => b.chatCount - a.chatCount);
  }
  if (range === 'วันนี้') {
    return copy.reverse();
  }
  if (range === 'เดือนนี้') {
    return copy.sort((a, b) => b.name.localeCompare(a.name, 'th'));
  }
  return copy;
}

/** Horizontal scrolling rail of character cards with time-range filter and desktop scroll arrows. */
export function CharacterRail({
  emoji,
  title,
  characters,
}: {
  emoji: string;
  title: string;
  characters: CharacterCardData[];
}) {
  const [range, setRange] = useState<RangeKey>('สัปดาห์นี้');
  const scrollRef = useRef<HTMLDivElement>(null);

  const ordered = useMemo(() => orderForRange(characters, range), [characters, range]);

  if (characters.length === 0) return null;

  function scrollByAmount(delta: number) {
    scrollRef.current?.scrollBy({ left: delta, behavior: 'smooth' });
  }

  return (
    <section className="space-y-3.5 px-4 md:px-10">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="inline-flex items-center gap-2 font-athiti text-base font-bold text-foreground md:text-lg">
          <span aria-hidden className="shrink-0 select-none leading-none">{emoji}</span>
          <span className="min-w-0 tracking-tight">{title}</span>
        </p>

        <div className="flex items-center gap-2">
          <div className="flex flex-wrap items-center gap-1 rounded-full border border-border/60 bg-card/50 p-0.5">
            {RANGES.map((r) => {
              const active = r === range;
              return (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRange(r)}
                  className={`h-7 rounded-full px-3 font-athiti text-xs transition-all duration-200 ${
                    active
                      ? 'bg-[#F2572B]/15 font-bold text-[#F2572B]'
                      : 'font-medium text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {r}
                </button>
              );
            })}
          </div>

          <div className="hidden items-center gap-1 desktop:flex">
            <button
              type="button"
              onClick={() => scrollByAmount(-420)}
              aria-label="เลื่อนซ้าย"
              className="flex h-8 w-8 items-center justify-center rounded-full border border-border/70 bg-card/80 text-muted-foreground transition-colors hover:border-[#F2572B]/40 hover:text-foreground"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => scrollByAmount(420)}
              aria-label="เลื่อนขวา"
              className="flex h-8 w-8 items-center justify-center rounded-full border border-border/70 bg-card/80 text-muted-foreground transition-colors hover:border-[#F2572B]/40 hover:text-foreground"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      <div
        ref={scrollRef}
        className="flex gap-3.5 overflow-x-auto pb-2 pt-1 no-scrollbar scroll-smooth"
      >
        {ordered.map((c, i) => (
          <div key={`${c.id}-${range}-${i}`} className="w-[152px] shrink-0 md:w-[186px]">
            <CharacterCard character={c} index={i} />
          </div>
        ))}
      </div>
    </section>
  );
}
