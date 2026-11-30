import { useMemo, useRef } from 'react';
import { useKeyCapture } from '@/hooks/useKeyCapture';
import { playError, sfx } from '@/lib/sound';
import { gameWords, randomWord } from '@/lib/textgen';
import { burst, GameStats, lockTarget, stepParticles, useCanvas, useGameLoop, type GameProps, type Particle } from './common';

interface Balloon {
  word: string;
  typed: number;
  x: number;
  y: number;
  r: number;
  speed: number;
  phase: number;
  color: string;
  dead?: boolean;
}

const COLORS = ['#f43f5e', '#f97316', '#eab308', '#22c55e', '#06b6d4', '#3b82f6', '#8b5cf6', '#ec4899'];
const LETTERS = 'asdfghjklqwertyuiopzxcvbnm';
const ROUND = 60;

const TUNING = {
  easy: { gap: 0.95, rise: 9 },
  medium: { gap: 0.9, rise: 8 },
  hard: { gap: 0.85, rise: 7 },
  insane: { gap: 0.7, rise: 6 },
};

export default function BalloonPop({ difficulty, onEnd }: GameProps) {
  const { canvasRef, size } = useCanvas();
  const pool = useMemo(() => (difficulty === 'easy' ? [...LETTERS] : gameWords(difficulty === 'medium' ? 'easy' : difficulty === 'hard' ? 'medium' : 'hard')), [difficulty]);
  const tune = TUNING[difficulty];
  const g = useRef({
    balloons: [] as Balloon[],
    particles: [] as Particle[],
    target: null as Balloon | null,
    score: 0,
    popped: 0,
    escaped: 0,
    combo: 0,
    bestCombo: 0,
    spawnIn: 0.2,
    timeLeft: ROUND,
    over: false,
    clouds: Array.from({ length: 6 }, (_, i) => ({ x: Math.random(), y: 0.1 + i * 0.13, s: 0.6 + Math.random() * 0.8 })),
    stats: new GameStats(),
    lastTick: ROUND,
  });

  const end = () => {
    const s = g.current;
    if (s.over) return;
    s.over = true;
    sfx.success();
    onEnd({
      score: Math.round(s.score),
      wpm: s.stats.wpm(),
      accuracy: s.stats.accuracy(),
      level: s.popped,
      durationSec: Math.round(s.stats.elapsedSec()),
      keyStats: s.stats.keyStats,
      headline: `You popped ${s.popped} balloons!`,
      summary: [
        { label: 'Popped', value: s.popped },
        { label: 'Escaped', value: s.escaped },
        { label: 'Best combo', value: s.bestCombo },
        { label: 'Accuracy', value: `${Math.round(s.stats.accuracy())}%` },
      ],
    });
  };

  const pop = (b: Balloon) => {
    const s = g.current;
    b.dead = true;
    s.target = null;
    s.popped++;
    s.combo++;
    s.bestCombo = Math.max(s.bestCombo, s.combo);
    s.stats.word();
    s.score += 10 * b.word.length * (1 + Math.min(s.combo, 30) * 0.1);
    burst(s.particles, b.x, b.y, b.color, 24, 260);
    sfx.pop();
  };

  const capture = useKeyCapture({
    onChar: (c) => {
      const s = g.current;
      if (s.over || c === ' ') return;
      const t = s.target && !s.target.dead ? s.target : null;
      if (t) {
        const exp = t.word[t.typed];
        const ok = exp === c;
        s.stats.hit(exp, ok);
        if (ok) {
          t.typed++;
          if (t.typed >= t.word.length) pop(t);
        } else {
          s.combo = 0;
          playError();
        }
        return;
      }
      const pick = lockTarget(s.balloons, c, (b) => -b.y);
      if (pick) {
        s.stats.hit(c, true);
        pick.typed = 1;
        s.target = pick;
        if (pick.typed >= pick.word.length) pop(pick);
      } else {
        s.stats.miss();
        s.combo = 0;
        playError();
      }
    },
    onBackspace: () => {
      const s = g.current;
      if (s.target) {
        s.target.typed = 0;
        s.target = null;
      }
    },
    onEscape: end,
  });

  useGameLoop((dt, now) => {
    const s = g.current;
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx || s.over) return;
    const { w, h, dpr } = size.current;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    s.timeLeft -= dt;
    if (Math.ceil(s.timeLeft) !== s.lastTick && s.timeLeft <= 5) {
      s.lastTick = Math.ceil(s.timeLeft);
      sfx.tick();
    }
    if (s.timeLeft <= 0) {
      end();
      return;
    }

    s.spawnIn -= dt;
    if (s.spawnIn <= 0) {
      const busy = new Set(s.balloons.filter((b) => !b.dead).map((b) => b.word[0]));
      const word = randomWord(pool, busy);
      const r = 30 + Math.min(18, word.length * 3);
      s.balloons.push({
        word,
        typed: 0,
        x: r + Math.random() * (w - r * 2),
        y: h + r,
        r,
        speed: h / (tune.rise * (0.85 + Math.random() * 0.3)),
        phase: Math.random() * Math.PI * 2,
        color: COLORS[Math.floor(Math.random() * COLORS.length)],
      });
      const elapsed = ROUND - s.timeLeft;
      s.spawnIn = Math.max(0.35, tune.gap - elapsed * 0.006);
    }

    // sky
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#7dd3fc');
    sky.addColorStop(1, '#e0f2fe');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (const c of s.clouds) {
      c.x += dt * 0.01 * c.s;
      if (c.x > 1.2) c.x = -0.2;
      const cx = c.x * w;
      const cy = c.y * h;
      ctx.beginPath();
      ctx.arc(cx, cy, 22 * c.s, 0, Math.PI * 2);
      ctx.arc(cx + 24 * c.s, cy - 8 * c.s, 28 * c.s, 0, Math.PI * 2);
      ctx.arc(cx + 52 * c.s, cy, 20 * c.s, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#86efac';
    ctx.fillRect(0, h - 18, w, 18);

    for (const b of s.balloons) {
      if (b.dead) continue;
      b.y -= b.speed * dt;
      const x = b.x + Math.sin(now / 700 + b.phase) * 12;
      if (b.y < -b.r * 2) {
        b.dead = true;
        if (s.target === b) s.target = null;
        s.escaped++;
        s.combo = 0;
        continue;
      }
      // string
      ctx.strokeStyle = 'rgba(71,85,105,0.7)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x, b.y + b.r * 1.15);
      ctx.quadraticCurveTo(x + 10, b.y + b.r * 1.6, x - 4, b.y + b.r * 2.2);
      ctx.stroke();
      // body
      const grd = ctx.createRadialGradient(x - b.r * 0.35, b.y - b.r * 0.4, b.r * 0.1, x, b.y, b.r * 1.2);
      grd.addColorStop(0, '#ffffffcc');
      grd.addColorStop(0.25, b.color);
      grd.addColorStop(1, b.color);
      ctx.fillStyle = grd;
      ctx.beginPath();
      ctx.ellipse(x, b.y, b.r, b.r * 1.15, 0, 0, Math.PI * 2);
      ctx.fill();
      if (s.target === b) {
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 3;
        ctx.stroke();
      }
      ctx.fillStyle = b.color;
      ctx.beginPath();
      ctx.moveTo(x - 5, b.y + b.r * 1.2);
      ctx.lineTo(x + 5, b.y + b.r * 1.2);
      ctx.lineTo(x, b.y + b.r * 1.08);
      ctx.fill();
      // text
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `800 ${b.word.length === 1 ? 28 : 17}px "JetBrains Mono Variable", monospace`;
      const done = b.word.slice(0, b.typed);
      const full = ctx.measureText(b.word).width;
      ctx.textAlign = 'left';
      ctx.fillStyle = '#fef08a';
      ctx.fillText(done, x - full / 2, b.y);
      ctx.fillStyle = '#fff';
      ctx.fillText(b.word.slice(b.typed), x - full / 2 + ctx.measureText(done).width, b.y);
    }
    s.balloons = s.balloons.filter((b) => !b.dead);
    stepParticles(ctx, s.particles, dt, 200);

    // HUD
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.font = '800 18px "Inter Variable", sans-serif';
    ctx.fillStyle = '#0f172a';
    ctx.fillText(`Score ${Math.round(s.score)}`, 16, 14);
    ctx.font = '600 14px "Inter Variable", sans-serif';
    ctx.fillStyle = '#334155';
    ctx.fillText(`Popped ${s.popped}  ·  Combo x${s.combo}`, 16, 38);
    ctx.textAlign = 'right';
    ctx.font = '800 28px "JetBrains Mono Variable", monospace';
    ctx.fillStyle = s.timeLeft < 10 ? '#e11d48' : '#0f172a';
    ctx.fillText(`${Math.ceil(s.timeLeft)}`, w - 16, 12);
  }, true);

  return (
    <div className="relative h-[min(70vh,560px)] w-full overflow-hidden rounded-2xl border border-line" onClick={capture.focus}>
      <textarea {...capture.inputProps} />
      <canvas ref={canvasRef} className="block" />
      {!capture.focused && <div className="absolute inset-0 flex items-center justify-center bg-black/40 text-lg font-semibold text-white">Click to focus and keep typing</div>}
    </div>
  );
}
