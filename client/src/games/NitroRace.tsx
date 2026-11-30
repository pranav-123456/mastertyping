import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Flag } from 'lucide-react';
import { RaceTrack, type Racer } from '@/components/race/RaceTrack';
import { StreamText } from '@/components/typing/StreamText';
import { useKeyCapture } from '@/hooks/useKeyCapture';
import { useStreamTyping } from '@/hooks/useStreamTyping';
import { sfx } from '@/lib/sound';
import { randomQuote } from '@/lib/textgen';
import type { StreamEngine } from '@/lib/typing/streamEngine';
import { useAuth } from '@/store/auth';
import { FONT_SIZES, useSettings } from '@/store/settings';
import type { GameProps } from './common';

const BOT_SPEEDS = { easy: [16, 22, 28], medium: [30, 40, 50], hard: [50, 62, 75], insane: [75, 92, 110] };
const BOT_NAMES = ['Turbo', 'Blaze', 'Drift'];
const BOT_COLORS = ['#22c55e', '#f59e0b', '#06b6d4'];
const NITRO_STREAK = 25;

interface Bot {
  id: string;
  name: string;
  color: string;
  wpm: number;
  chars: number;
  pauseUntil: number;
  finishedAt: number | null;
}

export default function NitroRace({ difficulty, onEnd }: GameProps) {
  const user = useAuth((s) => s.user);
  const fontSize = useSettings((s) => s.fontSize);
  const quote = useMemo(() => randomQuote(difficulty === 'easy' ? 'short' : difficulty === 'medium' ? 'medium' : 'long'), [difficulty]);
  const text = quote.text;
  const [phase, setPhase] = useState<'countdown' | 'racing' | 'done'>('countdown');
  const [count, setCount] = useState(3);
  const [tick, setTick] = useState(0);
  const startAt = useRef(0);
  const streak = useRef(0);
  const nitroChars = useRef(0);
  const youFinishedAt = useRef<number | null>(null);
  const bots = useRef<Bot[]>(
    BOT_SPEEDS[difficulty].map((base, i) => ({
      id: `bot${i}`,
      name: BOT_NAMES[i],
      color: BOT_COLORS[i],
      wpm: base * (0.9 + Math.random() * 0.2),
      chars: 0,
      pauseUntil: 0,
      finishedAt: null,
    })),
  );
  const [place, setPlace] = useState<number | null>(null);

  const onFinish = useCallback(
    (e: StreamEngine) => {
      const p = bots.current.filter((b) => b.finishedAt !== null).length + 1;
      youFinishedAt.current = performance.now();
      setPlace(p);
      setPhase('done');
      if (p === 1) sfx.success();
      const wpm = Math.round(e.wpm() * 10) / 10;
      const acc = Math.round(e.accuracy() * 10) / 10;
      const score = Math.round(wpm * (acc / 100) * 10 + [0, 500, 250, 100, 0][p] + nitroChars.current * 2);
      setTimeout(
        () =>
          onEnd({
            score,
            wpm,
            accuracy: acc,
            level: p,
            placement: p,
            durationSec: Math.round(e.elapsedMs() / 100) / 10,
            keyStats: e.keyStats,
            headline: p === 1 ? '🏆 You won the race!' : `You finished ${['', '1st', '2nd', '3rd', '4th'][p]}`,
            summary: [
              { label: 'Place', value: ['', '1st', '2nd', '3rd', '4th'][p] },
              { label: 'WPM', value: Math.round(wpm) },
              { label: 'Accuracy', value: `${Math.round(acc)}%` },
              { label: 'Nitro chars', value: nitroChars.current },
            ],
          }),
        1600,
      );
    },
    [onEnd],
  );

  const typing = useStreamTyping(text, {
    enabled: phase === 'racing',
    onFinish,
    onKey: (ok) => {
      if (ok) {
        streak.current++;
        if (streak.current >= NITRO_STREAK) nitroChars.current++;
      } else streak.current = 0;
    },
  });

  // countdown
  useEffect(() => {
    if (phase !== 'countdown') return;
    sfx.beep(false);
    const id = window.setInterval(() => {
      setCount((c) => {
        if (c <= 1) {
          window.clearInterval(id);
          sfx.beep(true);
          startAt.current = performance.now();
          setPhase('racing');
          return 0;
        }
        sfx.beep(false);
        return c - 1;
      });
    }, 800);
    return () => window.clearInterval(id);
  }, [phase]);

  // bots
  useEffect(() => {
    if (phase === 'countdown') return;
    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      for (const b of bots.current) {
        if (b.finishedAt !== null || now < b.pauseUntil) continue;
        if (Math.random() < dt * 0.25) {
          b.pauseUntil = now + 250 + Math.random() * 600;
          continue;
        }
        b.chars += ((b.wpm * 5) / 60) * dt * (0.8 + Math.random() * 0.4);
        if (b.chars >= text.length) {
          b.chars = text.length;
          b.finishedAt = now;
        }
      }
      setTick((t) => t + 1);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [phase, text.length]);

  const quit = () => {
    if (phase === 'done') return;
    const e = typing.engine;
    setPhase('done');
    onEnd({
      score: 0,
      wpm: Math.round(e.wpm() * 10) / 10,
      accuracy: Math.round(e.accuracy() * 10) / 10,
      level: 0,
      durationSec: Math.round(e.elapsedMs() / 100) / 10,
      keyStats: e.keyStats,
      headline: 'Race abandoned',
      summary: [
        { label: 'Progress', value: `${Math.round(e.progress() * 100)}%` },
        { label: 'WPM', value: Math.round(e.wpm()) },
        { label: 'Accuracy', value: `${Math.round(e.accuracy())}%` },
        { label: 'Place', value: 'DNF' },
      ],
    });
  };

  const capture = useKeyCapture({ onChar: typing.onChar, onEscape: quit });

  const e = typing.engine;
  const now = performance.now();
  const elapsedMin = phase === 'countdown' ? 0 : (now - startAt.current) / 60000;
  const finishers = [
    ...bots.current.filter((b) => b.finishedAt !== null).map((b) => ({ id: b.id, t: b.finishedAt! })),
    ...(youFinishedAt.current !== null ? [{ id: 'you', t: youFinishedAt.current }] : []),
  ].sort((a, b) => a.t - b.t);
  const placeOf = (id: string) => {
    const i = finishers.findIndex((f) => f.id === id);
    return i >= 0 ? i + 1 : null;
  };
  const racers: Racer[] = [
    {
      id: 'you',
      name: user?.username ?? 'You',
      avatar: user?.avatar ?? '🙂',
      color: '#8b5cf6',
      progress: e.progress(),
      wpm: e.wpm(),
      isYou: true,
      place: placeOf('you') ?? place,
      nitro: streak.current >= NITRO_STREAK && phase === 'racing',
    },
    ...bots.current.map((b) => ({
      id: b.id,
      name: b.name,
      avatar: '🤖',
      color: b.color,
      progress: b.chars / text.length,
      wpm: elapsedMin > 0 ? b.chars / 5 / Math.min(elapsedMin, ((b.finishedAt ?? now) - startAt.current) / 60000) : 0,
      isBot: true,
      place: placeOf(b.id),
    })),
  ];
  void tick;

  return (
    <div className="relative space-y-5" onClick={capture.focus}>
      <textarea {...capture.inputProps} />
      <RaceTrack racers={racers} moving={phase === 'racing'} />
      <div className="relative">
        <div className="card cursor-text p-5" style={{ fontSize: FONT_SIZES[fontSize] }}>
          <StreamText engine={e} version={typing.version} dim={phase === 'countdown' || !capture.focused} />
        </div>
        {phase === 'countdown' && (
          <div className="absolute inset-0 flex items-center justify-center gap-3">
            {[3, 2, 1].map((n) => (
              <span key={n} className="h-10 w-10 rounded-full border-2 border-white/20 transition-colors" style={{ background: count <= n - 1 ? '#22c55e' : count === n ? '#ef4444' : '#374151' }} />
            ))}
            <span className="ml-3 font-mono text-5xl font-extrabold">{count}</span>
          </div>
        )}
        {phase === 'racing' && !capture.focused && <div className="absolute inset-0 flex items-center justify-center rounded-2xl bg-black/40 font-semibold text-white">Click to focus</div>}
      </div>
      <div className="flex items-center justify-between text-sm text-muted">
        <span>— {quote.source}</span>
        <span className="inline-flex items-center gap-1">
          <Flag className="h-4 w-4" /> {Math.round(e.wpm())} wpm · {Math.round(e.accuracy())}% · {streak.current >= NITRO_STREAK ? '🔥 NITRO!' : `nitro in ${Math.max(0, NITRO_STREAK - streak.current)}`}
        </span>
      </div>
    </div>
  );
}
