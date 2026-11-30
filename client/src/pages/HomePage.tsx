import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BarChart3, BookOpen, CalendarDays, Flag, Gamepad2, Keyboard, Sparkles, Trophy } from 'lucide-react';
import { RANK_TIERS, rankFromRating } from '@shared';
import { Seo } from '@/components/Seo';
import { RankEmblem } from '@/components/ui/badges';
import { GAMES } from '@/games/meta';
import { api } from '@/lib/api';
import { formatNumber } from '@/lib/format';
import { useAuth } from '@/store/auth';

const DEMO = 'the quick brown fox jumps over the lazy dog and keeps on running';

function TypingDemo() {
  const [pos, setPos] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setPos((p) => (p >= DEMO.length + 12 ? 0 : p + 1)), 95);
    return () => window.clearInterval(id);
  }, []);
  const typed = Math.min(pos, DEMO.length);
  const wpm = Math.round(62 + Math.sin(pos / 6) * 9);
  return (
    <div className="card relative overflow-hidden p-6 shadow-2xl" style={{ boxShadow: '0 30px 80px -30px var(--glow)' }}>
      <div className="mb-4 flex items-center justify-between">
        <div className="flex gap-1.5">
          <span className="h-3 w-3 rounded-full bg-bad/70" />
          <span className="h-3 w-3 rounded-full bg-warn/70" />
          <span className="h-3 w-3 rounded-full bg-good/70" />
        </div>
        <div className="font-mono text-sm text-accent">{typed > 3 ? `${wpm} wpm` : '—'}</div>
      </div>
      <p className="font-mono text-xl leading-relaxed sm:text-2xl" aria-label="Typing demo">
        <span className="text-fg">{DEMO.slice(0, typed)}</span>
        <span className="relative">
          <span className="absolute -left-px top-1 h-[1.1em] w-0.5 animate-pulse rounded bg-[var(--caret)]" />
        </span>
        <span className="text-muted">{DEMO.slice(typed)}</span>
      </p>
      <div className="mt-6 grid grid-cols-3 gap-3 pr-10 text-center">
        {[
          ['accuracy', '98%'],
          ['streak', '🔥 12'],
          ['rank', 'Platinum II'],
        ].map(([k, v]) => (
          <div key={k} className="rounded-xl bg-surface-2 py-2">
            <div className="text-[0.65rem] uppercase tracking-wider text-muted">{k}</div>
            <div className="text-sm font-bold">{v}</div>
          </div>
        ))}
      </div>
      <div className="animate-float absolute -bottom-3 -right-3 opacity-90">
        <RankEmblem rank={rankFromRating(62, 10)} size={72} />
      </div>
    </div>
  );
}

const FEATURES = [
  { icon: Keyboard, title: 'Typing speed test', text: 'Timed, word-count, quote and custom-text tests with live WPM, accuracy, consistency and a per-second chart.', to: '/test' },
  { icon: BookOpen, title: 'Touch typing course', text: '32 guided lessons from the home row to symbols, with an on-screen keyboard that shows the right finger for every key.', to: '/learn' },
  { icon: Gamepad2, title: 'Arcade typing games', text: 'Nitro Race, Word Rain, Space Blaster, Balloon Pop and Bomb Defuse — practice that feels like play.', to: '/games' },
  { icon: Flag, title: 'Live multiplayer races', text: 'Quick-match against players worldwide or create a private room and race your friends in real time.', to: '/race' },
  { icon: Trophy, title: 'Ranks & achievements', text: 'Earn XP, level up, unlock 45+ achievements and climb from Bronze to Legend on global leaderboards.', to: '/leaderboard' },
  { icon: BarChart3, title: 'Deep progress analytics', text: 'Track your history, streaks and a per-key accuracy heatmap that shows exactly which keys slow you down.', to: '/profile' },
];

export default function HomePage() {
  const user = useAuth((s) => s.user);
  const [summary, setSummary] = useState<{ players: number; tests: number; charsTyped: number } | null>(null);
  useEffect(() => {
    api.summary().then(setSummary).catch(() => {});
  }, []);

  return (
    <div>
      <Seo
        title="Free Typing Test, Lessons & Typing Games"
        description="Learn to type faster with MasterTyping: free typing speed test, touch typing lessons, fun typing games, live multiplayer races, ranks and achievements."
        path="/"
      />
      <section className="mx-auto grid max-w-7xl items-center gap-12 px-4 pb-16 pt-12 sm:pt-20 lg:grid-cols-2">
        <div className="animate-pop-in space-y-6">
          <span className="inline-flex items-center gap-2 rounded-full border border-accent/30 bg-accent/10 px-3 py-1 text-xs font-semibold text-accent">
            <Sparkles className="h-3.5 w-3.5" /> Lessons · Games · Live races · Ranks
          </span>
          <h1 className="text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-6xl">
            Type faster.
            <br />
            Play harder.
            <br />
            <span className="gradient-text">Climb the ranks.</span>
          </h1>
          <p className="max-w-xl text-lg text-muted">
            MasterTyping turns typing practice into a game. Learn touch typing step by step, race cars with your words, defend the galaxy, and watch your WPM soar —
            all free, right in your browser.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link to="/test" className="btn btn-primary px-6 py-3 text-base">
              Start typing test <ArrowRight className="h-4 w-4" />
            </Link>
            <Link to="/learn" className="btn btn-ghost px-6 py-3 text-base">
              <BookOpen className="h-4 w-4" /> Learn to type
            </Link>
          </div>
          {summary && summary.tests > 0 && (
            <div className="flex gap-8 pt-2 text-sm">
              <div>
                <div className="text-2xl font-bold">{formatNumber(summary.players)}</div>
                <div className="text-muted">players</div>
              </div>
              <div>
                <div className="text-2xl font-bold">{formatNumber(summary.tests)}</div>
                <div className="text-muted">tests taken</div>
              </div>
              <div>
                <div className="text-2xl font-bold">{formatNumber(Math.round(summary.charsTyped / 5))}</div>
                <div className="text-muted">words typed</div>
              </div>
            </div>
          )}
        </div>
        <TypingDemo />
      </section>

      <section className="mx-auto max-w-7xl px-4 py-12">
        <h2 className="mb-2 text-center text-3xl font-bold">Everything you need to master the keyboard</h2>
        <p className="mx-auto mb-10 max-w-2xl text-center text-muted">From your very first keystroke to 150 WPM — structured learning, fun practice and real competition.</p>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(({ icon: Icon, title, text, to }) => (
            <Link key={title} to={to} className="card group p-6 transition-transform hover:-translate-y-1">
              <div className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-xl bg-accent/15 text-accent">
                <Icon className="h-5 w-5" />
              </div>
              <h3 className="mb-1 font-bold">{title}</h3>
              <p className="text-sm text-muted">{text}</p>
            </Link>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-12">
        <div className="mb-8 flex items-end justify-between gap-4">
          <div>
            <h2 className="text-3xl font-bold">Typing games</h2>
            <p className="text-muted">Practice disguised as fun. Every game saves your score and earns XP.</p>
          </div>
          <Link to="/games" className="btn btn-ghost btn-sm hidden sm:inline-flex">
            All games <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {GAMES.map((g) => (
            <Link key={g.id} to={g.path} className="card group relative overflow-hidden p-6 transition-transform hover:-translate-y-1">
              <div className="absolute -right-6 -top-6 h-28 w-28 rounded-full opacity-30 blur-2xl transition-opacity group-hover:opacity-60" style={{ background: `linear-gradient(135deg, ${g.gradient[0]}, ${g.gradient[1]})` }} />
              <div className="mb-3 text-4xl">{g.emoji}</div>
              <h3 className="text-lg font-bold">{g.name}</h3>
              <p className="text-sm text-muted">{g.tagline}</p>
            </Link>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-12">
        <div className="card overflow-hidden p-8">
          <h2 className="mb-2 text-3xl font-bold">Climb from Bronze to Legend</h2>
          <p className="mb-8 max-w-2xl text-muted">Your skill rating is the average WPM of your last 10 tests. Complete 3 placement tests and you get a rank — then push for the next division.</p>
          <div className="grid grid-cols-4 gap-4 sm:grid-cols-8">
            {RANK_TIERS.map((t) => (
              <div key={t.id} className="flex flex-col items-center gap-2 text-center">
                <RankEmblem rank={rankFromRating(t.min + 0.1, 10)} size={56} />
                <div className="text-xs font-bold" style={{ color: t.color }}>
                  {t.name}
                </div>
                <div className="text-[0.65rem] text-muted">{t.min}+ wpm</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-12">
        <div className="grid gap-4 md:grid-cols-2">
          <div className="card p-8">
            <CalendarDays className="mb-3 h-8 w-8 text-accent-2" />
            <h3 className="mb-1 text-xl font-bold">Daily challenge</h3>
            <p className="mb-4 text-sm text-muted">One passage, the same for everyone, every day. Bonus XP and a daily leaderboard.</p>
            <Link to="/daily" className="btn btn-ghost btn-sm">
              Take today’s challenge <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          <div className="card p-8">
            <Trophy className="mb-3 h-8 w-8 text-warn" />
            <h3 className="mb-1 text-xl font-bold">{user ? `Welcome back, ${user.username}!` : 'Save your progress'}</h3>
            <p className="mb-4 text-sm text-muted">
              {user ? 'Your stats, streaks and achievements sync across all your devices.' : 'Play as a guest, then create a free account — everything you earned comes with you.'}
            </p>
            <Link to={user ? '/profile' : '/register'} className="btn btn-primary btn-sm">
              {user ? 'View my profile' : 'Create free account'} <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
