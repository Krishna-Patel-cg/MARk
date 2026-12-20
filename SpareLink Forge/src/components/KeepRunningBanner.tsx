import { useEffect, useRef } from 'react';
import { AlertTriangle, Search, ShieldCheck } from 'lucide-react';
import type { AuthSession } from '../types';

interface KeepRunningBannerProps {
  authSession: AuthSession | null;
  onOpenAuth: (mode: 'login' | 'signup') => void;
  onOpenFinder: () => void;
  onSimulateBreakdown: () => void;
}

export function KeepRunningBanner({
  authSession,
  onOpenAuth,
  onOpenFinder,
  onSimulateBreakdown,
}: KeepRunningBannerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = 0;
    let height = 0;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    // Orbital & drifting ember particles
    const sparks = Array.from({ length: 28 }, (_, i) => ({
      angle: (Math.PI * 2 * i) / 28,
      radiusScale: 0.24 + (i % 5) * 0.14,
      speed: (0.18 + (i % 4) * 0.08) * (i % 2 === 0 ? 1 : -1),
      size: 1.8 + (i % 3) * 1.4,
      hue: i % 3 === 0 ? '#2DD4BF' : i % 3 === 1 ? '#FB923C' : '#FACC15',
    }));

    let rafId = 0;
    const render = (now: number) => {
      const t = now / 1000;
      ctx.clearRect(0, 0, width, height);

      // Ambient warm copper & cool mint radial glows
      const g1 = ctx.createRadialGradient(
        width * (0.28 + Math.sin(t * 0.4) * 0.08),
        height * 0.52,
        10,
        width * 0.3,
        height * 0.5,
        width * 0.52
      );
      g1.addColorStop(0, 'rgba(249, 115, 22, 0.24)');
      g1.addColorStop(1, 'rgba(11, 9, 8, 0)');
      ctx.fillStyle = g1;
      ctx.fillRect(0, 0, width, height);

      const g2 = ctx.createRadialGradient(
        width * (0.76 + Math.cos(t * 0.35) * 0.07),
        height * 0.44,
        10,
        width * 0.76,
        height * 0.45,
        width * 0.48
      );
      g2.addColorStop(0, 'rgba(45, 212, 191, 0.18)');
      g2.addColorStop(1, 'rgba(11, 9, 8, 0)');
      ctx.fillStyle = g2;
      ctx.fillRect(0, 0, width, height);

      // Flowing concentric orbital energy rings anchored right side
      const cx = width * 0.76;
      const cy = height * 0.5;
      const maxR = Math.min(width * 0.48, height * 1.1);

      [0.34, 0.56, 0.78, 1.0].forEach((scale, idx) => {
        const r = maxR * scale;
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.strokeStyle =
          idx % 2 === 0 ? 'rgba(251, 146, 60, 0.22)' : 'rgba(45, 212, 191, 0.18)';
        ctx.lineWidth = idx === 1 ? 1.5 : 1;
        ctx.setLineDash(idx % 2 === 0 ? [8, 10] : [4, 12]);
        ctx.lineDashOffset = t * (idx % 2 === 0 ? -18 : 14);
        ctx.stroke();
        ctx.restore();
      });

      // Sweeping pulse wave along rings
      const pulsePhase = (t * 0.45) % 1;
      const pulseR = maxR * (0.12 + pulsePhase * 0.92);
      ctx.beginPath();
      ctx.arc(cx, cy, pulseR, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(250, 204, 21, ${(1 - pulsePhase) * 0.35})`;
      ctx.lineWidth = 2;
      ctx.stroke();

      // Glowing sinusoidal corridor lines crossing the box
      ctx.beginPath();
      for (let x = 0; x <= width; x += 14) {
        const y =
          height * 0.68 +
          Math.sin(x * 0.011 + t * 1.15) * 22 +
          Math.cos(x * 0.005 - t * 0.7) * 14;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = 'rgba(45, 212, 191, 0.24)';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      ctx.beginPath();
      for (let x = 0; x <= width; x += 14) {
        const y =
          height * 0.34 +
          Math.cos(x * 0.009 - t * 0.95) * 20 +
          Math.sin(x * 0.004 + t * 0.8) * 12;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = 'rgba(251, 146, 60, 0.2)';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // Orbiting sparks/nodes around the right-side hub
      for (const s of sparks) {
        const a = s.angle + t * s.speed;
        const r = maxR * s.radiusScale;
        const px = cx + Math.cos(a) * r;
        const py = cy + Math.sin(a) * r * 0.78;
        ctx.beginPath();
        ctx.arc(px, py, s.size, 0, Math.PI * 2);
        ctx.fillStyle = s.hue;
        ctx.globalAlpha = 0.72;
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, []);

  return (
    <section className="glass-surface relative overflow-hidden rounded-3xl border-[#FB923C]/34 min-h-[280px] sm:min-h-[320px] flex items-center">
      {/* Live Animated Canvas Background */}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full"
      />

      {/* Contrast Scrim */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0B0908]/88 via-[#0B0908]/58 to-[#0B0908]/25"
      />

      {/* Foreground Content */}
      <div className="relative z-10 flex w-full flex-col gap-6 px-6 py-10 sm:px-10 lg:flex-row lg:items-center lg:justify-between">
        <div className="max-w-xl space-y-3">
          <p className="inline-flex items-center gap-1.5 font-mono text-xs text-[#2DD4BF]">
            <ShieldCheck className="h-4 w-4" />
            24×7 Nagpur Network
          </p>
          <h2 className="text-[clamp(2rem,3.6vw,3.1rem)] font-bold leading-[1.06] tracking-tight text-[#FFF7ED] text-balance">
            Keep every line <span className="text-[#FB923C]">running.</span>
          </h2>
          <p className="text-sm sm:text-base text-[#D6C7BC]">
            Live stock across MIDC Hingna, MIHAN &amp; Butibori.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {!authSession ? (
            <button
              type="button"
              onClick={() => onOpenAuth('signup')}
              className="tactile-press flex h-12 items-center gap-2 rounded-xl border border-[#2DD4BF]/50 bg-[#2DD4BF]/14 px-6 text-sm font-semibold text-[#99F6E4] hover:bg-[#2DD4BF]/26 whitespace-nowrap"
            >
              Sign Up Free
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenFinder}
              className="tactile-press flex h-12 items-center gap-2 rounded-xl border border-[#2DD4BF]/50 bg-[#2DD4BF]/14 px-6 text-sm font-semibold text-[#99F6E4] hover:bg-[#2DD4BF]/26 whitespace-nowrap"
            >
              <Search className="h-4 w-4" />
              Find Spare Part
            </button>
          )}
          <button
            type="button"
            onClick={onSimulateBreakdown}
            className="tactile-press flex h-12 items-center gap-2 rounded-xl bg-[#F97316] px-6 text-sm font-semibold text-[#0B0908] hover:bg-[#FB923C] whitespace-nowrap"
          >
            <AlertTriangle className="h-4 w-4 stroke-[2.2]" />
            Simulate Breakdown
          </button>
        </div>
      </div>
    </section>
  );
}
