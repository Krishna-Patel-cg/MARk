import { useEffect, useRef } from 'react';

interface Shockwave {
  x: number;
  y: number;
  age: number;
  duration: number;
  maxRadius: number;
  color: string;
  lineWidth: number;
}

interface BurstParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  age: number;
  duration: number;
  color: string;
  hollow: boolean;
}

const BURST_COLORS = ['#FB923C', '#F97316', '#2DD4BF', '#FACC15', '#FED7AA'];

export function ClickBurstLayer() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    let shockwaves: Shockwave[] = [];
    let particles: BurstParticle[] = [];
    let rafId: number | null = null;
    let lastTime = performance.now();

    const step = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      ctx.clearRect(0, 0, width, height);

      // Update & draw expanding dual-ring shockwaves
      const nextShockwaves: Shockwave[] = [];
      for (const s of shockwaves) {
        s.age += dt;
        if (s.age >= s.duration) continue;
        nextShockwaves.push(s);
        if (s.age < 0) continue; // delayed inner ring

        const t = s.age / s.duration;
        const eased = 1 - Math.pow(1 - t, 3);
        const radius = 4 + eased * s.maxRadius;
        const alpha = (1 - t) * 0.78;

        ctx.save();
        ctx.beginPath();
        ctx.arc(s.x, s.y, radius, 0, Math.PI * 2);
        ctx.strokeStyle = s.color;
        ctx.globalAlpha = alpha;
        ctx.lineWidth = s.lineWidth * (1 - t * 0.55);
        ctx.stroke();
        ctx.restore();
      }
      shockwaves = nextShockwaves;

      // Update & draw radial burst micro-particles / bubbles
      const nextParticles: BurstParticle[] = [];
      for (const p of particles) {
        p.age += dt;
        if (p.age >= p.duration) continue;
        nextParticles.push(p);

        const drag = Math.pow(0.08, dt);
        p.vx *= drag;
        p.vy *= drag;
        p.vy += 42 * dt; // subtle gravity drift
        p.x += p.vx * dt;
        p.y += p.vy * dt;

        const t = p.age / p.duration;
        const alpha = Math.pow(1 - t, 1.45) * 0.92;
        const radius = Math.max(0.8, p.r * (1 - t * 0.32));

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.beginPath();
        ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
        if (p.hollow) {
          ctx.strokeStyle = p.color;
          ctx.lineWidth = 1.4;
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(p.x - radius * 0.3, p.y - radius * 0.3, Math.max(0.6, radius * 0.25), 0, Math.PI * 2);
          ctx.fillStyle = '#FFF7ED';
          ctx.fill();
        } else {
          ctx.fillStyle = p.color;
          ctx.fill();
        }
        ctx.restore();
      }
      particles = nextParticles;

      if (shockwaves.length > 0 || particles.length > 0) {
        rafId = requestAnimationFrame(step);
      } else {
        rafId = null;
      }
    };

    const spawnBurst = (x: number, y: number) => {
      // 1. Expanding dual-ring shockwave ripple
      shockwaves.push({
        x,
        y,
        age: 0,
        duration: 0.56,
        maxRadius: 56,
        color: '#FB923C',
        lineWidth: 2.2,
      });
      shockwaves.push({
        x,
        y,
        age: -0.075,
        duration: 0.52,
        maxRadius: 38,
        color: '#2DD4BF',
        lineWidth: 1.6,
      });

      // 2. Radial burst of 12–16 micro-particles/bubbles
      const count = 12 + Math.floor(Math.random() * 5);
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.36;
        const speed = 78 + Math.random() * 145;
        particles.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          r: 2.2 + Math.random() * 3.8,
          age: 0,
          duration: 0.48 + Math.random() * 0.34,
          color: BURST_COLORS[Math.floor(Math.random() * BURST_COLORS.length)],
          hollow: Math.random() < 0.42,
        });
      }

      if (rafId === null) {
        lastTime = performance.now();
        rafId = requestAnimationFrame(step);
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      spawnBurst(e.clientX, e.clientY);
    };

    window.addEventListener('pointerdown', onPointerDown, { passive: true });

    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('resize', resize);
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 z-[9999] pointer-events-none"
    />
  );
}
