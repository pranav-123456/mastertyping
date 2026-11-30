import { useEffect, useRef } from 'react';
import type { KeyStats } from '@shared';
import type { Difficulty } from './meta';

export interface GameResult {
  score: number;
  wpm: number;
  accuracy: number;
  level: number;
  durationSec: number;
  placement?: number;
  keyStats?: KeyStats;
  summary: { label: string; value: string | number }[];
  headline?: string;
}

export interface GameProps {
  difficulty: Difficulty;
  onEnd: (r: GameResult) => void;
}

/** Tracks keystrokes, accuracy, typed characters and per-key stats for a game session. */
export class GameStats {
  keystrokes = 0;
  correct = 0;
  chars = 0;
  startedAt = performance.now();
  keyStats: KeyStats = {};

  hit(expected: string, ok: boolean) {
    this.keystrokes++;
    if (ok) {
      this.correct++;
      this.chars++;
    }
    const k = expected.toLowerCase();
    if (k.length === 1 && k !== ' ') {
      const s = (this.keyStats[k] ??= { hits: 0, misses: 0 });
      if (ok) s.hits++;
      else s.misses++;
    }
  }
  miss() {
    this.keystrokes++;
  }
  /** count a completed word's separator as typed */
  word() {
    this.chars++;
  }
  elapsedSec() {
    return (performance.now() - this.startedAt) / 1000;
  }
  wpm() {
    const min = this.elapsedSec() / 60;
    return min > 0.02 ? Math.round((this.chars / 5 / min) * 10) / 10 : 0;
  }
  accuracy() {
    return this.keystrokes ? Math.round((this.correct / this.keystrokes) * 1000) / 10 : 100;
  }
}

/** requestAnimationFrame loop with delta time (seconds, clamped). */
export function useGameLoop(tick: (dt: number, now: number) => void, running: boolean) {
  const cb = useRef(tick);
  cb.current = tick;
  useEffect(() => {
    if (!running) return;
    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      cb.current(dt, now);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [running]);
}

/** Keeps a canvas sized to its container at device pixel ratio. Returns logical width/height via ref. */
export function useCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const size = useRef({ w: 800, h: 500, dpr: 1 });
  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    const parent = c.parentElement!;
    const resize = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = parent.clientWidth;
      const h = parent.clientHeight;
      size.current = { w, h, dpr };
      c.width = Math.round(w * dpr);
      c.height = Math.round(h * dpr);
      c.style.width = `${w}px`;
      c.style.height = `${h}px`;
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(parent);
    return () => ro.disconnect();
  }, []);
  return { canvasRef, size };
}

export function themeColors() {
  const s = getComputedStyle(document.documentElement);
  const v = (n: string) => s.getPropertyValue(n).trim();
  return {
    bg: v('--bg'),
    surface: v('--surface'),
    text: v('--text'),
    muted: v('--muted'),
    accent: v('--accent'),
    accent2: v('--accent-2'),
    error: v('--error'),
    success: v('--success'),
    warn: v('--warn'),
  };
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  color: string;
  size: number;
}

export function burst(list: Particle[], x: number, y: number, color: string, n = 18, speed = 220) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const s = speed * (0.3 + Math.random() * 0.7);
    const max = 0.5 + Math.random() * 0.5;
    list.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: max, max, color, size: 2 + Math.random() * 3 });
  }
}

export function stepParticles(ctx: CanvasRenderingContext2D, list: Particle[], dt: number, gravity = 300) {
  for (let i = list.length - 1; i >= 0; i--) {
    const p = list[i];
    p.life -= dt;
    if (p.life <= 0) {
      list.splice(i, 1);
      continue;
    }
    p.vy += gravity * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    ctx.globalAlpha = Math.max(0, p.life / p.max);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/** Target-lock typing used by shooter-style games: first letter locks the closest-danger word. */
export interface Targetable {
  word: string;
  typed: number;
  dead?: boolean;
}

export function lockTarget<T extends Targetable>(items: T[], ch: string, danger: (t: T) => number): T | null {
  let best: T | null = null;
  for (const it of items) {
    if (it.dead || it.word[0] !== ch) continue;
    if (!best || danger(it) > danger(best)) best = it;
  }
  return best;
}

export function drawWord(ctx: CanvasRenderingContext2D, word: string, typed: number, x: number, y: number, colors: { typed: string; rest: string }, font: string, locked = false, lockColor = '#fff') {
  ctx.font = font;
  ctx.textBaseline = 'middle';
  const full = ctx.measureText(word).width;
  const start = x - full / 2;
  if (locked) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    const padX = 8;
    roundRect(ctx, start - padX, y - 14, full + padX * 2, 28, 8);
    ctx.fill();
    ctx.strokeStyle = lockColor;
    ctx.lineWidth = 2;
    ctx.stroke();
  } else {
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    roundRect(ctx, start - 6, y - 12, full + 12, 24, 7);
    ctx.fill();
  }
  const done = word.slice(0, typed);
  ctx.fillStyle = colors.typed;
  ctx.textAlign = 'left';
  ctx.fillText(done, start, y);
  ctx.fillStyle = colors.rest;
  ctx.fillText(word.slice(typed), start + ctx.measureText(done).width, y);
}

export function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function hearts(n: number, max: number) {
  return '❤'.repeat(Math.max(0, n)) + '♡'.repeat(Math.max(0, max - n));
}
