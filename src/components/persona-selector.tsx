'use client';
import { useEffect, useState } from 'react';
import { Check, Plus, Trash2, UserRound, X } from 'lucide-react';
import {
  MAX_PERSONAS,
  loadActivePersonaId,
  loadPersonas,
  saveActivePersonaId,
  savePersonas,
  type StoredPersona,
} from '@/lib/persona';
import { PERSONA_CHANGED, notifyPersonaChanged } from '@/lib/chat-events';

const EMOJI_CHOICES = ['✨', '🐰', '👑', '🦊', '🌙', '🔥', '🌸', '⚡'];

export function PersonaSelector({
  mode = 'panel',
  onClose,
}: {
  mode?: 'panel' | 'modal';
  onClose?: () => void;
}) {
  const [personas, setPersonas] = useState<StoredPersona[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [pronouns, setPronouns] = useState('');
  const [traits, setTraits] = useState('');
  const [bio, setBio] = useState('');
  const [emoji, setEmoji] = useState('✨');

  function syncFromStorage() {
    setPersonas(loadPersonas());
    setActiveId(loadActivePersonaId());
  }

  useEffect(() => {
    syncFromStorage();
    window.addEventListener(PERSONA_CHANGED, syncFromStorage);
    return () => window.removeEventListener(PERSONA_CHANGED, syncFromStorage);
  }, []);

  useEffect(() => {
    if (mode !== 'modal' || !onClose) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mode, onClose]);

  function selectPersona(id: string | null) {
    saveActivePersonaId(id);
    setActiveId(id);
    notifyPersonaChanged();
    if (mode === 'modal') onClose?.();
  }

  function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const cleanName = name.trim();
    if (!cleanName || personas.length >= MAX_PERSONAS) return;
    const next: StoredPersona = {
      id: `custom-${Date.now()}`,
      name: cleanName.slice(0, 60),
      pronouns: pronouns.trim().slice(0, 40),
      traits: traits.trim().slice(0, 200),
      bio: bio.trim().slice(0, 400),
      emoji,
    };
    const updated = [...personas, next];
    savePersonas(updated);
    saveActivePersonaId(next.id);
    setPersonas(updated);
    setActiveId(next.id);
    setCreating(false);
    setName('');
    setPronouns('');
    setTraits('');
    setBio('');
    notifyPersonaChanged();
  }

  function handleDelete(id: string) {
    const updated = personas.filter((p) => p.id !== id);
    savePersonas(updated);
    if (activeId === id) {
      saveActivePersonaId(null);
      setActiveId(null);
    }
    setPersonas(updated);
    notifyPersonaChanged();
  }

  const inner = (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 font-athiti text-lg font-bold text-foreground">
            <UserRound className="h-5 w-5 text-[#F2572B]" />
            ตัวตนสวมบทบาทของฉัน (My Persona)
          </h2>
          <p className="mt-0.5 font-athiti text-xs text-muted-foreground">
            เลือกตัวตนที่ต้องการให้ตัวละคร AI จดจำชื่อ สรรพนาม และนิสัยของคุณระหว่างแชท
          </p>
        </div>
        {mode === 'modal' && onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิด"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Persona List */}
      <div className="grid gap-2.5 sm:grid-cols-2">
        <button
          type="button"
          onClick={() => selectPersona(null)}
          className={`flex items-start gap-3 rounded-2xl border p-3 text-left transition-all ${
            activeId === null
              ? 'border-[#F2572B]/55 bg-[#F2572B]/10 ring-1 ring-[#F2572B]/30'
              : 'border-border/70 bg-muted/30 hover:border-[#F2572B]/35'
          }`}
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-muted text-base">
            🙂
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-athiti text-sm font-bold text-foreground">ไม่ระบุตัวตน (ค่าเริ่มต้น)</p>
            <p className="font-athiti text-[11px] text-muted-foreground">เล่นตามบทบาทเริ่มต้นของตัวละคร</p>
          </div>
          {activeId === null && <Check className="h-4 w-4 shrink-0 text-[#F2572B]" />}
        </button>

        {personas.map((p) => {
          const isActive = activeId === p.id;
          const isCustom = p.id.startsWith('custom-');
          return (
            <div
              key={p.id}
              className={`group relative flex items-start gap-3 rounded-2xl border p-3 transition-all ${
                isActive
                  ? 'border-[#F2572B]/55 bg-[#F2572B]/10 ring-1 ring-[#F2572B]/30'
                  : 'border-border/70 bg-muted/30 hover:border-[#F2572B]/35'
              }`}
            >
              <button
                type="button"
                onClick={() => selectPersona(p.id)}
                className="flex min-w-0 flex-1 items-start gap-3 text-left"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-background/80 text-base shadow-sm">
                  {p.emoji}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-athiti text-sm font-bold text-foreground">{p.name}</p>
                  {p.pronouns && (
                    <p className="truncate font-athiti text-[11px] font-medium text-[#F2572B]">{p.pronouns}</p>
                  )}
                  <p className="line-clamp-2 font-athiti text-[11px] text-muted-foreground">{p.traits || p.bio}</p>
                </div>
              </button>

              <div className="flex shrink-0 flex-col items-center gap-1">
                {isActive && <Check className="h-4 w-4 text-[#F2572B]" />}
                {isCustom && (
                  <button
                    type="button"
                    onClick={() => handleDelete(p.id)}
                    aria-label={`ลบ ${p.name}`}
                    className="rounded-full p-1 text-muted-foreground hover:bg-destructive/15 hover:text-destructive"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Create New Persona */}
      {!creating ? (
        personas.length < MAX_PERSONAS && (
          <button
            type="button"
            onClick={() => setCreating(true)}
            className="flex w-full items-center justify-center gap-1.5 rounded-2xl border border-dashed border-border/80 py-2.5 font-athiti text-xs font-bold text-muted-foreground transition-colors hover:border-[#F2572B]/50 hover:text-[#F2572B]"
          >
            <Plus className="h-4 w-4" />
            สร้างตัวตนใหม่ ({personas.length}/{MAX_PERSONAS})
          </button>
        )
      ) : (
        <form onSubmit={handleCreate} className="space-y-3 rounded-2xl border border-border/70 bg-muted/35 p-4">
          <div className="flex items-center justify-between">
            <p className="font-athiti text-sm font-bold text-foreground">สร้างตัวตนสวมบทบาทใหม่</p>
            <button
              type="button"
              onClick={() => setCreating(false)}
              className="font-athiti text-xs text-muted-foreground hover:text-foreground"
            >
              ยกเลิก
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {EMOJI_CHOICES.map((em) => (
              <button
                key={em}
                type="button"
                onClick={() => setEmoji(em)}
                className={`flex h-8 w-8 items-center justify-center rounded-xl border text-base transition-all ${
                  emoji === em
                    ? 'border-[#F2572B] bg-[#F2572B]/15'
                    : 'border-border/60 bg-background hover:bg-accent'
                }`}
              >
                {em}
              </button>
            ))}
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2">
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              placeholder="ชื่อตัวละครของคุณ เช่น ฟ้าใส"
              className="h-10 rounded-xl border border-border bg-background px-3 font-athiti text-sm text-foreground placeholder:text-muted-foreground focus:border-[#F2572B]/55 focus:outline-none"
            />
            <input
              value={pronouns}
              onChange={(e) => setPronouns(e.target.value)}
              placeholder="สรรพนาม เช่น หนู/ฉัน – พี่"
              className="h-10 rounded-xl border border-border bg-background px-3 font-athiti text-sm text-foreground placeholder:text-muted-foreground focus:border-[#F2572B]/55 focus:outline-none"
            />
          </div>

          <input
            value={traits}
            onChange={(e) => setTraits(e.target.value)}
            placeholder="นิสัย/บทบาท เช่น ขี้อ้อน แต่แอบดื้อ ช่างสังเกต"
            className="h-10 w-full rounded-xl border border-border bg-background px-3 font-athiti text-sm text-foreground placeholder:text-muted-foreground focus:border-[#F2572B]/55 focus:outline-none"
          />

          <textarea
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            rows={2}
            placeholder="เบื้องหลังสั้นๆ (ไม่บังคับ)"
            className="w-full resize-none rounded-xl border border-border bg-background px-3 py-2 font-athiti text-sm text-foreground placeholder:text-muted-foreground focus:border-[#F2572B]/55 focus:outline-none"
          />

          <button
            type="submit"
            disabled={!name.trim()}
            className="w-full rounded-xl khui-gradient py-2.5 font-athiti text-sm font-bold text-white shadow-md shadow-[#F2572B]/20 hover:opacity-95 disabled:opacity-45"
          >
            บันทึกและเลือกใช้ทันที
          </button>
        </form>
      )}
    </div>
  );

  if (mode === 'modal') {
    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm animate-fade-in"
        onClick={onClose}
        role="presentation"
      >
        <div
          className="max-h-[88vh] w-full max-w-xl overflow-y-auto rounded-3xl khui-glass p-6 shadow-2xl animate-slide-up no-scrollbar"
          onClick={(e) => e.stopPropagation()}
          role="dialog"
          aria-modal="true"
          aria-label="เลือกตัวตนสวมบทบาท"
        >
          {inner}
        </div>
      </div>
    );
  }

  return <div className="rounded-3xl khui-glass p-6 shadow-xl">{inner}</div>;
}
