import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { LESSON_SECTIONS, LESSONS } from '@shared';
import { Seo } from '@/components/Seo';
import { Stars } from '@/components/ui/badges';
import { useProfileData } from '@/lib/progress';
import { cn } from '@/lib/format';

export default function LearnPage() {
  const { stats } = useProfileData();
  const done = LESSONS.filter((l) => (stats.lessons[l.id]?.stars ?? 0) > 0).length;
  const stars = LESSONS.reduce((a, l) => a + (stats.lessons[l.id]?.stars ?? 0), 0);
  const next = LESSONS.find((l) => !stats.lessons[l.id]?.stars) ?? LESSONS.find((l) => (stats.lessons[l.id]?.stars ?? 0) < 3) ?? LESSONS[0];

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <Seo title="Touch Typing Lessons" description="Free step-by-step touch typing course: home row, top row, bottom row, capitals, numbers and symbols — with finger guides and an on-screen keyboard." path="/learn" />
      <div className="card mb-10 flex flex-col gap-6 p-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold">Touch Typing Course</h1>
          <p className="mt-1 max-w-xl text-muted">
            Learn to type without looking, one finger at a time. Earn up to 3 stars per lesson by hitting the accuracy and speed targets.
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-4 text-sm">
            <span className="font-semibold">
              {done}/{LESSONS.length} lessons
            </span>
            <span className="text-muted">⭐ {stars}/{LESSONS.length * 3} stars</span>
          </div>
          <div className="mt-2 h-2 w-full max-w-md overflow-hidden rounded-full bg-surface-2">
            <div className="h-full rounded-full bg-linear-to-r from-accent to-accent-2" style={{ width: `${(done / LESSONS.length) * 100}%` }} />
          </div>
        </div>
        <Link to={`/learn/${next.id}`} className="btn btn-primary shrink-0 px-6 py-3">
          {done ? 'Continue' : 'Start lesson 1'}: {next.title} <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      <div className="space-y-10">
        {LESSON_SECTIONS.map((section, si) => {
          const lessons = LESSONS.filter((l) => l.section === section.id);
          const sectionDone = lessons.filter((l) => (stats.lessons[l.id]?.stars ?? 0) > 0).length;
          return (
            <section key={section.id}>
              <div className="mb-4 flex items-baseline gap-3">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg text-sm font-bold text-white" style={{ background: section.color }}>
                  {si + 1}
                </span>
                <h2 className="text-xl font-bold">{section.title}</h2>
                <span className="text-sm text-muted">
                  {sectionDone}/{lessons.length}
                </span>
              </div>
              <p className="-mt-2 mb-4 text-sm text-muted">{section.description}</p>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {lessons.map((l) => {
                  const rec = stats.lessons[l.id];
                  const isNext = l.id === next.id;
                  return (
                    <Link
                      key={l.id}
                      to={`/learn/${l.id}`}
                      className={cn('card group flex items-center gap-4 p-4 transition-all hover:-translate-y-0.5 hover:border-accent/50', isNext && 'border-accent/60 ring-2 ring-accent/20')}
                    >
                      <div
                        className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl font-mono text-base font-bold"
                        style={{ background: `color-mix(in srgb, ${section.color} 18%, transparent)`, color: section.color }}
                      >
                        {l.newKeys ? l.newKeys.slice(0, 3).toUpperCase() : rec ? <CheckCircle2 className="h-5 w-5" /> : 'Aa'}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-semibold">{l.title}</div>
                        <div className="truncate text-xs text-muted">{rec ? `Best ${Math.round(rec.bestWpm)} wpm · ${Math.round(rec.bestAccuracy)}%` : `Target ${l.targetWpm} wpm`}</div>
                      </div>
                      <Stars count={rec?.stars ?? 0} size={14} />
                    </Link>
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
