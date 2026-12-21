'use client';
import { useState } from 'react';
import { Loader2, Star, Sparkles } from 'lucide-react';

const SIGNS = [
  { id: 'aries', thaiName: 'เมษ', emoji: '♈', dates: '21 มี.ค. – 19 เม.ย.' },
  { id: 'taurus', thaiName: 'พฤษภ', emoji: '♉', dates: '20 เม.ย. – 20 พ.ค.' },
  { id: 'gemini', thaiName: 'เมถุน', emoji: '♊', dates: '21 พ.ค. – 20 มิ.ย.' },
  { id: 'cancer', thaiName: 'กรกฎ', emoji: '♋', dates: '21 มิ.ย. – 22 ก.ค.' },
  { id: 'leo', thaiName: 'สิงห์', emoji: '♌', dates: '23 ก.ค. – 22 ส.ค.' },
  { id: 'virgo', thaiName: 'กันย์', emoji: '♍', dates: '23 ส.ค. – 22 ก.ย.' },
  { id: 'libra', thaiName: 'ตุลย์', emoji: '♎', dates: '23 ก.ย. – 22 ต.ค.' },
  { id: 'scorpio', thaiName: 'พิจิก', emoji: '♏', dates: '23 ต.ค. – 21 พ.ย.' },
  { id: 'sagittarius', thaiName: 'ธนู', emoji: '♐', dates: '22 พ.ย. – 21 ธ.ค.' },
  { id: 'capricorn', thaiName: 'มังกร', emoji: '♑', dates: '22 ธ.ค. – 19 ม.ค.' },
  { id: 'aquarius', thaiName: 'กุมภ์', emoji: '♒', dates: '20 ม.ค. – 18 ก.พ.' },
  { id: 'pisces', thaiName: 'มีน', emoji: '♓', dates: '19 ก.พ. – 20 มี.ค.' },
];

interface HoroscopeData {
  sign: string;
  thaiName: string;
  title: string;
  description: string;
  luckyNumber: number;
  luckyColor: string;
  compatibility: string;
  advice: string;
}

export default function HoroscopePage() {
  const [selected, setSelected] = useState<string | null>(null);
  const [data, setData] = useState<HoroscopeData | null>(null);
  const [loading, setLoading] = useState(false);

  async function fetchHoroscope(sign: string) {
    setSelected(sign);
    setLoading(true);
    const res = await fetch(`/api/horoscope/${sign}`);
    const result = await res.json();
    setData(result);
    setLoading(false);
  }

  return (
    <div className="min-h-screen bg-background px-4 py-10 text-foreground khui-ambient">
      <div className="mx-auto max-w-4xl">
        <div className="mb-10 text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-3xl khui-gradient shadow-xl shadow-[#F2572B]/25">
            <Star className="h-8 w-8 text-white" />
          </div>
          <h1 className="font-athiti text-3xl font-bold tracking-tight text-foreground">ดวงชะตาประจำวัน</h1>
          <p className="mt-1.5 font-athiti text-sm text-muted-foreground">เลือกราศีของคุณเพื่อเปิดคำทำนายวันนี้</p>
        </div>

        {/* Zodiac Grid */}
        <div className="mb-8 grid grid-cols-3 gap-2.5 sm:grid-cols-4 md:grid-cols-6">
          {SIGNS.map((sign) => {
            const active = selected === sign.id;
            return (
              <button
                key={sign.id}
                type="button"
                onClick={() => fetchHoroscope(sign.id)}
                className={`rounded-2xl border p-3.5 text-center transition-all duration-200 hover:-translate-y-0.5 ${
                  active
                    ? 'border-[#F2572B]/60 bg-[#F2572B]/12 shadow-lg shadow-[#F2572B]/15'
                    : 'border-border/70 bg-card/70 hover:border-[#F2572B]/35 hover:bg-accent/50'
                }`}
              >
                <div className="mb-1 text-2xl">{sign.emoji}</div>
                <p className={`font-athiti text-xs font-bold ${active ? 'text-[#F2572B]' : 'text-foreground'}`}>
                  {sign.thaiName}
                </p>
              </button>
            );
          })}
        </div>

        {loading && (
          <div className="flex justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-[#F2572B]" />
          </div>
        )}

        {!loading && data && (
          <div className="rounded-3xl khui-glass p-6 shadow-2xl animate-slide-up md:p-8">
            <div className="mb-5 flex items-center gap-3.5">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-muted/60 text-3xl">
                {SIGNS.find((s) => s.id === selected)?.emoji}
              </div>
              <div>
                <h2 className="font-athiti text-xl font-bold text-foreground md:text-2xl">{data.title}</h2>
                <p className="font-athiti text-xs text-muted-foreground">
                  {SIGNS.find((s) => s.id === selected)?.dates}
                </p>
              </div>
            </div>

            <p className="mb-6 font-athiti text-sm leading-relaxed text-foreground/90 md:text-base">
              {data.description}
            </p>

            <div className="mb-5 grid grid-cols-3 gap-3">
              <div className="rounded-2xl border border-border/60 bg-muted/40 p-3.5 text-center">
                <p className="mb-1 font-athiti text-xs text-muted-foreground">เลขมงคล</p>
                <p className="font-barlow text-2xl font-bold text-amber-500">{data.luckyNumber}</p>
              </div>
              <div className="rounded-2xl border border-border/60 bg-muted/40 p-3.5 text-center">
                <p className="mb-1 font-athiti text-xs text-muted-foreground">สีมงคล</p>
                <p className="font-athiti text-sm font-bold text-[#F2572B]">{data.luckyColor}</p>
              </div>
              <div className="rounded-2xl border border-border/60 bg-muted/40 p-3.5 text-center">
                <p className="mb-1 font-athiti text-xs text-muted-foreground">เข้ากันได้กับ</p>
                <p className="font-athiti text-xs font-bold text-rose-500">{data.compatibility}</p>
              </div>
            </div>

            <div className="rounded-2xl border border-[#F2572B]/25 bg-[#F2572B]/8 p-4">
              <p className="mb-1 flex items-center gap-1.5 font-athiti text-xs font-bold text-[#F2572B]">
                <Sparkles className="h-3.5 w-3.5" />
                คำแนะนำวันนี้
              </p>
              <p className="font-athiti text-sm text-foreground/90">{data.advice}</p>
            </div>
          </div>
        )}

        {!loading && !data && (
          <div className="rounded-3xl border border-dashed border-border/80 bg-card/40 py-14 text-center">
            <p className="font-athiti text-sm text-muted-foreground">
              เลือกราศีของคุณด้านบนเพื่อเปิดคำทำนาย ⭐
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
