'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth-context';
import { ReaderPreferences } from '@/components/reader-preferences';
import { loginWithNext } from '@/lib/next-path';
import { User, Flame, Coins, CheckCircle2, Circle, Gift, Loader2, LogOut } from 'lucide-react';

interface Mission { id: string; title: string; description?: string; rewardCoins: number; category: string; isCompleted: boolean; }

const TIER_COLORS: Record<string, string> = {
  ROOKIE: 'from-gray-400 to-gray-600',
  PRO: 'from-green-400 to-emerald-600',
  MASTER: 'from-blue-400 to-blue-600',
  LEGEND: 'from-yellow-400 to-amber-600',
  EPIC: 'from-purple-400 to-violet-600',
  MYTHIC: 'from-red-400 to-rose-600',
};

export default function ProfilePage() {
  const { user, token, isLoading: authLoading, refreshUser, logout } = useAuth();
  const router = useRouter();
  const [missions, setMissions] = useState<Mission[]>([]);
  const [checkinStatus, setCheckinStatus] = useState<{ checkedInToday: boolean; streakDay: number; nextCoins: number } | null>(null);
  const [loading, setLoading] = useState(false);
  const [checkinLoading, setCheckinLoading] = useState(false);

  useEffect(() => {
    // The provider restores the token from localStorage in its own effect, so on the first
    // pass it is still null even for someone signed in. Deciding before that settles sent
    // signed-in readers to the login form while the topbar showed their coins — the same
    // bug the chat page had.
    if (authLoading) return;
    if (!token) { router.push(loginWithNext()); return; }
    fetchData();
  }, [token, authLoading]);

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
      alert(`✅ เช็คอินสำเร็จ! รับ ${data.coinsEarned} 🪙 (วันที่ ${data.streakDay})`);
      await refreshUser();
      fetchData();
    } else {
      alert(data.error || 'เกิดข้อผิดพลาด');
    }
  }

  async function handleMission(missionId: string) {
    setLoading(true);
    const res = await fetch(`/api/missions/${missionId}/complete`, { method: 'POST', headers: { Authorization: `Bearer ${token}` } });
    const data = await res.json();
    setLoading(false);
    if (res.ok) {
      alert(`🎉 ภารกิจสำเร็จ! รับ ${data.coinsEarned} 🪙`);
      await refreshUser();
      fetchData();
    }
  }

  if (!user) return <div className="min-h-screen bg-zinc-950 flex items-center justify-center"><Loader2 className="w-8 h-8 text-purple-400 animate-spin" /></div>;

  const tierColor = TIER_COLORS[user.tier] || TIER_COLORS.ROOKIE;

  return (
    <div className="min-h-screen bg-zinc-950 text-white px-4 py-8">
      <div className="max-w-2xl mx-auto space-y-6">
        {/* Profile Card */}
        <div className="bg-zinc-900 border border-white/10 rounded-2xl p-6">
          <div className="flex items-center gap-4">
            <div className={`w-16 h-16 rounded-full bg-gradient-to-br ${tierColor} flex items-center justify-center text-2xl font-bold text-white shadow-xl`}>
              {user.username[0]?.toUpperCase()}
            </div>
            <div>
              <h1 className="text-xl font-bold font-athiti text-white">{user.username}</h1>
              <p className="text-zinc-400 font-athiti text-sm">{user.email}</p>
              <div className={`inline-flex items-center gap-1.5 mt-1 px-3 py-1 rounded-full bg-gradient-to-r ${tierColor} text-white text-xs font-bold font-athiti`}>
                ⭐ {user.tier}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4 mt-6 pt-6 border-t border-white/10">
            <div className="text-center">
              <div className="flex items-center justify-center gap-1 text-yellow-400 mb-1"><Coins className="w-4 h-4" /></div>
              <p className="text-xl font-bold text-white font-athiti">{user.coins.toLocaleString()}</p>
              <p className="text-xs text-zinc-500 font-athiti">เหรียญ</p>
            </div>
            <div className="text-center">
              <div className="flex items-center justify-center gap-1 text-orange-400 mb-1"><Flame className="w-4 h-4" /></div>
              <p className="text-xl font-bold text-white font-athiti">{user.streakCount}</p>
              <p className="text-xs text-zinc-500 font-athiti">วัน streak</p>
            </div>
            <div className="text-center">
              <div className="flex items-center justify-center gap-1 text-purple-400 mb-1"><User className="w-4 h-4" /></div>
              <p className="text-xl font-bold text-white font-athiti">1</p>
              <p className="text-xs text-zinc-500 font-athiti">ตัวละคร</p>
            </div>
          </div>
        </div>

        {/* Daily Check-in */}
        {checkinStatus && (
          <div className="bg-zinc-900 border border-white/10 rounded-2xl p-6">
            <h2 className="text-lg font-bold font-athiti text-white mb-4 flex items-center gap-2">
              <Flame className="w-5 h-5 text-orange-400" /> เช็คอินประจำวัน
            </h2>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-zinc-300 font-athiti text-sm">Streak ปัจจุบัน: <span className="text-orange-400 font-bold">{checkinStatus.streakDay} วัน 🔥</span></p>
                <p className="text-zinc-500 font-athiti text-xs mt-1">รางวัลวันถัดไป: <span className="text-yellow-400">{checkinStatus.nextCoins} 🪙</span></p>
              </div>
              <button
                onClick={handleCheckin}
                disabled={checkinStatus.checkedInToday || checkinLoading}
                className="px-5 py-2.5 bg-gradient-to-r from-orange-500 to-amber-500 rounded-xl text-white font-semibold font-athiti hover:opacity-90 transition-all disabled:opacity-40 disabled:cursor-not-allowed shadow-lg shadow-orange-500/20 text-sm"
              >
                {checkinLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : checkinStatus.checkedInToday ? '✅ เช็คอินแล้ว' : '🎁 เช็คอิน'}
              </button>
            </div>
          </div>
        )}

        {/* Missions */}
        <div className="bg-zinc-900 border border-white/10 rounded-2xl p-6">
          <h2 className="text-lg font-bold font-athiti text-white mb-4 flex items-center gap-2">
            <Gift className="w-5 h-5 text-purple-400" /> ภารกิจ
          </h2>
          <div className="space-y-3">
            {missions.map(m => (
              <div key={m.id} className={`flex items-center gap-3 p-3 rounded-xl border transition-all ${m.isCompleted ? 'border-green-500/20 bg-green-500/5' : 'border-white/10 bg-zinc-800 hover:border-white/20'}`}>
                {m.isCompleted ? <CheckCircle2 className="w-5 h-5 text-green-400 flex-shrink-0" /> : <Circle className="w-5 h-5 text-zinc-500 flex-shrink-0" />}
                <div className="flex-1 min-w-0">
                  <p className={`text-sm font-semibold font-athiti ${m.isCompleted ? 'text-zinc-500 line-through' : 'text-white'}`}>{m.title}</p>
                  {m.description && <p className="text-xs text-zinc-500 font-athiti">{m.description}</p>}
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <span className="text-xs text-yellow-400 font-bold">+{m.rewardCoins}🪙</span>
                  {!m.isCompleted && (
                    <button onClick={() => handleMission(m.id)} disabled={loading} className="px-3 py-1.5 bg-purple-600/20 border border-purple-500/30 rounded-lg text-purple-300 text-xs font-athiti hover:bg-purple-600/30 transition-all disabled:opacity-50">
                      รับ
                    </button>
                  )}
                </div>
              </div>
            ))}
            {missions.length === 0 && <p className="text-zinc-500 font-athiti text-sm text-center py-4">ไม่มีภารกิจในขณะนี้</p>}
          </div>
        </div>

        <div className="mt-6">
          <ReaderPreferences />
        </div>

        {/* Signing out revokes the token server-side (tokenVersion), so it cannot be
            replayed even if it was copied out of localStorage. There was no way to reach
            that endpoint from the UI at all before this. */}
        <button
          onClick={() => { logout(); router.push('/'); }}
          className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl border border-red-500/25 bg-red-500/5 py-3 font-athiti text-sm font-bold text-red-400 transition-colors hover:bg-red-500/10"
        >
          <LogOut className="h-4 w-4" />
          ออกจากระบบ
        </button>
      </div>
    </div>
  );
}
