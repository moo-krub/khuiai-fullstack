'use client';
import { useEffect, useState } from 'react';
import { Cpu, Gauge, Loader2, RefreshCw, Zap } from 'lucide-react';

interface EngineStatus {
  online: boolean;
  engine: string;
  version?: string;
  uptimeMs?: number;
  requestsServed?: number;
  port?: number;
  nextVersion?: string;
  reactVersion?: string;
}

interface BenchResult {
  iterations: number;
  rustOnline: boolean;
  rustUs: number | null;
  rustOpsPerSec: number | null;
  jsUs: number;
  jsOpsPerSec: number;
  speedup: number | null;
  nodeCount: number;
}

function formatUptime(ms?: number) {
  if (!ms || ms < 1000) return '0s';
  const sec = Math.floor(ms / 1000);
  if (sec < 60) return `${sec}s`;
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m ${sec % 60}s`;
  return `${Math.floor(min / 60)}h ${min % 60}m`;
}

export function RustEngineCard() {
  const [status, setStatus] = useState<EngineStatus | null>(null);
  const [bench, setBench] = useState<BenchResult | null>(null);
  const [running, setRunning] = useState(false);

  async function refreshStatus() {
    try {
      const res = await fetch('/api/engine/status', { cache: 'no-store' });
      if (res.ok) setStatus(await res.json());
    } catch {
      setStatus({ online: false, engine: 'ts-fallback' });
    }
  }

  useEffect(() => {
    refreshStatus();
  }, []);

  async function runBench() {
    setRunning(true);
    try {
      const res = await fetch('/api/engine/bench', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ iterations: 10000 }),
      });
      if (res.ok) {
        setBench(await res.json());
        refreshStatus();
      }
    } finally {
      setRunning(false);
    }
  }

  const maxUs = bench ? Math.max(bench.jsUs, bench.rustUs ?? bench.jsUs, 1) : 1;

  return (
    <div className="rounded-3xl khui-glass p-6 shadow-xl">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 font-athiti text-lg font-bold text-foreground">
            <span aria-hidden>🦀</span>
            Rust Core Engine
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-barlow text-[10px] font-bold uppercase tracking-wider ${
                status?.online
                  ? 'border border-emerald-500/40 bg-emerald-500/15 text-emerald-500'
                  : 'border border-amber-500/40 bg-amber-500/15 text-amber-500'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  status?.online ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'
                }`}
              />
              {status?.online ? 'Online' : 'TS Fallback'}
            </span>
          </h2>
          <p className="mt-0.5 font-athiti text-xs text-muted-foreground">
            ประมวลผล Roleplay AST &amp; Affinity Scoring ด้วย Native Rust (zero dependencies)
          </p>
        </div>

        <button
          type="button"
          onClick={refreshStatus}
          aria-label="รีเฟรชสถานะเอนจิน"
          className="flex h-8 w-8 items-center justify-center rounded-full border border-border/70 bg-muted/40 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
        >
          <RefreshCw className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Stack Badges */}
      <div className="mt-4 flex flex-wrap gap-1.5">
        <span className="inline-flex items-center gap-1 rounded-full border border-border/70 bg-muted/45 px-2.5 py-1 font-barlow text-[11px] font-semibold text-foreground">
          <Cpu className="h-3 w-3 text-[#F2572B]" />
          Next.js {status?.nextVersion ?? '16.5.3'}
        </span>
        <span className="inline-flex items-center gap-1 rounded-full border border-border/70 bg-muted/45 px-2.5 py-1 font-barlow text-[11px] font-semibold text-foreground">
          React {status?.reactVersion ?? '19.3.1'}
        </span>
        <span className="inline-flex items-center gap-1 rounded-full border border-orange-500/35 bg-orange-500/10 px-2.5 py-1 font-barlow text-[11px] font-semibold text-orange-500">
          {status?.engine ?? 'khui-engine-rust'} v{status?.version ?? '0.1.0'}
        </span>
      </div>

      {/* Live Stats */}
      <div className="mt-4 grid grid-cols-3 gap-2.5">
        <div className="rounded-2xl border border-border/60 bg-muted/35 p-3 text-center">
          <p className="font-barlow text-lg font-bold text-foreground">
            {status?.requestsServed?.toLocaleString() ?? '0'}
          </p>
          <p className="font-athiti text-[11px] text-muted-foreground">Requests</p>
        </div>
        <div className="rounded-2xl border border-border/60 bg-muted/35 p-3 text-center">
          <p className="font-barlow text-lg font-bold text-foreground">{formatUptime(status?.uptimeMs)}</p>
          <p className="font-athiti text-[11px] text-muted-foreground">Uptime</p>
        </div>
        <div className="rounded-2xl border border-border/60 bg-muted/35 p-3 text-center">
          <p className="font-barlow text-lg font-bold text-[#F2572B]">{status?.port ?? 4001}</p>
          <p className="font-athiti text-[11px] text-muted-foreground">Sidecar Port</p>
        </div>
      </div>

      {/* Live Benchmark Trigger */}
      <button
        type="button"
        onClick={runBench}
        disabled={running}
        className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl khui-gradient py-2.5 font-athiti text-sm font-bold text-white shadow-md shadow-[#F2572B]/20 transition-all hover:opacity-95 active:scale-[0.99] disabled:opacity-50"
      >
        {running ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            กำลังทดสอบความเร็ว...
          </>
        ) : (
          <>
            <Zap className="h-4 w-4" />
            ทดสอบความเร็ว Rust vs JS (10,000 รอบ)
          </>
        )}
      </button>

      {/* Benchmark Visualization */}
      {bench && (
        <div className="mt-4 space-y-3 rounded-2xl border border-border/60 bg-muted/30 p-4 animate-slide-up">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-athiti text-xs font-bold text-foreground">
              <Gauge className="h-3.5 w-3.5 text-[#F2572B]" />
              ผล Benchmark ({bench.iterations.toLocaleString()} รอบ)
            </span>
            {bench.speedup !== null && (
              <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 font-athiti text-xs font-bold text-emerald-500">
                {bench.speedup >= 1 ? `Rust เร็วกว่า ${bench.speedup}×` : `JS ${ (1 / bench.speedup).toFixed(2) }×`}
              </span>
            )}
          </div>

          <div className="space-y-2.5">
            {bench.rustOnline && bench.rustUs !== null ? (
              <div>
                <div className="mb-1 flex items-center justify-between font-barlow text-xs">
                  <span className="font-semibold text-orange-500">🦀 Rust (release)</span>
                  <span className="text-foreground">
                    {(bench.rustUs / 1000).toFixed(1)} ms ({bench.rustOpsPerSec?.toLocaleString()} ops/s)
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#EE4036] to-[#FAAF40] transition-all duration-500"
                    style={{ width: `${Math.max(4, Math.round((bench.rustUs / maxUs) * 100))}%` }}
                  />
                </div>
              </div>
            ) : (
              <p className="font-athiti text-xs text-amber-500">
                Rust sidecar ยังไม่ได้เปิดทำงาน (รัน `npm run rust:serve` เพื่อเปิดใช้งาน)
              </p>
            )}

            <div>
              <div className="mb-1 flex items-center justify-between font-barlow text-xs">
                <span className="font-semibold text-sky-500">JS (Node.js V8)</span>
                <span className="text-foreground">
                  {(bench.jsUs / 1000).toFixed(1)} ms ({bench.jsOpsPerSec.toLocaleString()} ops/s)
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-sky-500 to-cyan-400 transition-all duration-500"
                  style={{ width: `${Math.max(4, Math.round((bench.jsUs / maxUs) * 100))}%` }}
                />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
