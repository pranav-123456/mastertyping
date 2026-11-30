import { useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { useKeyCapture } from '@/hooks/useKeyCapture';
import { playError, playKey, sfx } from '@/lib/sound';
import { gameWords, randomWord } from '@/lib/textgen';
import { cn } from '@/lib/format';
import { GameStats, type GameProps } from './common';

const SYMBOLS = 'abcdefghijkmnpqrstuvwxyz23456789#$%&*';

const TUNING = {
  easy: { perChar: 0.85, words: [1, 2] },
  medium: { perChar: 0.6, words: [2, 3] },
  hard: { perChar: 0.48, words: [2, 4] },
  insane: { perChar: 0.38, words: [3, 5] },
};

function makeCode(difficulty: keyof typeof TUNING, defused: number, pool: string[]): string {
  if (difficulty === 'insane' && defused % 3 === 2) {
    const len = 5 + Math.min(6, Math.floor(defused / 3));
    return Array.from({ length: len }, () => SYMBOLS[Math.floor(Math.random() * SYMBOLS.length)]).join('');
  }
  const [min, max] = TUNING[difficulty].words;
  const n = Math.min(max, min + Math.floor(defused / 4));
  const words = Array.from({ length: n }, () => randomWord(pool));
  if ((difficulty === 'hard' || difficulty === 'insane') && Math.random() < 0.4) {
    const i = Math.floor(Math.random() * words.length);
    words[i] = words[i][0].toUpperCase() + words[i].slice(1);
  }
  if (difficulty !== 'easy' && Math.random() < 0.3) words.push(String(Math.floor(Math.random() * 990) + 10));
  return words.join(' ');
}

export default function BombDefuse({ difficulty, onEnd }: GameProps) {
  const pool = useMemo(() => gameWords(difficulty === 'insane' ? 'hard' : difficulty), [difficulty]);
  const tune = TUNING[difficulty];
  const [, render] = useReducer((x: number) => x + 1, 0);
  const [shake, setShake] = useState(0);
  const g = useRef({
    code: makeCode(difficulty, 0, pool),
    pos: 0,
    wrong: false,
    defused: 0,
    score: 0,
    timeMax: 0,
    deadline: 0,
    state: 'armed' as 'armed' | 'defused' | 'boom',
    stats: new GameStats(),
    over: false,
  });

  const arm = (code: string) => {
    const s = g.current;
    const t = Math.max(2.5, code.length * tune.perChar * Math.pow(0.975, s.defused) + 1.5);
    s.code = code;
    s.pos = 0;
    s.wrong = false;
    s.timeMax = t;
    s.deadline = performance.now() + t * 1000;
    s.state = 'armed';
    render();
  };

  useEffect(() => {
    arm(g.current.code);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const finish = () => {
    const s = g.current;
    if (s.over) return;
    s.over = true;
    onEnd({
      score: Math.round(s.score),
      wpm: s.stats.wpm(),
      accuracy: s.stats.accuracy(),
      level: s.defused,
      durationSec: Math.round(s.stats.elapsedSec()),
      keyStats: s.stats.keyStats,
      headline: s.defused ? `You defused ${s.defused} bomb${s.defused === 1 ? '' : 's'}` : 'Boom! Better luck next time.',
      summary: [
        { label: 'Defused', value: s.defused },
        { label: 'WPM', value: Math.round(s.stats.wpm()) },
        { label: 'Accuracy', value: `${Math.round(s.stats.accuracy())}%` },
        { label: 'Score', value: Math.round(s.score) },
      ],
    });
  };

  const explode = () => {
    const s = g.current;
    s.state = 'boom';
    sfx.explosion();
    sfx.lose();
    setShake((x) => x + 1);
    render();
    setTimeout(finish, 1400);
  };

  // timer
  useEffect(() => {
    let raf = 0;
    let lastSec = -1;
    const loop = () => {
      const s = g.current;
      if (s.state === 'armed') {
        const left = (s.deadline - performance.now()) / 1000;
        if (left <= 0) {
          explode();
          return;
        }
        const sec = Math.ceil(left);
        if (sec !== lastSec) {
          lastSec = sec;
          if (left < 3.5) sfx.beep(left < 1.5);
        }
        render();
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const capture = useKeyCapture({
    onChar: (c) => {
      const s = g.current;
      if (s.state !== 'armed') return;
      const exp = s.code[s.pos];
      const ok = c === exp;
      s.stats.hit(exp, ok);
      if (ok) {
        s.pos++;
        s.wrong = false;
        playKey(c === ' ');
        if (s.pos >= s.code.length) {
          const left = Math.max(0, (s.deadline - performance.now()) / 1000);
          s.defused++;
          s.stats.word();
          s.score += Math.round(s.code.length * 10 + left * 25) * (1 + s.defused * 0.05);
          s.state = 'defused';
          sfx.success();
          render();
          setTimeout(() => arm(makeCode(difficulty, s.defused, pool)), 750);
        }
      } else {
        s.wrong = true;
        s.deadline -= 750; // time penalty
        playError();
        setShake((x) => x + 1);
      }
      render();
    },
    onEscape: () => {
      if (g.current.state === 'armed') explode();
    },
  });

  const s = g.current;
  const left = s.state === 'armed' ? Math.max(0, (s.deadline - performance.now()) / 1000) : 0;
  const frac = s.timeMax ? left / s.timeMax : 0;
  const danger = frac < 0.3;

  return (
    <div
      className={cn('relative flex min-h-[460px] flex-col items-center justify-center gap-8 overflow-hidden rounded-2xl border border-line p-6', s.state === 'boom' ? 'bg-orange-500/30' : 'bg-surface')}
      onClick={capture.focus}
    >
      <textarea {...capture.inputProps} />
      <div className="absolute left-4 top-4 text-sm font-semibold text-muted">
        Defused <span className="text-fg">{s.defused}</span> · Score <span className="text-fg">{Math.round(s.score)}</span>
      </div>

      <div key={shake} className={cn('relative', shake > 0 && 'animate-shake')}>
        {/* Bomb */}
        <svg width="220" height="200" viewBox="0 0 220 200" aria-hidden className={cn(s.state === 'boom' && 'scale-125 opacity-0 transition-all duration-700')}>
          <defs>
            <radialGradient id="bomb" cx="35%" cy="35%" r="70%">
              <stop offset="0" stopColor="#64748b" />
              <stop offset="1" stopColor="#0f172a" />
            </radialGradient>
          </defs>
          <path d="M140 52 C 160 20, 185 30, 190 12" stroke="#a16207" strokeWidth="5" fill="none" strokeLinecap="round" />
          {s.state === 'armed' && (
            <circle cx="190" cy="12" r="7" fill="#fde047" style={{ animation: 'spark 0.3s infinite', transformOrigin: '190px 12px' }} />
          )}
          <rect x="122" y="44" width="30" height="20" rx="4" fill="#334155" transform="rotate(35 137 54)" />
          <circle cx="100" cy="118" r="72" fill="url(#bomb)" />
          <rect x="52" y="100" width="96" height="40" rx="8" fill="#020617" stroke={danger ? '#ef4444' : '#22c55e'} strokeWidth="2" />
          <text x="100" y="128" textAnchor="middle" fontFamily="JetBrains Mono Variable, monospace" fontSize="24" fontWeight="700" fill={danger ? '#ef4444' : '#22c55e'}>
            {s.state === 'defused' ? 'SAFE' : left.toFixed(1)}
          </text>
        </svg>
        {s.state === 'boom' && <div className="absolute inset-0 flex items-center justify-center text-8xl">💥</div>}
      </div>

      <div className="w-full max-w-xl space-y-3">
        <div className="h-2 overflow-hidden rounded-full bg-surface-2">
          <div className={cn('h-full rounded-full transition-[width] duration-100', danger ? 'bg-bad' : 'bg-good')} style={{ width: `${frac * 100}%` }} />
        </div>
        <div className={cn('card px-5 py-4 text-center font-mono text-2xl tracking-wide sm:text-3xl', s.state === 'defused' && 'border-good text-good')}>
          {s.state === 'defused' ? (
            <span>✔ DEFUSED</span>
          ) : (
            [...s.code].map((ch, i) => (
              <span
                key={i}
                className={cn(
                  'rounded px-[1px]',
                  i < s.pos ? 'text-good' : i === s.pos ? (s.wrong ? 'bg-bad text-white' : 'bg-accent/30 text-fg') : 'text-muted',
                )}
              >
                {ch === ' ' ? ' ' : ch}
              </span>
            ))
          )}
        </div>
        <p className="text-center text-xs text-muted">Type the disarm code exactly. Each mistake costs 0.75 seconds!</p>
      </div>
      {!capture.focused && s.state === 'armed' && <div className="absolute inset-0 flex items-center justify-center bg-black/50 text-lg font-semibold text-white">Click to focus — the clock is ticking!</div>}
    </div>
  );
}
