import { useMemo, useRef } from 'react';
import { useKeyCapture } from '@/hooks/useKeyCapture';
import { playError, sfx } from '@/lib/sound';
import { gameWords, randomWord } from '@/lib/textgen';
import { burst, drawWord, GameStats, hearts, lockTarget, stepParticles, themeColors, useCanvas, useGameLoop, type GameProps, type Particle } from './common';

interface Drop {
  word: string;
  typed: number;
  x: number;
  y: number;
  speed: number;
  power: 'freeze' | 'bomb' | null;
  dead?: boolean;
}

const TUNING = {
  easy: { fall: 14, spawn: 2.4, lives: 5 },
  medium: { fall: 11, spawn: 1.9, lives: 5 },
  hard: { fall: 9, spawn: 1.5, lives: 4 },
  insane: { fall: 7, spawn: 1.1, lives: 3 },
};

export default function WordRain({ difficulty, onEnd }: GameProps) {
  const { canvasRef, size } = useCanvas();
  const pool = useMemo(() => gameWords(difficulty), [difficulty]);
  const tune = TUNING[difficulty];
  const g = useRef({
    drops: [] as Drop[],
    target: null as Drop | null,
    particles: [] as Particle[],
    score: 0,
    lives: tune.lives,
    level: 1,
    cleared: 0,
    combo: 0,
    spawnIn: 0.5,
    freezeUntil: 0,
    flash: 0,
    banner: { text: 'Level 1', t: 1.5 },
    over: false,
    stats: new GameStats(),
    rain: Array.from({ length: 80 }, () => ({ x: Math.random(), y: Math.random(), l: 8 + Math.random() * 14 })),
  });
  const colors = useMemo(() => themeColors(), []);

  const end = () => {
    const s = g.current;
    if (s.over) return;
    s.over = true;
    sfx.lose();
    onEnd({
      score: Math.round(s.score),
      wpm: s.stats.wpm(),
      accuracy: s.stats.accuracy(),
      level: s.level,
      durationSec: Math.round(s.stats.elapsedSec()),
      keyStats: s.stats.keyStats,
      headline: `You reached level ${s.level}`,
      summary: [
        { label: 'Words cleared', value: s.cleared },
        { label: 'Level', value: s.level },
        { label: 'WPM', value: Math.round(s.stats.wpm()) },
        { label: 'Accuracy', value: `${Math.round(s.stats.accuracy())}%` },
      ],
    });
  };

  const destroy = (d: Drop) => {
    const s = g.current;
    d.dead = true;
    s.target = null;
    s.cleared++;
    s.combo++;
    s.stats.word();
    const mult = 1 + Math.min(s.combo, 20) * 0.05;
    s.score += d.word.length * 10 * s.level * mult;
    burst(s.particles, d.x, d.y, d.power ? '#fbbf24' : colors.accent, 22);
    sfx.pop();
    if (d.power === 'freeze') {
      s.freezeUntil = performance.now() + 4000;
      s.banner = { text: '❄ Freeze!', t: 1.2 };
    } else if (d.power === 'bomb') {
      for (const o of s.drops) {
        if (o.dead) continue;
        o.dead = true;
        s.score += o.word.length * 5 * s.level;
        burst(s.particles, o.x, o.y, '#f97316', 14);
      }
      sfx.explosion();
      s.banner = { text: '💥 Boom!', t: 1.2 };
    }
    if (s.cleared % 10 === 0) {
      s.level++;
      s.banner = { text: `Level ${s.level}`, t: 1.5 };
      sfx.success();
    }
  };

  const capture = useKeyCapture({
    onChar: (c) => {
      const s = g.current;
      if (s.over || c === ' ') return;
      if (s.target && !s.target.dead) {
        const exp = s.target.word[s.target.typed];
        const ok = exp === c;
        s.stats.hit(exp, ok);
        if (ok) {
          s.target.typed++;
          sfx.tick();
          if (s.target.typed >= s.target.word.length) destroy(s.target);
        } else {
          s.combo = 0;
          playError();
        }
        return;
      }
      const t = lockTarget(s.drops, c, (d) => d.y);
      if (t) {
        s.stats.hit(c, true);
        t.typed = 1;
        s.target = t;
        sfx.tick();
        if (t.typed >= t.word.length) destroy(t);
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
    const frozen = now < s.freezeUntil;
    const speedMul = frozen ? 0.25 : 1;

    // spawn
    s.spawnIn -= dt;
    if (s.spawnIn <= 0) {
      const busy = new Set(s.drops.filter((d) => !d.dead).map((d) => d.word[0]));
      const word = randomWord(pool, busy);
      const fall = tune.fall / (1 + (s.level - 1) * 0.08);
      const power = Math.random() < 0.06 ? (Math.random() < 0.5 ? 'freeze' : 'bomb') : null;
      ctx.font = '600 18px "JetBrains Mono Variable", monospace';
      const tw = ctx.measureText(word).width;
      s.drops.push({ word, typed: 0, x: tw / 2 + 16 + Math.random() * Math.max(10, w - tw - 32), y: -10, speed: h / fall, power });
      s.spawnIn = Math.max(0.45, tune.spawn * Math.pow(0.93, s.level - 1));
    }

    // background
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#0b1023');
    grad.addColorStop(1, frozen ? '#0d3350' : '#141c3a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = frozen ? 'rgba(160,220,255,0.25)' : 'rgba(140,160,255,0.18)';
    ctx.lineWidth = 1;
    for (const r of s.rain) {
      r.y += dt * 0.9 * speedMul;
      if (r.y > 1) r.y -= 1;
      ctx.beginPath();
      ctx.moveTo(r.x * w, r.y * h);
      ctx.lineTo(r.x * w - 3, r.y * h + r.l);
      ctx.stroke();
    }
    // ground
    ctx.fillStyle = s.flash > 0 ? `rgba(244,63,94,${s.flash})` : 'rgba(255,255,255,0.06)';
    ctx.fillRect(0, h - 28, w, 28);
    s.flash = Math.max(0, s.flash - dt * 2);

    // drops
    for (const d of s.drops) {
      if (d.dead) continue;
      d.y += d.speed * dt * speedMul;
      if (d.y > h - 34) {
        d.dead = true;
        if (s.target === d) s.target = null;
        s.lives--;
        s.combo = 0;
        s.flash = 0.7;
        sfx.hurt();
        burst(s.particles, d.x, h - 30, colors.error, 12);
        if (s.lives <= 0) {
          end();
          return;
        }
        continue;
      }
      drawWord(
        ctx,
        d.word,
        d.typed,
        d.x,
        d.y,
        { typed: colors.accent2 || '#22d3ee', rest: d.power ? '#fde047' : '#f1f5f9' },
        '600 18px "JetBrains Mono Variable", monospace',
        s.target === d,
        colors.accent,
      );
      if (d.power) {
        ctx.font = '14px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(d.power === 'freeze' ? '❄' : '💣', d.x, d.y - 22);
      }
    }
    s.drops = s.drops.filter((d) => !d.dead);
    stepParticles(ctx, s.particles, dt);

    // HUD
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.font = '700 16px "Inter Variable", sans-serif';
    ctx.fillStyle = '#f1f5f9';
    ctx.fillText(`Score ${Math.round(s.score)}`, 16, 14);
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(`Level ${s.level}  ·  Combo x${s.combo}`, 16, 36);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#fb7185';
    ctx.font = '20px sans-serif';
    ctx.fillText(hearts(s.lives, tune.lives), w - 16, 12);
    if (s.banner.t > 0) {
      s.banner.t -= dt;
      ctx.globalAlpha = Math.min(1, s.banner.t * 2);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '800 42px "Inter Variable", sans-serif';
      ctx.fillStyle = '#fff';
      ctx.fillText(s.banner.text, w / 2, h / 2);
      ctx.globalAlpha = 1;
    }
  }, true);

  return (
    <div className="relative h-[min(70vh,560px)] w-full overflow-hidden rounded-2xl border border-line" onClick={capture.focus}>
      <textarea {...capture.inputProps} />
      <canvas ref={canvasRef} className="block" />
      {!capture.focused && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/50 text-lg font-semibold text-white">Click to focus and keep typing</div>
      )}
    </div>
  );
}
