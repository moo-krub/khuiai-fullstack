'use client';
import { memo, useMemo, useState } from 'react';
import { ChevronDown, MapPin } from 'lucide-react';
import { parseRoleplay, type Node } from '@/lib/rp-markup';

/**
 * Renders a message's roleplay markup in theme-aware 2027 living-novel typography.
 * Supports frosted Scene Headers (`[📍 ...]`), expanded Inner Thoughts (`[💭 ...]`),
 * narration (`*...*`), dialogue (`"..."`), gradient highlights, and underline.
 */
export const RoleplayText = memo(function RoleplayText({ text, streaming = false }: { text: string; streaming?: boolean }) {
  const nodes = useMemo(() => parseRoleplay(text), [text]);

  return (
    <span className="font-athiti text-sm leading-relaxed">
      {nodes.map((node, i) => {
        const prev = i > 0 ? nodes[i - 1] : null;
        const afterBlock = prev?.type === 'scene' || prev?.type === 'thought';
        if (afterBlock && node.type === 'text' && !node.value.trim()) {
          return null;
        }
        const trimmedNode =
          afterBlock && node.type === 'text'
            ? { ...node, value: node.value.replace(/^\s+/, '') }
            : node;
        return <Piece key={i} node={trimmedNode} />;
      })}
      {streaming && (
        <span className="ml-0.5 inline-block h-4 w-1.5 align-middle rounded-sm bg-[#F2572B] animate-pulse" />
      )}
    </span>
  );
});

function Piece({ node }: { node: Node }) {
  switch (node.type) {
    case 'scene':
      return <SceneHeader value={node.value} />;
    case 'narration':
      return <em className="text-muted-foreground">{node.value}</em>;
    case 'speech':
      return <span className="font-medium text-foreground">“{node.value}”</span>;
    case 'gradient':
      return (
        <span className="bg-gradient-to-r from-[#FAAF40] to-[#EE4036] bg-clip-text font-semibold text-transparent">
          {node.value}
        </span>
      );
    case 'underline':
      return <span className="underline decoration-[#F2572B]/60 underline-offset-2">{node.value}</span>;
    case 'thought':
      return <Thought value={node.value} />;
    default:
      return <span className="whitespace-pre-wrap text-foreground/95">{node.value}</span>;
  }
}

function SceneHeader({ value }: { value: string }) {
  const parts = value
    .split('|')
    .map((p) => p.trim())
    .filter(Boolean);

  return (
    <span className="mb-2.5 flex flex-wrap items-center gap-x-2 gap-y-1 rounded-xl border border-border/60 bg-muted/55 px-3 py-1.5 font-athiti text-[11px] font-medium text-foreground/90 backdrop-blur-sm dark:border-white/12 dark:bg-white/[0.06] dark:text-amber-100/90">
      <MapPin className="h-3 w-3 shrink-0 text-[#FAAF40]" />
      {parts.map((part, idx) => (
        <span key={idx} className="inline-flex items-center gap-2">
          {idx > 0 && <span className="text-muted-foreground/60">•</span>}
          <span>{part}</span>
        </span>
      ))}
    </span>
  );
}

function Thought({ value }: { value: string }) {
  const [open, setOpen] = useState(true);
  return (
    <span className="my-1.5 block">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="inline-flex items-center gap-1.5 rounded-full border border-border/60 bg-muted/70 px-2.5 py-0.5 font-athiti text-[11px] font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground dark:border-white/12 dark:bg-white/[0.07]"
      >
        <span aria-hidden="true">💭</span>
        {open ? 'ซ่อนความในใจ' : 'ความในใจ'}
        <ChevronDown className={`h-3 w-3 transition-transform duration-200 ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <span className="mb-2 mt-1.5 block rounded-r-xl border-l-2 border-[#FAAF40]/75 bg-muted/45 px-3 py-2 font-athiti text-xs italic leading-relaxed text-muted-foreground animate-fade-in dark:bg-white/[0.05] dark:text-white/75">
          {value}
        </span>
      )}
    </span>
  );
}
