import { useMemo, useRef } from 'react';
import { useKeyCapture } from '@/hooks/useKeyCapture';
import { playError, sfx } from '@/lib/sound';
import { gameWords, randomWord } from '@/lib/textgen';
import { WORDS } from '@/data/words';
import { burst, drawWord, GameStats, lockTarget, stepParticles, themeColors, useCanvas, useGameLoop, type GameProps, type Particle } from './common';

interface Enemy {
  word: string;
  typed: number;
  x: number;
  y: number;
  r: number;
  speed: number;
  spin: number;
  angle: number;
  boss: boolean;
  hue: number;
  dead?: boolean;
}
interface Bullet {
  x: number;
  y: number;
  tx: Enemy;
  t: number;
}

const TUNING = {
  easy: { speed: 26, gap: 2.2, shields: 5 },
  medium: { speed: 34, gap: 1.8, shields: 4 },
  hard: { speed: 44, gap: 1.4, shields: 3 },
  insane: { speed: 58, gap: 1.0, shields: 3 },
};

export default function SpaceBlaster({ difficulty, onEnd }: GameProps) {
  const { canvasRef, size } = useCanvas();
  const pool = useMemo(() => gameWords(difficulty), [difficulty]);
  const bossPool = useMemo(() => WORDS.filter((w) => w.length >= 9), []);
  const tune = TUNING[difficulty];
  const colors = useMemo(() => themeColors(), []);
  const g = useRef({
    enemies: [] as Enemy[],
    bullets: [] as Bullet[],
    particles: [] as Particle[],
    target: null as Enemy | null,
    wave: 1,
    toSpawn: 5,
    spawnIn: 1.5,
    pause: 2,
    score: 0,
    shields: tune.shields,
    combo: 0,
    bestCombo: 0,
    shipAngle: -Math.PI / 2,
    shake: 0,
    over: false,
    banner: { text: 'Wave 1', t: 2 },
    stats: new GameStats(),
    stars: Array.from({ length: 120 }, () => ({ x: Math.random(), y: Math.random(), z: 0.2 + Math.random() * 0.8 })),
  });

  const end = () => {
    const s = g.current;
    if (s.over) return;
    s.over = true;
    sfx.lose();
    onEnd({
      score: Math.round(s.score),
      wpm: s.stats.wpm(),
      accuracy: s.stats.accuracy(),
      level: s.wave,
      durationSec: Math.round(s.stats.elapsedSec()),
      keyStats: s.stats.keyStats,
      headline: `You survived until wave ${s.wave}`,
      summary: [
        { label: 'Wave', value: s.wave },
        { label: 'WPM', value: Math.round(s.stats.wpm()) },
        { label: 'Accuracy', value: `${Math.round(s.stats.accuracy())}%` },
        { label: 'Best combo', value: s.bestCombo },
      ],
    });
  };

  const fire = (e: Enemy) => {
    const { w, h } = size.current;
    g.current.bullets.push({ x: w / 2, y: h - 60, tx: e, t: 0 });
    sfx.laser();
  };

  const kill = (e: Enemy) => {
    const s = g.current;
    e.dead = true;
    s.target = null;
    s.combo++;
    s.bestCombo = Math.max(s.bestCombo, s.combo);
    s.stats.word();
    s.score += e.word.length * 10 * s.wave * (1 + Math.min(s.combo, 25) * 0.04) + (e.boss ? 500 : 0);
    burst(s.particles, e.x, e.y, `hsl(${e.hue} 90% 65%)`, e.boss ? 60 : 26, e.boss ? 320 : 240);
    sfx.explosion();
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
          fire(t);
          if (t.typed >= t.word.length) kill(t);
        } else {
          s.combo = 0;
          playError();
        }
        return;
      }
      const { h } = size.current;
      const pick = lockTarget(s.enemies, c, (e) => e.y / h);
      if (pick) {
        s.stats.hit(c, true);
        pick.typed = 1;
        s.target = pick;
        fire(pick);
        if (pick.typed >= pick.word.length) kill(pick);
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

  useGameLoop((dt) => {
    const s = g.current;
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx || s.over) return;
    const { w, h, dpr } = size.current;
    const sx = (Math.random() - 0.5) * s.shake;
    const sy = (Math.random() - 0.5) * s.shake;
    s.shake = Math.max(0, s.shake - dt * 30);
    ctx.setTransform(dpr, 0, 0, dpr, sx * dpr, sy * dpr);
    const shipX = w / 2;
    const shipY = h - 60;

    // waves
    if (s.pause > 0) s.pause -= dt;
    else if (s.toSpawn > 0) {
      s.spawnIn -= dt;
      if (s.spawnIn <= 0) {
        const boss = s.wave % 5 === 0 && s.toSpawn === 1;
        const busy = new Set(s.enemies.filter((e) => !e.dead).map((e) => e.word[0]));
        const word = boss ? randomWord(bossPool, busy) : randomWord(pool, busy);
        s.enemies.push({
          word,
          typed: 0,
          x: 40 + Math.random() * (w - 80),
          y: -30,
          r: boss ? 42 : 18 + Math.random() * 10,
          speed: (boss ? 0.45 : 1) * tune.speed * (1 + (s.wave - 1) * 0.07),
          spin: (Math.random() - 0.5) * 2,
          angle: Math.random() * Math.PI,
          boss,
          hue: boss ? 330 : 180 + Math.random() * 120,
        });
        s.toSpawn--;
        s.spawnIn = Math.max(0.5, tune.gap * Math.pow(0.95, s.wave - 1));
      }
    } else if (s.enemies.every((e) => e.dead)) {
      s.wave++;
      s.toSpawn = 4 + s.wave * 2;
      s.pause = 2.2;
      s.banner = { text: s.wave % 5 === 0 ? `Wave ${s.wave} — BOSS` : `Wave ${s.wave}`, t: 2 };
      sfx.success();
    }

    // background
    ctx.fillStyle = '#05060f';
    ctx.fillRect(-10, -10, w + 20, h + 20);
    for (const st of s.stars) {
      st.y += dt * 0.06 * st.z;
      if (st.y > 1) st.y -= 1;
      ctx.fillStyle = `rgba(255,255,255,${0.25 + st.z * 0.6})`;
      ctx.fillRect(st.x * w, st.y * h, st.z * 2, st.z * 2);
    }

    // enemies
    for (const e of s.enemies) {
      if (e.dead) continue;
      const dx = shipX - e.x;
      const dy = shipY - e.y;
      const dist = Math.hypot(dx, dy);
      e.x += (dx / dist) * e.speed * dt;
      e.y += (dy / dist) * e.speed * dt;
      e.angle += e.spin * dt;
      if (dist < e.r + 22) {
        e.dead = true;
        if (s.target === e) s.target = null;
        s.shields -= e.boss ? 2 : 1;
        s.combo = 0;
        s.shake = 14;
        burst(s.particles, e.x, e.y, colors.error, 30);
        sfx.hurt();
        if (s.shields <= 0) {
          end();
          return;
        }
        continue;
      }
      // asteroid body
      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.rotate(e.angle);
      ctx.beginPath();
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2;
        const rr = e.r * (0.82 + ((i * 37) % 7) / 30);
        if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
        else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      ctx.closePath();
      const grd = ctx.createRadialGradient(-e.r / 3, -e.r / 3, 2, 0, 0, e.r);
      grd.addColorStop(0, `hsl(${e.hue} 60% 55%)`);
      grd.addColorStop(1, `hsl(${e.hue} 50% 22%)`);
      ctx.fillStyle = grd;
      ctx.fill();
      ctx.strokeStyle = s.target === e ? colors.accent : `hsl(${e.hue} 70% 70% / 0.6)`;
      ctx.lineWidth = s.target === e ? 3 : 1.5;
      ctx.stroke();
      ctx.restore();
      drawWord(ctx, e.word, e.typed, e.x, e.y + e.r + 16, { typed: colors.accent2 || '#22d3ee', rest: '#f8fafc' }, `600 ${e.boss ? 20 : 16}px "JetBrains Mono Variable", monospace`, s.target === e, colors.accent);
    }
    s.enemies = s.enemies.filter((e) => !e.dead);

    // bullets
    ctx.strokeStyle = colors.accent2 || '#22d3ee';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    for (const b of s.bullets) {
      b.t += dt * 6;
      const t = Math.min(1, b.t);
      const x = b.x + (b.tx.x - b.x) * t;
      const y = b.y + (b.tx.y - b.y) * t;
      const px = b.x + (b.tx.x - b.x) * Math.max(0, t - 0.15);
      const py = b.y + (b.tx.y - b.y) * Math.max(0, t - 0.15);
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(x, y);
      ctx.stroke();
      if (t >= 1) burst(s.particles, x, y, '#a5f3fc', 4, 90);
    }
    s.bullets = s.bullets.filter((b) => b.t < 1);
    stepParticles(ctx, s.particles, dt, 0);

    // ship
    const aim = s.target ? Math.atan2(s.target.y - shipY, s.target.x - shipX) : -Math.PI / 2;
    s.shipAngle += (aim - s.shipAngle) * Math.min(1, dt * 14);
    ctx.save();
    ctx.translate(shipX, shipY);
    ctx.rotate(s.shipAngle + Math.PI / 2);
    ctx.fillStyle = colors.accent;
    ctx.shadowColor = colors.accent;
    ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.moveTo(0, -26);
    ctx.lineTo(18, 18);
    ctx.lineTo(0, 10);
    ctx.lineTo(-18, 18);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#fde68a';
    ctx.beginPath();
    ctx.arc(0, -4, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // shield ring
    ctx.strokeStyle = `rgba(56,189,248,${0.15 + s.shields * 0.08})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(shipX, shipY, 34, 0, Math.PI * 2);
    ctx.stroke();

    // HUD
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    ctx.font = '700 16px "Inter Variable", sans-serif';
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(`Score ${Math.round(s.score)}`, 16, 14);
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(`Wave ${s.wave}  ·  Combo x${s.combo}`, 16, 36);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#38bdf8';
    ctx.fillText(`Shields ${'▮'.repeat(Math.max(0, s.shields))}${'▯'.repeat(Math.max(0, tune.shields - s.shields))}`, w - 16, 14);
    if (s.banner.t > 0) {
      s.banner.t -= dt;
      ctx.globalAlpha = Math.min(1, s.banner.t);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '800 40px "Inter Variable", sans-serif';
      ctx.fillStyle = '#fff';
      ctx.fillText(s.banner.text, w / 2, h / 2 - 40);
      ctx.globalAlpha = 1;
    }
  }, true);

  return (
    <div className="relative h-[min(72vh,600px)] w-full overflow-hidden rounded-2xl border border-line" onClick={capture.focus}>
      <textarea {...capture.inputProps} />
      <canvas ref={canvasRef} className="block" />
      {!capture.focused && <div className="absolute inset-0 flex items-center justify-center bg-black/50 text-lg font-semibold text-white">Click to focus and keep typing</div>}
    </div>
  );
}
