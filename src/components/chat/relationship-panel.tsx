'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Heart, Flame, CalendarDays, MessageSquare, Archive, Cpu, NotebookPen, Check, User, X, Sparkles, UserRound, Trash2,
} from 'lucide-react';
import { compactNumber } from '@/lib/i18n';
import { CONVERSATION_UPDATED } from '@/lib/chat-events';

export interface ConversationState {
  id: string;
  title: string;
  relationshipStatus?: string | null;
  romance: number;
  intimacy: number;
  notes?: string | null;
  archivedAt?: string | null;
  relationshipMode: boolean;
  aiModel?: string | null;
  messageCount: number;
  daysChatting: number;
  character?: {
    id: string;
    name: string;
    tagline?: string | null;
    avatarUrl?: string | null;
    roleTemplate?: string | null;
    scenario?: string | null;
  } | null;
}

const TIERS = [
  { name: 'คนไม่รู้จัก', from: 0 },
  { name: 'คนรู้จัก', from: 500 },
  { name: 'เพื่อน', from: 1500 },
  { name: 'คนสนิท', from: 3000 },
  { name: 'แฟน', from: 6000 },
  { name: 'คนรัก', from: 12000 },
];

function tierOf(value: number) {
  let index = 0;
  for (let i = 0; i < TIERS.length; i++) if (value >= TIERS[i].from) index = i;
  const current = TIERS[index];
  const next = TIERS[index + 1];
  const span = next ? next.from - current.from : Math.max(1, current.from);
  const filled = next ? (value - current.from) / span : 1;
  return { name: current.name, next: next?.name ?? null, percent: Math.min(100, Math.max(0, filled * 100)) };
}

export function RelationshipPanel({
  conversationId,
  token,
  onArchived,
  onDeleted,
  desktopOpen = true,
  mobileOpen = false,
  onCloseMobile,
}: {
  conversationId: string;
  token: string;
  onArchived?: () => void;
  onDeleted?: () => void;
  desktopOpen?: boolean;
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
}) {
  const [state, setState] = useState<ConversationState | null>(null);
  const [models, setModels] = useState<string[]>([]);
  const [defaultModel, setDefaultModel] = useState<string | null>(null);
  const [notes, setNotes] = useState('');
  const [savedNotes, setSavedNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [notice, setNotice] = useState('');

  const headers = { Authorization: `Bearer ${token}` };

  const loadConversation = useCallback(() => {
    fetch(`/api/conversations/${conversationId}`, { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => (r.ok ? r.json() : null))
      .then((conv) => {
        if (conv?.conversation) {
          setState(conv.conversation);
        }
      })
      .catch(() => {});
  }, [conversationId, token]);

  useEffect(() => {
    let alive = true;
    Promise.all([
      fetch(`/api/conversations/${conversationId}`, { headers }).then((r) => (r.ok ? r.json() : null)),
      fetch('/api/ai/models').then((r) => (r.ok ? r.json() : null)),
    ])
      .then(([conv, modelList]) => {
        if (!alive) return;
        if (conv?.conversation) {
          setState(conv.conversation);
          setNotes(conv.conversation.notes ?? '');
          setSavedNotes(conv.conversation.notes ?? '');
        }
        if (modelList?.models) {
          setModels(modelList.models);
          setDefaultModel(modelList.default ?? null);
        }
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversationId, token]);

  useEffect(() => {
    function onUpdated(e: Event) {
      const detail = (e as CustomEvent<{ conversationId?: string }>).detail;
      if (!detail?.conversationId || detail.conversationId === conversationId) {
        loadConversation();
      }
    }
    window.addEventListener(CONVERSATION_UPDATED, onUpdated);
    return () => window.removeEventListener(CONVERSATION_UPDATED, onUpdated);
  }, [conversationId, loadConversation]);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(''), 2500);
    return () => clearTimeout(t);
  }, [notice]);

  async function patch(body: Record<string, unknown>, message?: string) {
    setSaving(true);
    const res = await fetch(`/api/conversations/${conversationId}`, {
      method: 'PATCH',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    setSaving(false);
    if (!res.ok) {
      setNotice('บันทึกไม่สำเร็จ');
      return null;
    }
    const data = await res.json().catch(() => ({}));
    if (data.conversation) setState((s) => (s ? { ...s, ...data.conversation } : s));
    if (message) setNotice(message);
    return data.conversation;
  }

  const content = !state ? (
    <div className="flex h-40 items-center justify-center">
      <span className="h-5 w-5 animate-spin rounded-full border-2 border-muted-foreground/30 border-t-[#F2572B]" />
    </div>
  ) : (
    (() => {
      const romance = tierOf(state.romance);
      const intimacy = tierOf(state.intimacy);
      const trustScore = Math.min(100, Math.round((state.romance + state.intimacy) / 40 + state.messageCount * 2));
      const archived = Boolean(state.archivedAt);
      return (
        <div className="space-y-4 p-4">
          {state.character && (
            <div className="flex flex-col items-center text-center">
              {state.character.avatarUrl ? (
                <img
                  src={state.character.avatarUrl}
                  alt={state.character.name}
                  className="h-24 w-24 rounded-2xl object-cover ring-1 ring-border/70 shadow-lg"
                />
              ) : (
                <span className="flex h-24 w-24 items-center justify-center rounded-2xl bg-muted">
                  <User className="h-8 w-8 text-muted-foreground" />
                </span>
              )}
              <p className="mt-2.5 font-athiti text-base font-bold text-foreground">{state.character.name}</p>
              {state.character.tagline && (
                <p className="mt-0.5 line-clamp-2 font-athiti text-xs text-muted-foreground">{state.character.tagline}</p>
              )}
              <Link
                href={`/chat?character=${state.character.id}&new=1`}
                onClick={onCloseMobile}
                className="mt-2.5 rounded-full border border-border/80 bg-muted/40 px-4 py-1 font-athiti text-xs font-bold text-foreground transition-colors hover:border-[#F2572B]/40 hover:bg-accent"
              >
                + แชทใหม่
              </Link>
            </div>
          )}

          {/* Relationship meters */}
          <div className="space-y-3.5 rounded-2xl border border-border/60 bg-muted/35 p-3.5">
            {state.relationshipStatus && (
              <p className="font-athiti text-xs text-muted-foreground">
                สถานะ: <span className="font-bold text-foreground">{state.relationshipStatus}</span>
              </p>
            )}
            <Meter
              icon={<Heart className="h-3.5 w-3.5 text-rose-500" />}
              label="ค่าความโรแมนติก"
              raw={state.romance}
              tier={romance}
              barClass="bg-gradient-to-r from-rose-500 to-pink-400"
            />
            <Meter
              icon={<Flame className="h-3.5 w-3.5 text-[#F2572B]" />}
              label="ค่าความสนิทสนม"
              raw={state.intimacy}
              tier={intimacy}
              barClass="bg-gradient-to-r from-[#EE4036] to-[#FAAF40]"
            />
            <div>
              <div className="mb-1.5 flex items-center justify-between font-athiti text-xs">
                <span className="flex items-center gap-1.5 text-muted-foreground">
                  <Sparkles className="h-3.5 w-3.5 text-amber-500" />
                  ความไว้ใจและแรงดึงดูด
                </span>
                <span className="font-barlow font-bold text-foreground">{trustScore}%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-amber-500 to-emerald-400 transition-all duration-500 ease-out"
                  style={{ width: `${Math.max(4, trustScore)}%` }}
                />
              </div>
            </div>
          </div>

          {state.character?.roleTemplate && (
            <div className="rounded-2xl border border-[#F2572B]/25 bg-[#F2572B]/8 p-3">
              <p className="mb-1 flex items-center gap-1.5 font-athiti text-[11px] font-bold text-[#F2572B]">
                <UserRound className="h-3 w-3" />
                บทบาทของคุณในเรื่องนี้
              </p>
              <p className="line-clamp-3 font-athiti text-[11px] leading-relaxed text-foreground/90">
                {state.character.roleTemplate}
              </p>
            </div>
          )}

          {/* Chat facts */}
          <div className="grid grid-cols-2 gap-2">
            <Fact icon={<CalendarDays className="h-4 w-4 text-[#F2572B]" />} value={`${state.daysChatting}`} label="วันที่คุยกัน" />
            <Fact
              icon={<MessageSquare className="h-4 w-4 text-amber-500" />}
              value={compactNumber(state.messageCount)}
              label="ข้อความ"
            />
          </div>

          {/* Relationship mode */}
          <button
            type="button"
            onClick={() => patch({ relationship_mode: !state.relationshipMode })}
            className="flex w-full items-center justify-between rounded-2xl border border-border/60 bg-muted/35 px-3.5 py-2.5 text-left transition-colors hover:border-[#F2572B]/40"
          >
            <span className="font-athiti text-xs font-semibold text-foreground">โหมดความสัมพันธ์</span>
            <span
              className={`flex h-5 w-9 items-center rounded-full px-0.5 transition-colors ${
                state.relationshipMode ? 'justify-end bg-[#F2572B]' : 'justify-start bg-muted-foreground/35'
              }`}
            >
              <span className="h-4 w-4 rounded-full bg-white shadow-sm" />
            </span>
          </button>

          {/* Model picker */}
          {models.length > 0 && (
            <div className="rounded-2xl border border-border/60 bg-muted/35 p-3">
              <p className="mb-2 flex items-center gap-1.5 font-athiti text-xs font-bold text-muted-foreground">
                <Cpu className="h-3.5 w-3.5" />
                โมเดลที่ใช้ในแชทนี้
              </p>
              <div className="space-y-1">
                <ModelOption
                  label={`ค่าเริ่มต้น${defaultModel ? ` (${defaultModel})` : ''}`}
                  selected={!state.aiModel}
                  onClick={() => patch({ ai_model: null }, 'กลับไปใช้โมเดลค่าเริ่มต้น')}
                />
                {models.map((m) => (
                  <ModelOption
                    key={m}
                    label={m}
                    selected={state.aiModel === m}
                    onClick={() => patch({ ai_model: m }, `เปลี่ยนเป็น ${m}`)}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Notes */}
          <div className="rounded-2xl border border-border/60 bg-muted/35 p-3">
            <p className="mb-2 flex items-center gap-1.5 font-athiti text-xs font-bold text-muted-foreground">
              <NotebookPen className="h-3.5 w-3.5" />
              บันทึกของฉัน
            </p>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={3}
              placeholder="จดความทรงจำหรือพล็อตเรื่อง..."
              className="w-full resize-none rounded-xl border border-border/70 bg-background/80 px-2.5 py-2 font-athiti text-xs text-foreground placeholder:text-muted-foreground focus:border-[#F2572B]/50 focus:outline-none"
            />
            <button
              type="button"
              onClick={async () => {
                const updated = await patch({ notes }, 'บันทึกแล้ว');
                if (updated) setSavedNotes(notes);
              }}
              disabled={saving || notes === savedNotes}
              className="mt-2 w-full rounded-full bg-secondary py-1.5 font-athiti text-xs font-bold text-foreground transition-colors hover:bg-accent disabled:opacity-40"
            >
              {notes === savedNotes ? 'บันทึกไว้แล้ว' : saving ? 'กำลังบันทึก...' : 'บันทึก'}
            </button>
          </div>

          <button
            type="button"
            onClick={async () => {
              const updated = await patch({ archived: !archived }, archived ? 'เอาออกจากที่จัดเก็บ' : 'จัดเก็บแชทแล้ว');
              if (updated && !archived) onArchived?.();
            }}
            className="flex w-full items-center justify-center gap-1.5 rounded-full border border-border/70 py-2 font-athiti text-xs font-bold text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
          >
            <Archive className="h-3.5 w-3.5" />
            {archived ? 'เอาออกจากที่จัดเก็บ' : 'จัดเก็บแชทนี้'}
          </button>

          <button
            type="button"
            onClick={async () => {
              if (!confirmDelete) {
                setConfirmDelete(true);
                return;
              }
              setSaving(true);
              const res = await fetch(`/api/conversations/${conversationId}`, {
                method: 'DELETE',
                headers,
              });
              setSaving(false);
              if (res.ok) {
                setConfirmDelete(false);
                onDeleted?.();
              } else {
                setNotice('ลบแชทไม่สำเร็จ');
              }
            }}
            disabled={saving}
            onBlur={() => setConfirmDelete(false)}
            className={`flex w-full items-center justify-center gap-1.5 rounded-full border py-2 font-athiti text-xs font-bold transition-colors disabled:opacity-40 ${
              confirmDelete
                ? 'border-destructive bg-destructive text-white hover:bg-destructive/90'
                : 'border-destructive/30 text-destructive/80 hover:border-destructive/60 hover:bg-destructive/10 hover:text-destructive'
            }`}
          >
            <Trash2 className="h-3.5 w-3.5" />
            {confirmDelete ? 'กดอีกครั้งเพื่อยืนยันลบถาวร' : 'ลบแชทนี้'}
          </button>

          {notice && (
            <p className="flex items-center justify-center gap-1 font-athiti text-xs font-medium text-emerald-500 animate-fade-in">
              <Check className="h-3.5 w-3.5" />
              {notice}
            </p>
          )}
        </div>
      );
    })()
  );

  return (
    <>
      {/* Desktop Collapsible Side Panel */}
      {desktopOpen && (
        <aside className="hidden w-80 min-w-80 overflow-y-auto border-l border-border/60 bg-card/55 backdrop-blur-xl desktop:block no-scrollbar">
          {content}
        </aside>
      )}

      {/* Mobile / Tablet Slide-over Drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-sm animate-fade-in desktop:hidden"
          onClick={onCloseMobile}
          role="presentation"
        >
          <aside
            className="flex h-full w-80 max-w-[88vw] flex-col overflow-y-auto border-l border-border/70 bg-card shadow-2xl no-scrollbar"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label="ข้อมูลความสัมพันธ์และตั้งค่าแชท"
          >
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-border/60 bg-card/90 px-4 py-3 backdrop-blur-md">
              <span className="font-athiti text-sm font-bold text-foreground">ความสัมพันธ์ &amp; โมเดล</span>
              <button
                type="button"
                onClick={onCloseMobile}
                aria-label="ปิด"
                className="flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {content}
          </aside>
        </div>
      )}
    </>
  );
}

function Meter({
  icon,
  label,
  raw,
  tier,
  barClass,
}: {
  icon: React.ReactNode;
  label: string;
  raw: number;
  tier: { name: string; next: string | null; percent: number };
  barClass: string;
}) {
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between font-athiti text-xs">
        <span className="flex items-center gap-1.5 text-muted-foreground">
          {icon}
          {label}
        </span>
        <span className="font-barlow font-bold text-foreground">{raw.toLocaleString('th-TH')}</span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
        <div
          className={`h-full rounded-full transition-all duration-500 ease-out ${barClass}`}
          style={{ width: `${Math.max(2, tier.percent)}%` }}
        />
      </div>
      <p className="mt-1 font-athiti text-[10px] text-muted-foreground">
        {tier.name}
        {tier.next ? ` → ${tier.next}` : ''}
      </p>
    </div>
  );
}

function Fact({ icon, value, label }: { icon: React.ReactNode; value: string; label: string }) {
  return (
    <div className="rounded-2xl border border-border/60 bg-muted/35 p-3 text-center">
      <span className="mx-auto mb-1 flex justify-center">{icon}</span>
      <p className="font-barlow text-sm font-bold text-foreground">{value}</p>
      <p className="font-athiti text-[10px] text-muted-foreground">{label}</p>
    </div>
  );
}

function ModelOption({
  label,
  selected,
  onClick,
}: {
  label: string;
  selected: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex w-full items-center justify-between rounded-xl px-2.5 py-1.5 text-left font-barlow text-[11px] transition-colors ${
        selected
          ? 'bg-[#F2572B]/15 font-semibold text-foreground ring-1 ring-[#F2572B]/30'
          : 'text-muted-foreground hover:bg-accent hover:text-foreground'
      }`}
    >
      <span className="truncate">{label}</span>
      {selected && <Check className="h-3 w-3 shrink-0 text-[#F2572B]" />}
    </button>
  );
}
