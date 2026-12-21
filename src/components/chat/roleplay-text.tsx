'use client';
import { memo, useMemo, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { parseRoleplay, type Node } from '@/lib/rp-markup';

/**
 * Renders a message's roleplay markup in theme-aware 2027 editorial typography.
 * Narration, dialogue, and collapsed inner thoughts each have a distinct visual voice.
 */
export const RoleplayText = memo(function RoleplayText({ text, streaming = false }: { text: string; streaming?: boolean }) {
  const nodes = useMemo(() => parseRoleplay(text), [text]);

  return (
    <span className="font-athiti text-sm leading-relaxed">
      {nodes.map((node, i) => (
        <Piece key={i} node={node} />
      ))}
      {streaming && (
        <span className="ml-0.5 inline-block h-4 w-1.5 align-middle rounded-sm bg-[#F2572B] animate-pulse" />
      )}
    </span>
  );
});

function Piece({ node }: { node: Node }) {
  switch (node.type) {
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

function Thought({ value }: { value: string }) {
  const [open, setOpen] = useState(false);
  return (
    <span className="my-1.5 block">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="inline-flex items-center gap-1.5 rounded-full border border-border/60 bg-muted/80 px-2.5 py-0.5 font-athiti text-[11px] font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
      >
        <span aria-hidden="true">💭</span>
        {open ? 'ซ่อนความในใจ' : 'ความในใจ'}
        <ChevronDown className={`h-3 w-3 transition-transform duration-200 ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <span className="mt-1.5 block rounded-r-lg border-l-2 border-[#F2572B]/60 bg-muted/45 px-2.5 py-1.5 font-athiti text-xs italic text-muted-foreground animate-fade-in">
          {value}
        </span>
      )}
    </span>
  );
}
