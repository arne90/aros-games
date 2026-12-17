import { useEffect, useRef } from 'react';
import type { Side } from '@/lib/types';

const PALETTES: Record<Side, string[]> = {
  white: ['#34d399', '#6ee7b7', '#a7f3d0', '#4ade80', '#e7fff5'],
  black: ['#fb7185', '#ef4444', '#f43f5e', '#fda4af', '#ffe4e6'],
};
// time, launch X, burst X, burst Y, burst radius (fractions of the viewport)
const SALVO = [
  [0, .17, .27, .32, .14], [180, .78, .68, .28, .18], [575, .44, .45, .16, .15],
  [940, .04, .16, .52, .12], [1080, .97, .87, .43, .14], [1490, .72, .62, .43, .12],
  [1800, .27, .31, .26, .15], [2030, .61, .57, .19, .19], [2320, .88, .8, .32, .16],
];
const DURATION = 4100;
const FLIGHT = 640;
const mix = (a: number, b: number, f: number) => a + (b - a) * f;

export default function Fireworks({ team }: { team: Side }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const colors = PALETTES[team];
    const rockets = SALVO.map(() => Array.from({ length: 60 }, (_, i) => ({
      angle: (i / 60) * Math.PI * 2 + Math.random() * .13,
      reach: i % 4 === 0 ? .4 + Math.random() * .4 : .78 + Math.random() * .24,
      color: colors[i % colors.length],
      fade: .72 + Math.random() * .28,
    })));
    let width: number, height: number, unit: number;
    const resize = () => {
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      unit = Math.min(width, height);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.lineCap = 'round';
    };
    resize();
    window.addEventListener('resize', resize);
    let start: number | undefined;
    let frame = 0;
    const draw = (now: number) => {
      start ??= now;
      const elapsed = now - start;
      ctx.clearRect(0, 0, width, height);
      if (elapsed >= DURATION) {
        window.removeEventListener('resize', resize);
        return;
      }
      for (const [i, [delay, launchX, endX, endY, radius]] of SALVO.entries()) {
        const age = elapsed - delay;
        if (age < 0 || age > FLIGHT + 1140) continue;
        if (age < FLIGHT) {
          const time = age / FLIGHT;
          const position = (t: number) => [mix(launchX, endX, t) * width, mix(1, endY, t * (2 - t)) * height];
          for (let j = 0; j < 11; j++) {
            const t = Math.max(0, time - j * .021);
            const [x, y] = position(t);
            ctx.globalAlpha = (1 - j / 11) * .85;
            ctx.fillStyle = colors[j % colors.length];
            ctx.beginPath();
            ctx.arc(x + Math.sin(j * 2.4) * j * .31, y, 2.5 - j * .174, 0, Math.PI * 2);
            ctx.fill();
          }
        } else {
          const time = (age - FLIGHT) / 1140;
          for (const { angle, reach, color, fade } of rockets[i]) {
            const point = (t: number) => {
              const distance = (1 - (1 - t) ** 2.5) * reach * radius * unit;
              return [endX * width + Math.cos(angle) * distance, endY * height + Math.sin(angle) * distance + t * t * unit * .09];
            };
            const [x, y] = point(time);
            const [tailX, tailY] = point(Math.max(0, time - .09));
            ctx.globalAlpha = Math.max(0, 1 - time / fade) ** 1.4;
            ctx.strokeStyle = color;
            ctx.lineWidth = 2.2 - time;
            ctx.beginPath();
            ctx.moveTo(tailX, tailY);
            ctx.lineTo(x, y);
            ctx.stroke();
          }
        }
      }
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', resize);
      ctx.clearRect(0, 0, width, height);
    };
  }, [team]);

  return <canvas ref={canvasRef} aria-hidden="true" className="pointer-events-none fixed inset-0 z-10 h-full w-full" />;
}
