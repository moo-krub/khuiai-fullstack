'use client';
import { memo, useMemo, useState } from 'react';
import { ChevronDown, MapPin } from 'lucide-react';
import { parseRoleplay, type Node } from '@/lib/rp-markup';

export type RoleplayFontSize = 'sm' | 'md' | 'lg';

const SIZE_CLASSES: Record<RoleplayFontSize, string> = {
  sm: 'text-[14px] leading-[1.75]',
  md: 'text-[15.5px] leading-[1.85]',
  lg: 'text-[17.5px] leading-[1.95]',
};

/**
 * Renders Thai roleplay markup using crisp, upright `Noto Sans Thai` for effortless reading.
 * - Eliminates synthetic Windows italics that blur Thai vowels/tone marks.
 * - Automatically inserts clean paragraph breaks between narration and dialogue beats.
 * - Unifies the inner thought (`💭 ความในใจ`) into a single calm frosted card.
 */
export const RoleplayText = memo(function RoleplayText({
  text,
  streaming = false,
  size = 'md',
}: {
  text: string;
  streaming?: boolean;
  size?: RoleplayFontSize;
}) {
  const nodes = useMemo(() => parseRoleplay(text), [text]);

  return (
    <div className={`font-thai tracking-[0.01em] ${SIZE_CLASSES[size]}`}>
      {nodes.map((node, i) => {
        const prev = i > 0 ? nodes[i - 1] : null;
        const prevMeaningful = (() => {
          for (let j = i - 1; j >= 0; j--) {
            if (nodes[j].type === 'text' && !nodes[j].value.trim()) continue;
            return nodes[j];
          }
          return null;
        })();

        const afterBlock = prev?.type === 'scene' || prev?.type === 'thought';
        if (afterBlock && node.type === 'text' && !node.value.trim()) {
          return null;
        }
        // Skip lone whitespace separators between narration and speech because we give them clean block rhythm.
        if (
          node.type === 'text' &&
          !node.value.trim() &&
          (prevMeaningful?.type === 'narration' || prevMeaningful?.type === 'speech')
        ) {
          const next = nodes[i + 1];
          if (next && (next.type === 'narration' || next.type === 'speech') && next.type !== prevMeaningful.type) {
            return null;
          }
        }

        const needsBreak =
          (node.type === 'speech' && prevMeaningful?.type === 'narration') ||
          (node.type === 'narration' && prevMeaningful?.type === 'speech');

        const trimmedNode =
          afterBlock && node.type === 'text'
            ? { ...node, value: node.value.replace(/^\s+/, '') }
            : node;

        return <Piece key={i} node={trimmedNode} needsBreak={needsBreak} />;
      })}
      {streaming && (
        <span className="ml-1 inline-block h-4 w-1.5 align-middle rounded-sm bg-[#F2572B] animate-pulse" />
      )}
    </div>
  );
});

function Piece({ node, needsBreak }: { node: Node; needsBreak?: boolean }) {
  switch (node.type) {
    case 'scene':
      return <SceneHeader value={node.value} />;
    case 'narration':
      return (
        <span
          className={`font-normal text-foreground/75 dark:text-zinc-300/90 ${
            needsBreak ? 'mt-2.5 block' : ''
          }`}
        >
          {node.value}
        </span>
      );
    case 'speech':
      return (
        <span
          className={`font-semibold text-foreground dark:text-white ${
            needsBreak ? 'mt-2.5 block' : ''
          }`}
        >
          “{node.value}”
        </span>
      );
    case 'gradient':
      return (
        <span className="bg-gradient-to-r from-[#FAAF40] to-[#EE4036] bg-clip-text font-semibold text-transparent">
          {node.value}
        </span>
      );
    case 'underline':
      return <span className="underline decoration-[#F2572B]/60 underline-offset-4">{node.value}</span>;
    case 'thought':
      return <Thought value={node.value} />;
    default:
      return <span className="whitespace-pre-wrap text-foreground/90 dark:text-zinc-100/95">{node.value}</span>;
  }
}

function SceneHeader({ value }: { value: string }) {
  const parts = value
    .split('|')
    .map((p) => p.trim())
    .filter(Boolean);

  return (
    <div className="mb-2.5 flex flex-wrap items-center gap-x-2 gap-y-1 rounded-xl border border-border/60 bg-muted/60 px-3 py-1.5 font-thai text-xs font-medium text-foreground/90 dark:border-white/12 dark:bg-white/[0.06] dark:text-amber-100/95">
      <MapPin className="h-3.5 w-3.5 shrink-0 text-[#FAAF40]" />
      {parts.map((part, idx) => (
        <span key={idx} className="inline-flex items-center gap-2">
          {idx > 0 && <span className="text-muted-foreground/60">•</span>}
          <span>{part}</span>
        </span>
      ))}
    </div>
  );
}

function Thought({ value }: { value: string }) {
  const [open, setOpen] = useState(true);
  return (
    <div className="mb-3 rounded-xl border border-amber-500/25 bg-amber-500/[0.07] px-3 py-2 dark:border-amber-400/20 dark:bg-amber-400/[0.06]">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-2 text-left font-thai text-[11.5px] font-semibold text-amber-700 transition-colors hover:text-amber-600 dark:text-amber-200/90 dark:hover:text-amber-100"
      >
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden="true">💭</span>
          <span>ความในใจ</span>
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 opacity-75 transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
        />
      </button>
      {open && (
        <p className="mt-1 font-thai text-[13.5px] font-normal leading-relaxed text-foreground/80 dark:text-amber-50/85 animate-fade-in">
          {value}
        </p>
      )}
    </div>
  );
}
