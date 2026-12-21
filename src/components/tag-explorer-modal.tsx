'use client';
import { useEffect, useMemo, useState } from 'react';
import { Search, ShieldCheck, Tags, X, RotateCcw } from 'lucide-react';

export interface SiteTag {
  key: string;
  label: string;
  group: string;
  filterRow?: string | null;
}

const GROUP_ORDER = [
  'ระดับเนื้อหา & ธง',
  'เพศและอัตลักษณ์',
  'บทบาท',
  'แนวเรื่อง',
  'บุคลิก',
  'ความสัมพันธ์',
  'รูปลักษณ์',
];

export function TagExplorerModal({
  tags,
  selected,
  safeMode,
  onToggleTag,
  onToggleSafeMode,
  onClearAll,
  onClose,
}: {
  tags: SiteTag[];
  selected: string[];
  safeMode: boolean;
  onToggleTag: (key: string) => void;
  onToggleSafeMode: () => void;
  onClearAll: () => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState('');

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const grouped = useMemo(() => {
    const q = query.trim().toLowerCase();
    const map = new Map<string, SiteTag[]>();
    for (const tag of tags) {
      if (q && !tag.label.toLowerCase().includes(q) && !tag.key.toLowerCase().includes(q) && !tag.group.toLowerCase().includes(q)) {
        continue;
      }
      const list = map.get(tag.group) ?? [];
      list.push(tag);
      map.set(tag.group, list);
    }

    const orderedGroups: Array<{ group: string; items: SiteTag[] }> = [];
    for (const g of GROUP_ORDER) {
      const items = map.get(g);
      if (items && items.length > 0) {
        orderedGroups.push({ group: g, items });
        map.delete(g);
      }
    }
    for (const [group, items] of map.entries()) {
      if (items.length > 0) orderedGroups.push({ group, items });
    }
    return orderedGroups;
  }, [tags, query]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-0 backdrop-blur-sm animate-fade-in tablet:p-6"
      onClick={onClose}
      role="presentation"
    >
      <div
        className="flex max-h-full w-full max-w-3xl flex-col overflow-hidden bg-card text-card-foreground shadow-2xl animate-slide-up tablet:max-h-[86vh] tablet:rounded-3xl tablet:border tablet:border-border/70"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="สำรวจแท็กทั้งหมด 7 หมวด"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-border/60 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-[#F2572B]/15 text-[#F2572B]">
              <Tags className="h-4 w-4" />
            </span>
            <div>
              <h2 className="font-athiti text-lg font-bold text-foreground">สำรวจแท็กทั้งหมด (7 หมวด)</h2>
              <p className="font-athiti text-xs text-muted-foreground">
                กรองตัวละครตามแนวเรื่อง บทบาท ธงเขียว/แดง/ดำ และรสนิยม
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิด"
            className="flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Search + Safe Mode */}
        <div className="flex flex-wrap items-center gap-2.5 border-b border-border/50 bg-muted/25 px-5 py-3">
          <div className="relative min-w-[200px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="ค้นหาแท็ก เช่น โอเมก้าเวิร์ส, พญานาค, ธงเขียว..."
              className="h-10 w-full rounded-xl border border-border/80 bg-background pl-9 pr-8 font-athiti text-sm text-foreground placeholder:text-muted-foreground focus:border-[#F2572B]/50 focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="ล้างคำค้น"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={onToggleSafeMode}
            aria-pressed={safeMode}
            className={`inline-flex h-10 items-center gap-2 rounded-xl border px-3.5 font-athiti text-xs font-bold transition-all ${
              safeMode
                ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-500'
                : 'border-border/80 bg-background text-muted-foreground hover:text-foreground'
            }`}
          >
            <ShieldCheck className="h-4 w-4" />
            <span>ซ่อน 18+ {safeMode ? '(เปิดอยู่)' : '(ปิดอยู่)'}</span>
          </button>
        </div>

        {/* Grouped Facets */}
        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4 no-scrollbar">
          {grouped.length === 0 ? (
            <p className="py-12 text-center font-athiti text-sm text-muted-foreground">
              ไม่พบแท็กที่ตรงกับ “{query}”
            </p>
          ) : (
            grouped.map(({ group, items }) => (
              <section key={group} className="space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="font-athiti text-xs font-bold uppercase tracking-wide text-muted-foreground">
                    {group}
                  </h3>
                  <span className="font-barlow text-[11px] text-muted-foreground/70">{items.length}</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {items.map((tag) => {
                    const active = selected.includes(tag.key);
                    return (
                      <button
                        key={tag.key}
                        type="button"
                        onClick={() => onToggleTag(tag.key)}
                        className={`rounded-full px-3 py-1.5 font-athiti text-xs font-semibold transition-all ${
                          active
                            ? 'khui-gradient text-white shadow-sm shadow-[#F2572B]/25'
                            : 'border border-border/70 bg-muted/35 text-foreground/85 hover:border-[#F2572B]/40 hover:bg-accent'
                        }`}
                      >
                        {tag.label}
                      </button>
                    );
                  })}
                </div>
              </section>
            ))
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 border-t border-border/60 bg-muted/20 px-5 py-3.5">
          <button
            type="button"
            onClick={onClearAll}
            disabled={selected.length === 0 && !safeMode}
            className="inline-flex items-center gap-1.5 rounded-full px-3 py-2 font-athiti text-xs font-semibold text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:opacity-40"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            ล้างตัวกรอง
          </button>

          <button
            type="button"
            onClick={onClose}
            className="rounded-full khui-gradient px-6 py-2 font-athiti text-sm font-bold text-white shadow-md shadow-[#F2572B]/25 transition-opacity hover:opacity-95"
          >
            ดูผลลัพธ์ {selected.length > 0 ? `(เลือก ${selected.length} แท็ก)` : ''}
          </button>
        </div>
      </div>
    </div>
  );
}
