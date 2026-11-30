import { useState } from 'react';
import { Lock } from 'lucide-react';
import { ACHIEVEMENTS, CATEGORY_LABELS, levelFromXp, computeRating, TIER_XP, type AchievementCategory, type AchievementTier } from '@shared';
import { Seo } from '@/components/Seo';
import { useProfileData } from '@/lib/progress';
import { cn } from '@/lib/format';

const TIER_STYLE: Record<AchievementTier, string> = {
  bronze: 'from-amber-700 to-amber-500',
  silver: 'from-slate-400 to-slate-200',
  gold: 'from-yellow-500 to-amber-300',
  platinum: 'from-cyan-400 to-violet-400',
};

export default function AchievementsPage() {
  const { stats, achievements, xp } = useProfileData();
  const [filter, setFilter] = useState<'all' | 'unlocked' | 'locked'>('all');
  const unlocked = new Map(achievements.map((a) => [a.id, a.unlockedAt]));
  const level = levelFromXp(xp).level;
  const rating = computeRating(stats.recentWpm);
  const categories = Object.keys(CATEGORY_LABELS) as AchievementCategory[];
  const pct = Math.round((unlocked.size / ACHIEVEMENTS.length) * 100);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <Seo title="Achievements" description="Unlock 45+ typing achievements for speed, accuracy, streaks, lessons and arcade games." path="/achievements" />
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Achievements</h1>
          <p className="text-muted">
            {unlocked.size} of {ACHIEVEMENTS.length} unlocked · {pct}%
          </p>
          <div className="mt-2 h-2 w-72 overflow-hidden rounded-full bg-surface-2">
            <div className="h-full rounded-full bg-linear-to-r from-accent to-accent-2" style={{ width: `${pct}%` }} />
          </div>
        </div>
        <div className="card flex gap-1 p-1">
          {(['all', 'unlocked', 'locked'] as const).map((f) => (
            <button key={f} className="chip capitalize" data-active={filter === f} onClick={() => setFilter(f)}>
              {f}
            </button>
          ))}
        </div>
      </div>
      <div className="space-y-10">
        {categories.map((cat) => {
          const list = ACHIEVEMENTS.filter((a) => a.category === cat).filter((a) => (filter === 'all' ? true : filter === 'unlocked' ? unlocked.has(a.id) : !unlocked.has(a.id)));
          if (!list.length) return null;
          return (
            <section key={cat}>
              <h2 className="mb-3 text-lg font-bold">{CATEGORY_LABELS[cat]}</h2>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {list.map((a) => {
                  const got = unlocked.get(a.id);
                  const hidden = a.secret && !got;
                  const prog = a.progress && !got ? a.progress(stats, level, rating) : null;
                  return (
                    <div key={a.id} className={cn('card flex items-center gap-4 p-4', !got && 'opacity-70')}>
                      <div className={cn('flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl text-2xl', got ? `bg-linear-to-br ${TIER_STYLE[a.tier]} shadow-lg` : 'bg-surface-2 grayscale')}>
                        {hidden ? <Lock className="h-5 w-5 text-muted" /> : a.icon}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="truncate font-semibold">{hidden ? 'Secret achievement' : a.name}</span>
                          <span className="rounded bg-surface-2 px-1.5 py-0.5 text-[0.6rem] font-bold uppercase text-muted">{a.tier}</span>
                        </div>
                        <div className="text-xs text-muted">{hidden ? 'Keep playing to discover this one.' : a.description}</div>
                        {prog && (
                          <div className="mt-2 flex items-center gap-2">
                            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-2">
                              <div className="h-full rounded-full bg-accent" style={{ width: `${(prog[0] / prog[1]) * 100}%` }} />
                            </div>
                            <span className="font-mono text-[0.65rem] text-muted">
                              {prog[0]}/{prog[1]}
                            </span>
                          </div>
                        )}
                        <div className="mt-1 text-[0.65rem] text-muted">{got ? `Unlocked ${new Date(got).toLocaleDateString()}` : `+${TIER_XP[a.tier]} XP`}</div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
