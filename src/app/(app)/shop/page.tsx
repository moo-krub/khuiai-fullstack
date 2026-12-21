'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth-context';
import { loginWithNext } from '@/lib/next-path';
import { Coins, ShoppingBag, Loader2, CheckCircle2, Sparkles } from 'lucide-react';

interface CoinPackage { id: string; coins: number; priceThb: number; bonus: number; label: string; }

export default function ShopPage() {
  const { user, token, refreshUser } = useAuth();
  const router = useRouter();
  const [packages, setPackages] = useState<CoinPackage[]>([]);
  const [loading, setLoading] = useState(true);
  const [purchasing, setPurchasing] = useState<string | null>(null);
  const [successId, setSuccessId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/coins/packages')
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data)) setPackages(data);
      })
      .finally(() => setLoading(false));
  }, []);

  async function handlePurchase(pkg: CoinPackage) {
    if (!token) { router.push(loginWithNext()); return; }
    setErrorMsg(null);
    setPurchasing(pkg.id);
    try {
      const res = await fetch('/api/coins/purchase', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ packageId: pkg.id }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setSuccessId(pkg.id);
        await refreshUser();
        setTimeout(() => setSuccessId(null), 3000);
      } else {
        setErrorMsg(data.error || 'ไม่สามารถดำเนินการเติมคอยน์ได้ในขณะนี้');
      }
    } catch {
      setErrorMsg('เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ กรุณาลองใหม่อีกครั้ง');
    } finally {
      setPurchasing(null);
    }
  }

  return (
    <div className="min-h-screen bg-background px-4 py-10 text-foreground khui-ambient">
      <div className="mx-auto max-w-4xl">
        <div className="mb-10 text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-3xl khui-gradient shadow-xl shadow-[#F2572B]/25">
            <ShoppingBag className="h-8 w-8 text-white" />
          </div>
          <h1 className="font-athiti text-3xl font-bold tracking-tight text-foreground">ร้านค้าเหรียญ</h1>
          <p className="mt-1.5 font-athiti text-sm text-muted-foreground">
            เติมคอยน์เพื่อส่งของขวัญและสนับสนุนครีเอเตอร์ที่ชื่นชอบ
          </p>
          {user && (
            <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-amber-500/30 bg-amber-500/10 px-5 py-2">
              <Coins className="h-4 w-4 text-amber-500" />
              <span className="font-athiti text-sm font-bold text-amber-600 dark:text-amber-400">
                คงเหลือ {user.coins.toLocaleString()} คอยน์
              </span>
            </div>
          )}
        </div>

        {errorMsg && (
          <div className="mb-6 rounded-2xl border border-amber-500/40 bg-amber-500/12 px-4 py-3 text-center font-athiti text-sm font-medium text-amber-600 dark:text-amber-300">
            {errorMsg}
          </div>
        )}

        {loading ? (
          <div className="flex justify-center py-20">
            <Loader2 className="h-8 w-8 animate-spin text-[#F2572B]" />
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3">
            {packages.map((pkg) => {
              const popular = pkg.label === 'ยอดนิยม';
              const done = successId === pkg.id;
              return (
                <div
                  key={pkg.id}
                  className={`relative flex flex-col rounded-3xl p-6 transition-all duration-200 hover:-translate-y-1 hover:shadow-xl ${
                    popular
                      ? 'border-2 border-[#F2572B]/60 bg-card shadow-lg shadow-[#F2572B]/15'
                      : 'khui-glass hover:border-amber-500/40'
                  }`}
                >
                  {popular && (
                    <div className="absolute -top-3 left-1/2 inline-flex -translate-x-1/2 items-center gap-1 rounded-full khui-gradient px-3.5 py-1 font-athiti text-xs font-bold text-white shadow-md">
                      <Sparkles className="h-3 w-3" />
                      ยอดนิยม
                    </div>
                  )}

                  <div className="mb-5 text-center">
                    <div className="mb-2 text-4xl">🪙</div>
                    <p className="font-barlow text-3xl font-bold text-foreground">
                      {pkg.coins.toLocaleString()}
                    </p>
                    {pkg.bonus > 0 ? (
                      <span className="mt-1 inline-block rounded-full bg-emerald-500/15 px-2.5 py-0.5 font-athiti text-xs font-bold text-emerald-500">
                        โบนัส +{pkg.bonus.toLocaleString()}
                      </span>
                    ) : (
                      <span className="mt-1 inline-block h-5" />
                    )}
                    <p className="mt-2 font-athiti text-sm text-muted-foreground">{pkg.label}</p>
                  </div>

                  <div className="mt-auto space-y-3 text-center">
                    <p className="font-barlow text-xl font-bold text-amber-500">฿{pkg.priceThb}</p>
                    <button
                      type="button"
                      onClick={() => handlePurchase(pkg)}
                      disabled={purchasing === pkg.id}
                      className={`w-full rounded-full py-2.5 font-athiti text-sm font-bold transition-all active:scale-[0.98] ${
                        done
                          ? 'border border-emerald-500/40 bg-emerald-500/15 text-emerald-500'
                          : 'khui-gradient text-white shadow-md shadow-[#F2572B]/20 hover:opacity-95 disabled:opacity-50'
                      }`}
                    >
                      {purchasing === pkg.id ? (
                        <span className="flex items-center justify-center gap-2">
                          <Loader2 className="h-4 w-4 animate-spin" />
                          กำลังดำเนินการ...
                        </span>
                      ) : done ? (
                        <span className="flex items-center justify-center gap-2">
                          <CheckCircle2 className="h-4 w-4" />
                          เติมสำเร็จ!
                        </span>
                      ) : (
                        'เติมเลย (ทดสอบ)'
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div className="mt-8 rounded-2xl border border-border/60 bg-card/60 p-4 text-center">
          <p className="font-athiti text-xs text-muted-foreground">
            โหมดจำลอง (Simulation) เพื่อการทดสอบเท่านั้น — ไม่มีการตัดเงินจริง
          </p>
        </div>
      </div>
    </div>
  );
}
