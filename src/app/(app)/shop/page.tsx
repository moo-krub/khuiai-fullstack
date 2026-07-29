'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth-context';
import { loginWithNext } from '@/lib/next-path';
import { Coins, ShoppingBag, Loader2, CheckCircle2 } from 'lucide-react';

interface CoinPackage { id: string; coins: number; priceThb: number; bonus: number; label: string; }

export default function ShopPage() {
  const { user, token, refreshUser } = useAuth();
  const router = useRouter();
  const [packages, setPackages] = useState<CoinPackage[]>([]);
  const [loading, setLoading] = useState(true);
  const [purchasing, setPurchasing] = useState<string | null>(null);
  const [successId, setSuccessId] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/coins/packages').then(r => r.json()).then(data => {
      if (Array.isArray(data)) setPackages(data);
    }).finally(() => setLoading(false));
  }, []);

  async function handlePurchase(pkg: CoinPackage) {
    if (!token) { router.push(loginWithNext()); return; }
    setPurchasing(pkg.id);
    const res = await fetch('/api/coins/purchase', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ packageId: pkg.id }),
    });
    const data = await res.json();
    setPurchasing(null);
    if (res.ok) {
      setSuccessId(pkg.id);
      await refreshUser();
      setTimeout(() => setSuccessId(null), 3000);
    }
  }

  const PKG_COLORS = [
    'border-zinc-700 hover:border-zinc-500',
    'border-blue-500/30 hover:border-blue-500/60 bg-blue-500/5',
    'border-purple-500/30 hover:border-purple-500/60 bg-purple-500/5',
    'border-yellow-500/30 hover:border-yellow-500/60 bg-yellow-500/5',
    'border-pink-500/30 hover:border-pink-500/60 bg-pink-500/5',
    'border-red-500/30 hover:border-red-500/60 bg-red-500/5',
  ];

  return (
    <div className="min-h-screen bg-zinc-950 text-white px-4 py-8">
      <div className="max-w-3xl mx-auto">
        <div className="text-center mb-10">
          <div className="w-16 h-16 rounded-full bg-gradient-to-br from-yellow-500 to-amber-500 flex items-center justify-center mx-auto mb-4 shadow-xl shadow-yellow-500/30">
            <ShoppingBag className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-3xl font-bold font-athiti text-white mb-2">ร้านค้าเหรียญ</h1>
          <p className="text-zinc-400 font-athiti">เติมเหรียญเพื่อส่ง Gift ให้ตัวละครที่ชอบ</p>
          {user && (
            <div className="inline-flex items-center gap-2 mt-3 px-4 py-2 bg-yellow-500/10 border border-yellow-500/20 rounded-full">
              <Coins className="w-4 h-4 text-yellow-400" />
              <span className="text-yellow-400 font-bold font-athiti">{user.coins.toLocaleString()} เหรียญ</span>
            </div>
          )}
        </div>

        {loading ? (
          <div className="flex justify-center py-20"><Loader2 className="w-8 h-8 text-yellow-400 animate-spin" /></div>
        ) : (
          <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-4">
            {packages.map((pkg, i) => (
              <div key={pkg.id} className={`relative rounded-2xl border p-5 transition-all cursor-pointer ${PKG_COLORS[i % PKG_COLORS.length]}`}>
                {pkg.label === 'ยอดนิยม' && (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2 px-3 py-1 bg-gradient-to-r from-purple-600 to-pink-600 rounded-full text-xs text-white font-bold font-athiti">
                    🔥 ยอดนิยม
                  </div>
                )}
                <div className="text-center mb-4">
                  <div className="text-4xl mb-2">🪙</div>
                  <p className="text-2xl font-bold text-yellow-400 font-athiti">{pkg.coins.toLocaleString()}</p>
                  {pkg.bonus > 0 && (
                    <p className="text-xs text-green-400 font-athiti">+{pkg.bonus} bonus!</p>
                  )}
                  <p className="text-zinc-400 font-athiti text-sm mt-1">{pkg.label}</p>
                </div>
                <div className="text-center mb-4">
                  <p className="text-lg font-bold text-white font-athiti">฿{pkg.priceThb}</p>
                </div>
                <button
                  onClick={() => handlePurchase(pkg)}
                  disabled={purchasing === pkg.id}
                  className={`w-full py-2.5 rounded-xl text-sm font-semibold font-athiti transition-all ${
                    successId === pkg.id
                      ? 'bg-green-500/20 border border-green-500/40 text-green-400'
                      : 'bg-gradient-to-r from-yellow-500 to-amber-500 text-white hover:opacity-90 shadow-lg shadow-yellow-500/20 disabled:opacity-50'
                  }`}
                >
                  {purchasing === pkg.id ? (
                    <span className="flex items-center justify-center gap-2"><Loader2 className="w-4 h-4 animate-spin" />กำลังซื้อ...</span>
                  ) : successId === pkg.id ? (
                    <span className="flex items-center justify-center gap-2"><CheckCircle2 className="w-4 h-4" />ซื้อสำเร็จ!</span>
                  ) : (
                    '🛒 ซื้อเลย (ทดสอบ)'
                  )}
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="mt-8 p-4 bg-zinc-900 border border-white/10 rounded-2xl text-center">
          <p className="text-zinc-500 font-athiti text-sm">⚠️ นี่คือการ simulation เท่านั้น ไม่มีการชำระเงินจริง</p>
        </div>
      </div>
    </div>
  );
}
