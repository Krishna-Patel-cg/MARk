import { useEffect, useRef } from 'react';
import type { BubbleConfig } from '../types';

interface AmbientBubble {
  x: number;
  y: number;
  r: number;
  speedY: number;
  swayAmp: number;
  swayFreq: number;
  phase: number;
  hue: 'copper' | 'mint' | 'gold';
  opacity: number;
}

const PALETTE = {
  copper: { rgb: '251, 146, 60', rim: '249, 115, 22' },
  mint: { rgb: '45, 212, 191', rim: '45, 212, 191' },
  gold: { rgb: '250, 204, 21', rim: '250, 204, 21' },
};

function spawnBubble(width: number, height: number, startFromTop: boolean): AmbientBubble {
  const roll = Math.random();
  const hue: AmbientBubble['hue'] = roll < 0.56 ? 'copper' : roll < 0.8 ? 'mint' : 'gold';
  const r = 6 + Math.pow(Math.random(), 1.6) * 34;
  return {
    x: Math.random() * width,
    y: startFromTop ? -r - Math.random() * 140 : Math.random() * height,
    r,
    speedY: 18 + Math.random() * 34 + (1 / Math.max(r, 8)) * 110,
    swayAmp: 12 + Math.random() * 28,
    swayFreq: 0.45 + Math.random() * 0.75,
    phase: Math.random() * Math.PI * 2,
    hue,
    opacity: 0.14 + Math.random() * 0.24,
  };
}

interface BubbleFlowCanvasProps {
  config: BubbleConfig;
}

export function BubbleFlowCanvas({ config }: BubbleFlowCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const configRef = useRef(config);
  configRef.current = config;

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

    let bubbles: AmbientBubble[] = Array.from({ length: configRef.current.density }, () =>
      spawnBubble(width, height, false)
    );

    let rafId = 0;
    let lastTime = performance.now();

    const draw = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      const { enabled, density, speed } = configRef.current;

      ctx.clearRect(0, 0, width, height);

      if (enabled) {
        if (bubbles.length < density) {
          for (let i = bubbles.length; i < density; i++) {
            bubbles.push(spawnBubble(width, height, true));
          }
        } else if (bubbles.length > density) {
          bubbles = bubbles.slice(0, density);
        }

        const timeSec = now / 1000;

        for (let i = 0; i < bubbles.length; i++) {
          const b = bubbles[i];
          b.y += b.speedY * speed * dt;
          const swayX = Math.sin(timeSec * b.swayFreq + b.phase) * b.swayAmp;
          const cx = b.x + swayX;
          const cy = b.y;

          if (cy - b.r > height + 30) {
            bubbles[i] = spawnBubble(width, height, true);
            continue;
          }

          const color = PALETTE[b.hue];

          // Translucent glowing body
          const grad = ctx.createRadialGradient(
            cx - b.r * 0.28,
            cy - b.r * 0.28,
            b.r * 0.08,
            cx,
            cy,
            b.r
          );
          grad.addColorStop(0, `rgba(255, 248, 238, ${b.opacity * 0.95})`);
          grad.addColorStop(0.32, `rgba(${color.rgb}, ${b.opacity * 0.42})`);
          grad.addColorStop(0.78, `rgba(${color.rgb}, ${b.opacity * 0.14})`);
          grad.addColorStop(1, `rgba(${color.rim}, ${b.opacity * 0.48})`);

          ctx.beginPath();
          ctx.arc(cx, cy, b.r, 0, Math.PI * 2);
          ctx.fillStyle = grad;
          ctx.fill();

          // Soft rim ring
          ctx.lineWidth = Math.max(0.7, b.r * 0.045);
          ctx.strokeStyle = `rgba(${color.rim}, ${b.opacity * 0.65})`;
          ctx.stroke();

          // Crisp inner crescent highlight
          ctx.beginPath();
          ctx.arc(
            cx - b.r * 0.28,
            cy - b.r * 0.28,
            Math.max(1.4, b.r * 0.2),
            0,
            Math.PI * 2
          );
          ctx.fillStyle = `rgba(255, 250, 242, ${b.opacity * 0.8})`;
          ctx.fill();
        }
      }

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 z-0 pointer-events-none"
    />
  );
}
