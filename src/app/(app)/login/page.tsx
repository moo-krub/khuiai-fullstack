'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth-context';
import { afterLoginTarget } from '@/lib/next-path';
import { LogIn, Eye, EyeOff, Sparkles } from 'lucide-react';

export default function LoginPage() {
  const { login } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    const result = await login(email, password);
    setLoading(false);
    if (result.success) {
      router.push(afterLoginTarget());
    } else {
      setError(result.error || 'เข้าสู่ระบบไม่สำเร็จ');
    }
  }

  function fillDemo() {
    setEmail('user1@example.com');
    setPassword('password123');
    setError('');
  }

  return (
    <div className="relative flex min-h-[calc(100svh-4rem)] items-center justify-center bg-background px-4 py-10 khui-ambient">
      <div className="relative w-full max-w-md animate-slide-up">
        <div className="rounded-3xl khui-glass p-8 shadow-2xl">
          <div className="mb-7 text-center">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl khui-gradient shadow-xl shadow-[#F2572B]/25">
              <LogIn className="h-7 w-7 text-white" />
            </div>
            <h1 className="font-athiti text-2xl font-bold text-foreground">เข้าสู่ระบบ</h1>
            <p className="mt-1 font-athiti text-sm text-muted-foreground">ยินดีต้อนรับกลับสู่ Khui AI!</p>
          </div>

          {error && (
            <div className="mb-4 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-center font-athiti text-sm text-destructive">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="mb-1.5 block font-athiti text-sm font-medium text-foreground">อีเมล</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                placeholder="your@email.com"
                className="w-full rounded-xl border border-border bg-background/80 px-4 py-3 font-athiti text-foreground placeholder:text-muted-foreground transition-all focus:border-[#F2572B]/60 focus:outline-none focus:ring-2 focus:ring-[#F2572B]/15"
              />
            </div>
            <div>
              <label className="mb-1.5 block font-athiti text-sm font-medium text-foreground">รหัสผ่าน</label>
              <div className="relative">
                <input
                  type={showPwd ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-border bg-background/80 px-4 py-3 pr-12 font-athiti text-foreground placeholder:text-muted-foreground transition-all focus:border-[#F2572B]/60 focus:outline-none focus:ring-2 focus:ring-[#F2572B]/15"
                />
                <button
                  type="button"
                  onClick={() => setShowPwd(!showPwd)}
                  aria-label={showPwd ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground transition-colors hover:text-foreground"
                >
                  {showPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
            <button
              type="submit"
              disabled={loading}
              className="mt-2 w-full rounded-xl khui-gradient py-3 font-athiti font-bold text-white shadow-lg shadow-[#F2572B]/25 transition-all hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading ? 'กำลังเข้าสู่ระบบ...' : 'เข้าสู่ระบบ'}
            </button>
          </form>

          <div className="mt-6 text-center">
            <p className="font-athiti text-sm text-muted-foreground">
              ยังไม่มีบัญชี?{' '}
              <Link href="/register" className="font-semibold text-[#F2572B] hover:underline">
                สมัครสมาชิกฟรี
              </Link>
            </p>
          </div>

          <div className="mt-5 border-t border-border/60 pt-4 text-center">
            <button
              type="button"
              onClick={fillDemo}
              className="inline-flex items-center gap-1.5 rounded-full border border-border/70 bg-muted/40 px-3.5 py-1.5 font-athiti text-xs font-medium text-muted-foreground transition-colors hover:border-[#F2572B]/40 hover:text-foreground"
            >
              <Sparkles className="h-3.5 w-3.5 text-[#F2572B]" />
              กรอกบัญชีทดสอบ (user1@example.com)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
