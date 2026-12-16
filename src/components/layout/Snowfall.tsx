import { useEffect, useRef } from "react";

interface Flake {
  x: number;
  y: number;
  r: number;
  vy: number;
  drift: number;
  phase: number;
  alpha: number;
}

const FLAKE_COUNT = 160;

/**
 * Falling snow drawn on a canvas over the whole window. It never takes pointer input, pauses when
 * the window is hidden, and is not drawn at all when Windows asks for reduced motion.
 */
export function Snowfall({ enabled }: { enabled: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!enabled || !canvas) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let width = 0;
    let height = 0;
    let frame = 0;
    let last = performance.now();
    let flakes: Flake[] = [];

    const place = (flake: Flake, anywhere: boolean) => {
      flake.x = Math.random() * width;
      flake.y = anywhere ? Math.random() * height : -flake.r * 2;
    };
    const create = (): Flake => {
      const flake = { x: 0, y: 0, r: 0, vy: 0, drift: 0, phase: 0, alpha: 0 };
      flake.r = 1.8 + Math.random() * 2.6;
      flake.vy = 24 + Math.random() * 40;
      flake.drift = 6 + Math.random() * 14;
      flake.phase = Math.random() * Math.PI * 2;
      flake.alpha = 0.75 + Math.random() * 0.25;
      place(flake, true);
      return flake;
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const draw = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.1);
      last = now;
      ctx.clearRect(0, 0, width, height);
      for (const flake of flakes) {
        flake.y += flake.vy * dt;
        flake.phase += dt * 0.9;
        if (flake.y - flake.r > height) place(flake, false);
        ctx.beginPath();
        ctx.fillStyle = `rgba(255, 255, 255, ${flake.alpha})`;
        ctx.shadowColor = "rgba(255, 255, 255, 0.9)";
        ctx.shadowBlur = flake.r * 2;
        ctx.arc(flake.x + Math.sin(flake.phase) * flake.drift, flake.y, flake.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.shadowBlur = 0;
      frame = requestAnimationFrame(draw);
    };

    const start = () => {
      if (frame !== 0 || document.hidden) return;
      last = performance.now();
      frame = requestAnimationFrame(draw);
    };
    const onVisibility = () => {
      if (document.hidden) {
        cancelAnimationFrame(frame);
        frame = 0;
      } else {
        start();
      }
    };

    resize();
    flakes = Array.from({ length: FLAKE_COUNT }, create);
    window.addEventListener("resize", resize);
    document.addEventListener("visibilitychange", onVisibility);
    start();
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [enabled]);

  if (!enabled) return null;
  return (
    <canvas ref={ref} aria-hidden className="pointer-events-none fixed inset-0 z-40 opacity-100" />
  );
}
