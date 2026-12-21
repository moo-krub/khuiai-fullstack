'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { LogIn, Eye, EyeOff } from 'lucide-react';
import { useAuth } from '@/lib/auth-context';
import { afterLoginTarget } from '@/lib/next-path';

export interface AuthCopy {
  heading: string;
  subhead: string;
  signIn: string;
  signUp: string;
  emailLabel: string;
  passwordLabel: string;
  displayNameLabel: string;
  switchToSignUp: string;
  switchToSignIn: string;
  submitting: string;
  genericError: string;
}

/**
 * Combined sign-in / sign-up form served at /{locale}/auth.
 * Reads post-auth destination from window.location via afterLoginTarget() (no useSearchParams).
 */
export function AuthForm({ copy }: { copy: AuthCopy }) {
  const { login, register } = useAuth();
  const router = useRouter();
  const [mode, setMode] = useState<'signIn' | 'signUp'>('signIn');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    const result =
      mode === 'signIn' ? await login(email, password) : await register(name, email, password);
    setLoading(false);
    if (result.success) router.push(afterLoginTarget());
    else setError(result.error || copy.genericError);
  }

  return (
    <div className="relative w-full max-w-md animate-slide-up">
      <div className="rounded-3xl khui-glass p-8 shadow-2xl">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl khui-gradient shadow-xl shadow-[#F2572B]/25">
            <LogIn className="h-7 w-7 text-white" />
          </div>
          <h1 className="font-athiti text-2xl font-bold text-foreground">{copy.heading}</h1>
          <p className="mt-1 font-athiti text-sm text-muted-foreground">{copy.subhead}</p>
        </div>

        <div className="mb-5 flex rounded-full border border-border/70 bg-muted/60 p-1">
          {(['signIn', 'signUp'] as const).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => { setMode(key); setError(''); }}
              className={`flex-1 rounded-full py-2 font-athiti text-sm font-bold transition-all ${
                mode === key
                  ? 'khui-gradient text-white shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {key === 'signIn' ? copy.signIn : copy.signUp}
            </button>
          ))}
        </div>

        {error && (
          <div className="mb-4 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-center font-athiti text-sm text-destructive">
            {error}
          </div>
        )}

        <form onSubmit={submit} className="space-y-4">
          {mode === 'signUp' && (
            <div>
              <label className="mb-1.5 block font-athiti text-sm font-medium text-foreground">
                {copy.displayNameLabel}
              </label>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className="w-full rounded-xl border border-border bg-background/80 px-4 py-3 font-athiti text-foreground placeholder:text-muted-foreground transition-all focus:border-[#F2572B]/60 focus:outline-none focus:ring-2 focus:ring-[#F2572B]/15"
              />
            </div>
          )}

          <div>
            <label className="mb-1.5 block font-athiti text-sm font-medium text-foreground">
              {copy.emailLabel}
            </label>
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
            <label className="mb-1.5 block font-athiti text-sm font-medium text-foreground">
              {copy.passwordLabel}
            </label>
            <div className="relative">
              <input
                type={showPwd ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                placeholder="••••••••"
                className="w-full rounded-xl border border-border bg-background/80 px-4 py-3 pr-11 font-athiti text-foreground placeholder:text-muted-foreground transition-all focus:border-[#F2572B]/60 focus:outline-none focus:ring-2 focus:ring-[#F2572B]/15"
              />
              <button
                type="button"
                onClick={() => setShowPwd((v) => !v)}
                aria-label={showPwd ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground transition-colors hover:text-foreground"
              >
                {showPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl khui-gradient py-3 font-athiti font-bold text-white shadow-lg shadow-[#F2572B]/25 transition-all hover:opacity-95 disabled:opacity-50"
          >
            {loading ? copy.submitting : mode === 'signIn' ? copy.signIn : copy.signUp}
          </button>
        </form>

        <button
          type="button"
          onClick={() => { setMode(mode === 'signIn' ? 'signUp' : 'signIn'); setError(''); }}
          className="mt-5 w-full font-athiti text-sm font-medium text-[#F2572B] hover:underline"
        >
          {mode === 'signIn' ? copy.switchToSignUp : copy.switchToSignIn}
        </button>
      </div>
    </div>
  );
}
