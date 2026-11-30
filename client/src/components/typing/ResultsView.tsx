import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, Copy, RotateCcw, Sparkles, Trophy } from 'lucide-react';
import { ACHIEVEMENT_MAP } from '@shared';
import { LineChart } from '@/components/charts/LineChart';
import type { RecordedOutcome } from '@/lib/progress';
import type { WordTestResult } from '@/lib/typing/wordEngine';
import { useAuth } from '@/store/auth';
import { toast } from '@/store/toasts';

interface Props {
  result: WordTestResult;
  label: string;
  outcome: RecordedOutcome | null;
  saving: boolean;
  invalidReason?: string | null;
  onNext: () => void;
  onRepeat?: () => void;
}

function Stat({ label, value, sub, big }: { label: string; value: string | number; sub?: string; big?: boolean }) {
  return (
    <div>
      <div className="text-xs font-semibold uppercase tracking-wider text-muted">{label}</div>
      <div className={big ? 'font-mono text-6xl font-bold leading-none text-accent sm:text-7xl' : 'font-mono text-2xl font-semibold text-fg'}>{value}</div>
      {sub && <div className="mt-1 text-xs text-muted">{sub}</div>}
    </div>
  );
}

export function ResultsView({ result, label, outcome, saving, invalidReason, onNext, onRepeat }: Props) {
  const user = useAuth((s) => s.user);
  const nextBtn = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    nextBtn.current?.focus({ preventScroll: true });
  }, []);

  const copy = async () => {
    const text = `MasterTyping ${label}: ${Math.round(result.wpm)} WPM · ${Math.round(result.accuracy)}% accuracy · ${Math.round(result.consistency)}% consistency`;
    try {
      await navigator.clipboard.writeText(text);
      toast.success('Copied result to clipboard');
    } catch {
      toast.error('Could not copy');
    }
  };

  return (
    <div className="animate-pop-in space-y-6">
      <div className="grid gap-6 lg:grid-cols-[220px_1fr]">
        <div className="flex flex-row gap-8 lg:flex-col lg:gap-6">
          <Stat label="wpm" value={Math.round(result.wpm)} big />
          <Stat label="accuracy" value={`${Math.round(result.accuracy)}%`} />
          {outcome?.isPersonalBest && (
            <div className="inline-flex items-center gap-2 self-start rounded-full bg-warn/15 px-3 py-1 text-sm font-bold text-warn">
              <Trophy className="h-4 w-4" /> Personal best!
            </div>
          )}
        </div>
        <div className="card p-4">
          <LineChart
            height={200}
            xLabels={result.samples.map((s) => `${s.second}s`)}
            series={[
              { id: 'wpm', label: 'WPM', color: 'var(--accent)', values: result.samples.map((s) => s.wpm) },
              { id: 'raw', label: 'Raw', color: 'var(--muted)', values: result.samples.map((s) => s.raw), dashed: true },
            ]}
            markers={{ values: result.samples.map((s) => s.errors), color: 'var(--error)', label: 'Errors' }}
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
        <Stat label="test" value={label} />
        <Stat label="raw" value={Math.round(result.rawWpm)} />
        <Stat label="consistency" value={`${Math.round(result.consistency)}%`} />
        <Stat
          label="characters"
          value={`${result.correctLetters}/${result.incorrectChars}/${result.extraChars}/${result.missedChars}`}
          sub="correct / incorrect / extra / missed"
        />
        <Stat label="time" value={`${Math.round(result.durationSec)}s`} />
        <Stat label="words" value={result.wordsTyped} />
      </div>

      {invalidReason && <div className="rounded-xl border border-bad/40 bg-bad/10 px-4 py-3 text-sm text-bad">{invalidReason}</div>}

      <div className="card flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          {saving && <div className="text-sm text-muted">Saving your result…</div>}
          {outcome && outcome.counted && (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <span className="inline-flex items-center gap-1.5 font-semibold text-accent">
                <Sparkles className="h-4 w-4" /> +{outcome.xpGained} XP
              </span>
              <span className="text-xs text-muted">{outcome.xpBreakdown.map((x) => `${x.label} +${x.amount}`).join(' · ')}</span>
              {outcome.newAchievements.map((id) => {
                const a = ACHIEVEMENT_MAP.get(id);
                return a ? (
                  <span key={id} className="inline-flex items-center gap-1 rounded-full bg-accent/15 px-2.5 py-0.5 text-xs font-semibold text-accent">
                    {a.icon} {a.name}
                  </span>
                ) : null;
              })}
            </div>
          )}
          {outcome && !outcome.counted && <div className="text-sm text-muted">This test was too short or inaccurate to count toward your stats.</div>}
          {!user && outcome?.counted && (
            <div className="mt-2 text-xs text-muted">
              Progress is saved on this device.{' '}
              <Link to="/register" className="font-semibold text-accent hover:underline">
                Create a free account
              </Link>{' '}
              to keep it forever and appear on the leaderboards.
            </div>
          )}
        </div>
        <div className="flex shrink-0 gap-2">
          <button className="btn btn-ghost btn-sm" onClick={copy} title="Copy result">
            <Copy className="h-4 w-4" />
          </button>
          {onRepeat && (
            <button className="btn btn-ghost btn-sm" onClick={onRepeat} title="Repeat the same text">
              <RotateCcw className="h-4 w-4" /> Repeat
            </button>
          )}
          <button ref={nextBtn} className="btn btn-primary btn-sm" onClick={onNext}>
            Next test <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>
      <p className="text-center text-xs text-muted">
        <span className="kbd">Tab</span> or <span className="kbd">Enter</span> for the next test
      </p>
    </div>
  );
}
