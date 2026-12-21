'use client';
import { Pencil, Send, RefreshCw, Sparkles, X } from 'lucide-react';
import { parseRoleplay } from '@/lib/rp-markup';

interface ReplySuggestionsProps {
  suggestions: string[];
  loading: boolean;
  disabled?: boolean;
  collapsed: boolean;
  glassMode?: boolean;
  onToggleCollapse: () => void;
  onRefresh: () => void;
  onEdit: (text: string) => void;
  onSend: (text: string) => void;
}

function SuggestionInlineText({ text, glassMode }: { text: string; glassMode?: boolean }) {
  const nodes = parseRoleplay(text);
  return (
    <span className="block truncate font-thai text-[13.5px] leading-snug">
      {nodes.map((node, i) => {
        if (node.type === 'narration') {
          return (
            <span
              key={i}
              className={glassMode ? 'font-normal text-white/75' : 'font-normal text-muted-foreground'}
            >
              *{node.value}*
            </span>
          );
        }
        if (node.type === 'speech') {
          return (
            <span
              key={i}
              className={glassMode ? 'font-semibold text-white' : 'font-semibold text-foreground'}
            >
              &ldquo;{node.value}&rdquo;
            </span>
          );
        }
        return (
          <span key={i} className={glassMode ? 'text-white/90' : 'text-foreground/90'}>
            {node.value}
          </span>
        );
      })}
    </span>
  );
}

export function ReplySuggestions({
  suggestions,
  loading,
  disabled = false,
  collapsed,
  glassMode = false,
  onToggleCollapse,
  onRefresh,
  onEdit,
  onSend,
}: ReplySuggestionsProps) {
  // When collapsed, the compact toggle chip lives cleanly in the single-row composer toolbar.
  if (collapsed) return null;
  if (!loading && suggestions.length === 0) return null;

  return (
    <div className="mb-2 animate-slide-up">
      {/* Compact Header Bar */}
      <div className="mb-1.5 flex items-center justify-between px-0.5">
        <span
          className={`inline-flex items-center gap-1.5 font-athiti text-[11px] font-bold ${
            glassMode ? 'text-white/85 drop-shadow' : 'text-muted-foreground'
          }`}
        >
          <Sparkles className="h-3 w-3 text-[#FAAF40]" />
          <span>แนะนำคำตอบ</span>
        </span>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading || disabled}
            title="สุ่มคำตอบแนะนำใหม่"
            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-athiti text-[11px] font-medium transition-colors disabled:opacity-40 ${
              glassMode
                ? 'text-white/75 hover:bg-white/15 hover:text-white'
                : 'text-muted-foreground hover:bg-accent hover:text-foreground'
            }`}
          >
            <RefreshCw className={`h-3 w-3 ${loading ? 'animate-spin text-[#FAAF40]' : ''}`} />
            <span>{loading ? 'กำลังคิด...' : 'เปลี่ยนคำแนะนำ'}</span>
          </button>
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label="พับคำแนะนำคำตอบ"
            title="พับคำแนะนำ"
            className={`flex h-6 w-6 items-center justify-center rounded-full transition-colors ${
              glassMode
                ? 'text-white/70 hover:bg-white/15 hover:text-white'
                : 'text-muted-foreground hover:bg-accent hover:text-foreground'
            }`}
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* 3 Stacked Translucent Suggestion Pills */}
      <div className="space-y-1.5">
        {loading && suggestions.length === 0
          ? [0, 1, 2].map((i) => (
              <div
                key={i}
                className={`h-9 w-full animate-pulse rounded-xl border ${
                  glassMode ? 'border-white/15 bg-black/35' : 'border-border/60 bg-muted/45'
                }`}
              />
            ))
          : suggestions.map((text, idx) => (
              <div
                key={`${idx}-${text.slice(0, 16)}`}
                className={`group flex items-stretch overflow-hidden rounded-xl border shadow-sm transition-all ${
                  glassMode
                    ? 'border-white/15 bg-black/45 backdrop-blur-md hover:border-[#F2572B]/60 hover:bg-black/60'
                    : 'border-border/75 bg-background/85 hover:border-[#F2572B]/45 hover:bg-card'
                }`}
              >
                {/* Left: Load into composer to edit */}
                <button
                  type="button"
                  onClick={() => onEdit(text)}
                  disabled={disabled}
                  aria-label="แก้ไขคำตอบแนะนำก่อนส่ง"
                  title="นำลงช่องพิมพ์เพื่อแก้ไขก่อนส่ง"
                  className={`flex w-9 shrink-0 items-center justify-center transition-colors disabled:opacity-40 ${
                    glassMode
                      ? 'text-white/65 hover:bg-white/10 hover:text-white'
                      : 'text-muted-foreground hover:bg-accent/70 hover:text-foreground'
                  }`}
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>

                {/* Middle: Styled roleplay preview */}
                <button
                  type="button"
                  onClick={() => onEdit(text)}
                  disabled={disabled}
                  title={text}
                  className="min-w-0 flex-1 py-2 pr-2 text-left transition-colors disabled:opacity-40"
                >
                  <SuggestionInlineText text={text} glassMode={glassMode} />
                </button>

                {/* Right: Instant send */}
                <button
                  type="button"
                  onClick={() => onSend(text)}
                  disabled={disabled}
                  aria-label="ส่งคำตอบแนะนำนี้ทันที"
                  title="ส่งทันที"
                  className={`flex w-10 shrink-0 items-center justify-center border-l transition-colors active:scale-95 disabled:opacity-40 ${
                    glassMode
                      ? 'border-white/12 text-white/75 hover:bg-[#F2572B]/30 hover:text-white'
                      : 'border-border/60 text-muted-foreground hover:bg-[#F2572B]/15 hover:text-[#F2572B]'
                  }`}
                >
                  <Send className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
      </div>
    </div>
  );
}
