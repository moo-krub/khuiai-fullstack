'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth-context';
import { ReaderPreferences } from '@/components/reader-preferences';
import { PersonaSelector } from '@/components/persona-selector';
import { RustEngineCard } from '@/components/rust-engine-card';
import { loginWithNext } from '@/lib/next-path';
import {
  User, Flame, Coins, CheckCircle2, Circle, Gift, Loader2, LogOut, Check, AlertCircle,
} from 'lucide-react';

interface Mission { id: string; title: string; description?: string; rewardCoins: number; category: string; isCompleted: boolean; }

const TIER_COLORS: Record<string, string> = {
  ROOKIE: 'from-zinc-400 to-zinc-600',
  PRO: 'from-emerald-400 to-teal-600',
  MASTER: 'from-sky-400 to-blue-600',
  LEGEND: 'from-amber-400 to-orange-500',
  EPIC: 'from-[#EE4036] to-[#FAAF40]',
  MYTHIC: 'from-rose-500 to-orange-500',
};

export default function ProfilePage() {
  const { user, token, isLoading: authLoading, refreshUser, logout } = useAuth();
  const router = useRouter();
  const [missions, setMissions] = useState<Mission[]>([]);
  const [checkinStatus, setCheckinStatus] = useState<{ checkedInToday: boolean; streakDay: number; nextCoins: number } | null>(null);
  const [loading, setLoading] = useState(false);
  const [checkinLoading, setCheckinLoading] = useState(false);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    if (authLoading) return;
    if (!token) { router.push(loginWithNext()); return; }
    fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, authLoading]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  async function fetchData() {
    const headers = { Authorization: `Bearer ${token}` };
    const [missRes, checkinRes] = await Promise.all([
      fetch('/api/missions', { headers }),
      fetch('/api/checkin/status', { headers }),
    ]);
    if (missRes.ok) setMissions(await missRes.json());
    if (checkinRes.ok) setCheckinStatus(await checkinRes.json());
  }

  async function handleCheckin() {
    setCheckinLoading(true);
    const res = await fetch('/api/checkin', { method: 'POST', headers: { Authorization: `Bearer ${token}` } });
    const data = await res.json();
    setCheckinLoading(false);
    if (res.ok) {
      setToast({ type: 'ok', text: `เช็คอินสำเร็จ! รับ +${data.coinsEarned} คอยน์ (Streak วันที่ ${data.streakDay})` });
      await refreshUser();
      fetchData();
    } else {
      setToast({ type: 'err', text: data.error || 'เกิดข้อผิดพลาดในการเช็คอิน' });
    }
  }

  async function handleMission(missionId: string) {
    setLoading(true);
    const res = await fetch(`/api/missions/${missionId}/complete`, { method: 'POST', headers: { Authorization: `Bearer ${token}` } });
    const data = await res.json();
    setLoading(false);
    if (res.ok) {
      setToast({ type: 'ok', text: `ภารกิจสำเร็จ! รับ +${data.coinsEarned} คอยน์` });
      await refreshUser();
      fetchData();
    } else {
      setToast({ type: 'err', text: data.error || 'รับรางวัลไม่สำเร็จ' });
    }
  }

  if (!user) {
    return (
      <div className="flex min-h-[calc(100svh-4rem)] items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-[#F2572B]" />
      </div>
    );
  }

  const tierColor = TIER_COLORS[user.tier] || TIER_COLORS.ROOKIE;
  const streakFill = checkinStatus ? checkinStatus.streakDay % 7 || (checkinStatus.checkedInToday ? 7 : 0) : 0;

  return (
    <div className="min-h-screen bg-background px-4 py-8 text-foreground khui-ambient">
      {/* Inline Toast */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-24 right-4 z-50 flex items-center gap-2 rounded-2xl border px-4 py-3 font-athiti text-sm font-semibold shadow-2xl backdrop-blur-xl animate-slide-up desktop:bottom-6 desktop:right-6 ${
            toast.type === 'ok'
              ? 'border-emerald-500/35 bg-emerald-500/15 text-emerald-500'
              : 'border-destructive/35 bg-destructive/15 text-destructive'
          }`}
        >
          {toast.type === 'ok' ? <Check className="h-4 w-4 shrink-0" /> : <AlertCircle className="h-4 w-4 shrink-0" />}
          <span>{toast.text}</span>
        </div>
      )}

      <div className="mx-auto max-w-2xl space-y-6">
        {/* Profile Card */}
        <div className="rounded-3xl khui-glass p-6 shadow-xl">
          <div className="flex items-center gap-4">
            <div className={`flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${tierColor} text-2xl font-bold text-white shadow-lg`}>
              {user.username[0]?.toUpperCase()}
            </div>
            <div className="min-w-0">
              <h1 className="truncate font-athiti text-2xl font-bold text-foreground">{user.username}</h1>
              <p className="truncate font-athiti text-sm text-muted-foreground">{user.email}</p>
              <div className={`mt-1.5 inline-flex items-center gap-1 rounded-full bg-gradient-to-r ${tierColor} px-3 py-0.5 font-barlow text-[11px] font-bold tracking-wide text-white shadow-sm`}>
                <span>★</span>
                <span>{user.tier}</span>
              </div>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-3 gap-4 border-t border-border/60 pt-5">
            <div className="rounded-2xl bg-muted/40 p-3 text-center">
              <div className="mb-1 flex items-center justify-center text-amber-500"><Coins className="h-4 w-4" /></div>
              <p className="font-barlow text-xl font-bold text-foreground">{user.coins.toLocaleString()}</p>
              <p className="font-athiti text-xs text-muted-foreground">คอยน์</p>
            </div>
            <div className="rounded-2xl bg-muted/40 p-3 text-center">
              <div className="mb-1 flex items-center justify-center text-[#F2572B]"><Flame className="h-4 w-4" /></div>
              <p className="font-barlow text-xl font-bold text-foreground">{user.streakCount}</p>
              <p className="font-athiti text-xs text-muted-foreground">วัน Streak</p>
            </div>
            <div className="rounded-2xl bg-muted/40 p-3 text-center">
              <div className="mb-1 flex items-center justify-center text-rose-500"><User className="h-4 w-4" /></div>
              <p className="font-barlow text-xl font-bold text-foreground">1</p>
              <p className="font-athiti text-xs text-muted-foreground">ระดับบัญชี</p>
            </div>
          </div>
        </div>

        {/* Daily Check-in */}
        {checkinStatus && (
          <div className="rounded-3xl khui-glass p-6 shadow-xl">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="flex items-center gap-2 font-athiti text-lg font-bold text-foreground">
                  <Flame className="h-5 w-5 text-[#F2572B]" />
                  เช็คอินประจำวัน
                </h2>
                <p className="mt-1 font-athiti text-sm text-muted-foreground">
                  Streak ปัจจุบัน: <span className="font-bold text-[#F2572B]">{checkinStatus.streakDay} วัน</span> • รางวัลถัดไป{' '}
                  <span className="font-bold text-amber-500">{checkinStatus.nextCoins} 🪙</span>
                </p>
              </div>
              <button
                type="button"
                onClick={handleCheckin}
                disabled={checkinStatus.checkedInToday || checkinLoading}
                className="inline-flex items-center gap-2 rounded-full khui-gradient px-6 py-2.5 font-athiti text-sm font-bold text-white shadow-lg shadow-[#F2572B]/25 transition-all hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-45"
              >
                {checkinLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : checkinStatus.checkedInToday ? (
                  <>
                    <Check className="h-4 w-4" />
                    เช็คอินแล้ว
                  </>
                ) : (
                  '🎁 เช็คอินวันนี้'
                )}
              </button>
            </div>

            {/* 7-day visual streak dots */}
            <div className="mt-5 grid grid-cols-7 gap-2">
              {Array.from({ length: 7 }).map((_, i) => {
                const done = i < streakFill;
                return (
                  <div
                    key={i}
                    className={`flex flex-col items-center justify-center rounded-2xl border py-2.5 transition-all ${
                      done
                        ? 'border-[#F2572B]/40 bg-[#F2572B]/15 text-[#F2572B]'
                        : 'border-border/60 bg-muted/35 text-muted-foreground'
                    }`}
                  >
                    <span className="font-barlow text-xs font-bold">D{i + 1}</span>
                    <span className="mt-0.5 text-xs">{done ? '🔥' : '•'}</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Missions */}
        <div className="rounded-3xl khui-glass p-6 shadow-xl">
          <h2 className="mb-4 flex items-center gap-2 font-athiti text-lg font-bold text-foreground">
            <Gift className="h-5 w-5 text-[#F2572B]" />
            ภารกิจประจำวัน
          </h2>
          <div className="space-y-2.5">
            {missions.map((m) => (
              <div
                key={m.id}
                className={`flex items-center gap-3 rounded-2xl border p-3.5 transition-all ${
                  m.isCompleted
                    ? 'border-emerald-500/25 bg-emerald-500/5'
                    : 'border-border/60 bg-muted/35 hover:border-[#F2572B]/35'
                }`}
              >
                {m.isCompleted ? (
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-500" />
                ) : (
                  <Circle className="h-5 w-5 shrink-0 text-muted-foreground" />
                )}
                <div className="min-w-0 flex-1">
                  <p className={`font-athiti text-sm font-semibold ${m.isCompleted ? 'text-muted-foreground line-through' : 'text-foreground'}`}>
                    {m.title}
                  </p>
                  {m.description && <p className="font-athiti text-xs text-muted-foreground">{m.description}</p>}
                </div>
                <div className="flex shrink-0 items-center gap-2.5">
                  <span className="font-barlow text-xs font-bold text-amber-500">+{m.rewardCoins} 🪙</span>
                  {!m.isCompleted && (
                    <button
                      type="button"
                      onClick={() => handleMission(m.id)}
                      disabled={loading}
                      className="rounded-full border border-[#F2572B]/40 bg-[#F2572B]/12 px-3.5 py-1 font-athiti text-xs font-bold text-[#F2572B] transition-colors hover:bg-[#F2572B] hover:text-white disabled:opacity-50"
                    >
                      รับ
                    </button>
                  )}
                </div>
              </div>
            ))}
            {missions.length === 0 && (
              <p className="py-6 text-center font-athiti text-sm text-muted-foreground">ไม่มีภารกิจในขณะนี้</p>
            )}
          </div>
        </div>

        <PersonaSelector mode="panel" />

        <RustEngineCard />

        <ReaderPreferences />

        <button
          type="button"
          onClick={() => { logout(); router.push('/'); }}
          className="flex w-full items-center justify-center gap-2 rounded-2xl border border-destructive/30 bg-destructive/5 py-3 font-athiti text-sm font-bold text-destructive transition-colors hover:bg-destructive/15"
        >
          <LogOut className="h-4 w-4" />
          ออกจากระบบ
        </button>
      </div>
    </div>
  );
}
