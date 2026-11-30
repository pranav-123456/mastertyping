import { Link } from 'react-router-dom';
import { ArrowRight, Trophy } from 'lucide-react';
import { Seo } from '@/components/Seo';
import { GAMES } from '@/games/meta';
import { useProfileData } from '@/lib/progress';

export default function GamesPage() {
  const { stats } = useProfileData();
  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <Seo title="Typing Games" description="Fun free typing games: car racing, falling words, space shooter, balloon pop and bomb defuse. Improve your typing speed while you play." path="/games" />
      <h1 className="text-3xl font-bold">Typing Arcade</h1>
      <p className="mb-8 mt-1 text-muted">Pick a game, choose a difficulty and type your way to a high score. Every game earns XP and counts toward achievements.</p>
      <div className="grid gap-5 md:grid-cols-2">
        {GAMES.map((g) => (
          <Link key={g.id} to={g.path} className="card group relative overflow-hidden p-6 transition-all hover:-translate-y-1 hover:border-accent/40">
            <div
              className="absolute -right-10 -top-10 h-40 w-40 rounded-full opacity-25 blur-3xl transition-opacity group-hover:opacity-50"
              style={{ background: `linear-gradient(135deg, ${g.gradient[0]}, ${g.gradient[1]})` }}
            />
            <div className="flex items-start gap-4">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl text-4xl" style={{ background: `linear-gradient(135deg, ${g.gradient[0]}33, ${g.gradient[1]}33)` }}>
                {g.emoji}
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="text-xl font-bold">{g.name}</h2>
                <p className="text-sm font-medium text-fg/80">{g.tagline}</p>
                <p className="mt-2 text-sm text-muted">{g.description}</p>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  {g.skills.map((s) => (
                    <span key={s} className="rounded-full bg-surface-2 px-2 py-0.5 text-xs text-muted">
                      {s}
                    </span>
                  ))}
                  {(stats.gameBest[g.id] ?? 0) > 0 && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-warn/15 px-2 py-0.5 text-xs font-semibold text-warn">
                      <Trophy className="h-3 w-3" /> Best {stats.gameBest[g.id]}
                    </span>
                  )}
                </div>
              </div>
              <ArrowRight className="mt-1 h-5 w-5 shrink-0 text-muted transition-transform group-hover:translate-x-1 group-hover:text-accent" />
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
