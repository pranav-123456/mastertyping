import { lazy, Suspense, useCallback, useEffect, useState, type ComponentType } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Play, RotateCcw, Sparkles, Trophy } from 'lucide-react';
import { ACHIEVEMENT_MAP, type GameId, type LeaderboardEntry } from '@shared';
import { Seo } from '@/components/Seo';
import { Avatar } from '@/components/ui/badges';
import type { GameProps, GameResult } from '@/games/common';
import { DIFFICULTIES, GAME_MAP, type Difficulty } from '@/games/meta';
import { api } from '@/lib/api';
import { progress, useProfileData, type RecordedOutcome } from '@/lib/progress';
import { cn } from '@/lib/format';
import NotFoundPage from './NotFoundPage';

const COMPONENTS: Partial<Record<GameId, React.LazyExoticComponent<ComponentType<GameProps>>>> = {
  'nitro-race': lazy(() => import('@/games/NitroRace')),
  'word-rain': lazy(() => import('@/games/WordRain')),
  'space-blaster': lazy(() => import('@/games/SpaceBlaster')),
  'balloon-pop': lazy(() => import('@/games/BalloonPop')),
  'bomb-defuse': lazy(() => import('@/games/BombDefuse')),
};

const HOW_TO: Record<string, string[]> = {
  'nitro-race': ['Type the passage exactly — wrong keys must be fixed before your car moves on.', `Type ${25} correct characters in a row to fire up the nitro.`, 'Finish first to win bonus points.'],
  'word-rain': ['Start typing any falling word — the first letter locks on to it.', 'Finish the word to destroy it. Backspace releases the lock.', 'Golden words give ❄ freeze or 💣 bomb power-ups. Don’t let words hit the ground!'],
  'space-blaster': ['Type the first letter of an asteroid’s word to lock your lasers on it.', 'Every correct key fires a shot. Finish the word to blow it up.', 'Survive the waves — every 5th wave brings a boss.'],
  'balloon-pop': ['Type the letter or word on a balloon to pop it.', 'Pop balloons in a row without mistakes to build your combo.', 'You have 60 seconds — pop as many as you can!'],
  'bomb-defuse': ['Type the disarm code exactly before the timer runs out.', 'Each mistake costs 0.75 seconds.', 'Codes get longer and timers shorter as you go.'],
};

function GameLeaderboard({ game }: { game: GameId }) {
  const [rows, setRows] = useState<LeaderboardEntry[] | null>(null);
  useEffect(() => {
    api
      .leaderboardGame(game, 'all')
      .then((r) => setRows(r.entries.slice(0, 8)))
      .catch(() => setRows([]));
  }, [game]);
  if (!rows?.length) return <p className="text-sm text-muted">{rows ? 'No scores yet — be the first!' : 'Loading…'}</p>;
  return (
    <ol className="space-y-1.5">
      {rows.map((r) => (
        <li key={r.userId} className="flex items-center gap-2 text-sm">
          <span className="w-5 text-right font-mono text-muted">{r.position}</span>
          <Avatar emoji={r.avatar} color={r.avatarColor} size={22} />
          <Link to={`/u/${r.username}`} className="flex-1 truncate font-medium hover:text-accent">
            {r.username}
          </Link>
          <span className="font-mono font-semibold">{r.value}</span>
        </li>
      ))}
    </ol>
  );
}

export default function GamePage() {
  const { gameId = '' } = useParams();
  const meta = GAME_MAP.get(gameId as GameId);
  const Game = COMPONENTS[gameId as GameId];
  const { stats } = useProfileData();
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [phase, setPhase] = useState<'menu' | 'playing' | 'over'>('menu');
  const [round, setRound] = useState(0);
  const [result, setResult] = useState<GameResult | null>(null);
  const [outcome, setOutcome] = useState<RecordedOutcome | null>(null);

  const onEnd = useCallback(
    (r: GameResult) => {
      setResult(r);
      setPhase('over');
      setOutcome(null);
      if (!meta) return;
      progress
        .game({ game: meta.id, score: r.score, wpm: r.wpm, accuracy: r.accuracy, level: r.level, durationSec: Math.max(1, r.durationSec), placement: r.placement, keyStats: r.keyStats })
        .then(setOutcome)
        .catch(() => {});
    },
    [meta],
  );

  const play = () => {
    setRound((x) => x + 1);
    setResult(null);
    setPhase('playing');
    window.scrollTo({ top: 0 });
  };

  useEffect(() => {
    if (phase === 'playing') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' && (e.target as HTMLElement)?.tagName !== 'BUTTON') {
        e.preventDefault();
        play();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (!meta || !Game) return <NotFoundPage />;
  const best = stats.gameBest[meta.id] ?? 0;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <Seo title={`${meta.name} — Typing Game`} description={meta.description} path={meta.path} />
      <div className="mb-6 flex items-center justify-between gap-4">
        <Link to="/games" className="btn btn-ghost btn-sm">
          <ArrowLeft className="h-4 w-4" /> Arcade
        </Link>
        <h1 className="flex items-center gap-2 text-xl font-bold">
          <span className="text-2xl">{meta.emoji}</span> {meta.name}
        </h1>
        <div className="text-sm text-muted">{best > 0 && <span className="inline-flex items-center gap-1"><Trophy className="h-4 w-4 text-warn" /> Best {best}</span>}</div>
      </div>

      {phase === 'playing' && (
        <Suspense fallback={<div className="h-[500px] animate-pulse rounded-2xl bg-surface" />}>
          <Game key={round} difficulty={difficulty} onEnd={onEnd} />
          <p className="mt-3 text-center text-xs text-muted">
            <span className="kbd">Esc</span> to end the game
          </p>
        </Suspense>
      )}

      {phase !== 'playing' && (
        <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
          <div className="card animate-pop-in space-y-6 p-8">
            {phase === 'over' && result ? (
              <div className="space-y-5 text-center">
                <div className="text-sm font-semibold uppercase tracking-widest text-muted">Game over</div>
                <h2 className="text-3xl font-extrabold">{result.headline}</h2>
                <div className="font-mono text-6xl font-extrabold text-accent">{result.score}</div>
                {result.score > 0 && result.score >= best && outcome?.isPersonalBest && <div className="font-bold text-warn">🏆 New high score!</div>}
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {result.summary.map((s) => (
                    <div key={s.label} className="rounded-xl bg-surface-2 p-3">
                      <div className="text-xs uppercase text-muted">{s.label}</div>
                      <div className="font-mono text-xl font-bold">{s.value}</div>
                    </div>
                  ))}
                </div>
                {outcome?.counted && (
                  <div className="flex flex-wrap items-center justify-center gap-2 text-sm">
                    <span className="inline-flex items-center gap-1 font-semibold text-accent">
                      <Sparkles className="h-4 w-4" /> +{outcome.xpGained} XP
                    </span>
                    {outcome.newAchievements.map((id) => (
                      <span key={id} className="rounded-full bg-accent/15 px-2.5 py-0.5 text-xs font-semibold text-accent">
                        {ACHIEVEMENT_MAP.get(id)?.icon} {ACHIEVEMENT_MAP.get(id)?.name}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-4">
                <p className="text-lg text-muted">{meta.description}</p>
                <ul className="space-y-2 text-sm">
                  {(HOW_TO[meta.id] ?? []).map((t) => (
                    <li key={t} className="flex gap-2">
                      <span className="text-accent">▸</span> {t}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <div>
              <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted">Difficulty</div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {DIFFICULTIES.map((d) => (
                  <button
                    key={d.id}
                    className={cn('rounded-xl border p-3 text-left transition-colors', difficulty === d.id ? 'border-accent bg-accent/10' : 'border-line hover:border-accent/40')}
                    onClick={() => setDifficulty(d.id)}
                  >
                    <div className="font-semibold">{d.label}</div>
                    <div className="text-xs text-muted">{d.hint}</div>
                  </button>
                ))}
              </div>
            </div>
            <div className="flex justify-center">
              <button className="btn btn-primary px-10 py-3 text-base" onClick={play}>
                {phase === 'over' ? <RotateCcw className="h-4 w-4" /> : <Play className="h-4 w-4" />} {phase === 'over' ? 'Play again' : 'Start game'} <span className="kbd">Enter</span>
              </button>
            </div>
          </div>
          <aside className="card h-fit p-5">
            <h3 className="mb-3 flex items-center gap-2 font-bold">
              <Trophy className="h-4 w-4 text-warn" /> Top players
            </h3>
            <GameLeaderboard game={meta.id} />
          </aside>
        </div>
      )}
    </div>
  );
}
