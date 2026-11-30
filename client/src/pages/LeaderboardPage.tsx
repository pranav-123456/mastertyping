import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Crown, Medal, RefreshCw } from 'lucide-react';
import { RANK_TIERS, rankFromRating, type LeaderboardEntry } from '@shared';
import { Seo } from '@/components/Seo';
import { Avatar, RankEmblem } from '@/components/ui/badges';
import { GAMES } from '@/games/meta';
import { api, type LeaderboardResponse } from '@/lib/api';
import { timeAgo, cn } from '@/lib/format';
import { useAuth } from '@/store/auth';

type Board = 'speed' | 'rating' | 'xp' | 'games';
const PERIODS = [
  { id: 'day', label: 'Today' },
  { id: 'week', label: 'This week' },
  { id: 'month', label: 'This month' },
  { id: 'all', label: 'All time' },
];

function Row({ e, unit, highlight }: { e: LeaderboardEntry; unit: string; highlight: boolean }) {
  const rank = rankFromRating(e.rating, e.rankedTests);
  return (
    <tr className={cn('border-b border-line/60 last:border-0', highlight && 'bg-accent/10')}>
      <td className="w-14 py-3 pl-4 font-mono font-bold">
        {e.position === 1 ? <Crown className="h-5 w-5 text-yellow-400" /> : e.position <= 3 ? <Medal className={cn('h-5 w-5', e.position === 2 ? 'text-slate-300' : 'text-amber-600')} /> : e.position}
      </td>
      <td className="py-3">
        <Link to={`/u/${e.username}`} className="flex items-center gap-3 hover:text-accent">
          <Avatar emoji={e.avatar} color={e.avatarColor} size={32} />
          <div className="min-w-0">
            <div className="truncate font-semibold">{e.username}</div>
            <div className="text-xs text-muted">Level {e.level}</div>
          </div>
        </Link>
      </td>
      <td className="hidden py-3 sm:table-cell">
        <div className="flex items-center gap-2">
          <RankEmblem rank={rank} size={24} />
          <span className="text-xs" style={{ color: rank.tier?.color }}>
            {rank.label}
          </span>
        </div>
      </td>
      <td className="py-3 text-right font-mono text-lg font-bold">
        {e.value}
        <span className="ml-1 text-xs font-normal text-muted">{unit}</span>
      </td>
      <td className="hidden py-3 text-right font-mono text-sm text-muted md:table-cell">{e.accuracy != null ? `${e.accuracy}%` : ''}</td>
      <td className="hidden py-3 pr-4 text-right text-xs text-muted md:table-cell">{e.createdAt ? timeAgo(e.createdAt) : ''}</td>
    </tr>
  );
}

export default function LeaderboardPage() {
  const user = useAuth((s) => s.user);
  const [board, setBoard] = useState<Board>('speed');
  const [time, setTime] = useState(60);
  const [period, setPeriod] = useState('all');
  const [game, setGame] = useState<string>(GAMES[0].id);
  const [data, setData] = useState<LeaderboardResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    setData(null);
    setError(null);
    const req =
      board === 'speed'
        ? api.leaderboardSpeed('time', time, period)
        : board === 'xp'
          ? api.leaderboardXp()
          : board === 'rating'
            ? api.leaderboardRating()
            : api.leaderboardGame(game, period);
    req.then(setData).catch((e: Error) => setError(e.message));
  }, [board, time, period, game, reload]);

  const unit = board === 'speed' ? 'wpm' : board === 'xp' ? 'xp' : board === 'rating' ? 'rating' : 'pts';

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <Seo title="Typing Leaderboards" description="Global typing speed leaderboards — the fastest typists today, this week and of all time, plus skill-rating, XP and game high scores." path="/leaderboard" />
      <h1 className="text-3xl font-bold">Leaderboards</h1>
      <p className="mb-6 text-muted">Only signed-in players appear here. Results need at least 75% accuracy to count.</p>

      <div className="grid gap-6 lg:grid-cols-[1fr_260px]">
        <div className="space-y-4">
          <div className="card flex flex-wrap items-center gap-1 p-1.5">
            {(
              [
                ['speed', 'Speed'],
                ['rating', 'Skill rating'],
                ['xp', 'Level & XP'],
                ['games', 'Games'],
              ] as [Board, string][]
            ).map(([id, label]) => (
              <button key={id} className="chip" data-active={board === id} onClick={() => setBoard(id)}>
                {label}
              </button>
            ))}
            <button className="chip ml-auto" onClick={() => setReload((x) => x + 1)} aria-label="Refresh">
              <RefreshCw className="h-3.5 w-3.5" />
            </button>
          </div>
          {(board === 'speed' || board === 'games') && (
            <div className="flex flex-wrap gap-2">
              {board === 'speed' &&
                [15, 30, 60, 120].map((t) => (
                  <button key={t} className="chip border border-line" data-active={time === t} onClick={() => setTime(t)}>
                    {t}s
                  </button>
                ))}
              {board === 'games' && (
                <select className="input w-auto py-1.5 text-sm" value={game} onChange={(e) => setGame(e.target.value)} aria-label="Game">
                  {GAMES.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.emoji} {g.name}
                    </option>
                  ))}
                </select>
              )}
              <span className="mx-1" />
              {PERIODS.map((p) => (
                <button key={p.id} className="chip border border-line" data-active={period === p.id} onClick={() => setPeriod(p.id)}>
                  {p.label}
                </button>
              ))}
            </div>
          )}

          <div className="card overflow-hidden">
            {error ? (
              <div className="p-8 text-center text-sm text-muted">{error}</div>
            ) : !data ? (
              <div className="space-y-2 p-4">
                {Array.from({ length: 6 }, (_, i) => (
                  <div key={i} className="h-12 animate-pulse rounded-xl bg-surface-2" />
                ))}
              </div>
            ) : data.entries.length === 0 ? (
              <div className="p-10 text-center text-muted">
                No entries yet. {user ? 'Take a test to claim the top spot!' : <><Link to="/register" className="font-semibold text-accent">Sign up</Link> and claim the top spot!</>}
              </div>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-line text-left text-xs uppercase tracking-wider text-muted">
                    <th className="py-3 pl-4">#</th>
                    <th className="py-3">Player</th>
                    <th className="hidden py-3 sm:table-cell">Rank</th>
                    <th className="py-3 text-right">{unit}</th>
                    <th className="hidden py-3 text-right md:table-cell">{board === 'speed' || board === 'games' ? 'acc' : ''}</th>
                    <th className="hidden py-3 pr-4 text-right md:table-cell">when</th>
                  </tr>
                </thead>
                <tbody>
                  {data.entries.map((e) => (
                    <Row key={e.userId} e={e} unit={unit} highlight={e.userId === user?.id} />
                  ))}
                  {data.me && (
                    <>
                      <tr>
                        <td colSpan={6} className="py-1 text-center text-xs text-muted">
                          ⋯
                        </td>
                      </tr>
                      <Row e={data.me} unit={unit} highlight />
                    </>
                  )}
                </tbody>
              </table>
            )}
          </div>
        </div>
        <aside className="card h-fit p-5">
          <h2 className="mb-1 font-bold">Rank tiers</h2>
          <p className="mb-4 text-xs text-muted">Skill rating = average WPM of your last 10 tests (75%+ accuracy). Each tier has divisions III → I.</p>
          <ul className="space-y-2">
            {[...RANK_TIERS].reverse().map((t) => (
              <li key={t.id} className="flex items-center gap-3">
                <RankEmblem rank={rankFromRating(t.min + 0.1, 3)} size={28} />
                <span className="flex-1 text-sm font-semibold" style={{ color: t.color }}>
                  {t.name}
                </span>
                <span className="font-mono text-xs text-muted">{t.min}+</span>
              </li>
            ))}
          </ul>
        </aside>
      </div>
    </div>
  );
}
