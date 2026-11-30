import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarDays, RotateCcw } from 'lucide-react';
import { dateKeyToNumber, localDateKey, validateTestResult, type LeaderboardEntry } from '@shared';
import { Seo } from '@/components/Seo';
import { ResultsView } from '@/components/typing/ResultsView';
import { TypingArea } from '@/components/typing/TypingArea';
import { Avatar } from '@/components/ui/badges';
import { useKeyCapture } from '@/hooks/useKeyCapture';
import { useWordTest } from '@/hooks/useWordTest';
import { api } from '@/lib/api';
import { progress, useProfileData, type RecordedOutcome } from '@/lib/progress';
import { dailyChallenge } from '@/lib/textgen';
import type { WordTestResult } from '@/lib/typing/wordEngine';
import { buildTestInput } from './TestPage';

function DailyBoard({ date, refresh }: { date: number; refresh: number }) {
  const [rows, setRows] = useState<LeaderboardEntry[] | null>(null);
  const [me, setMe] = useState<LeaderboardEntry | null>(null);
  useEffect(() => {
    api
      .leaderboardDaily(date)
      .then((r) => {
        setRows(r.entries);
        setMe(r.me);
      })
      .catch(() => setRows([]));
  }, [date, refresh]);
  return (
    <div className="card p-5">
      <h2 className="mb-3 font-bold">Today’s leaderboard</h2>
      {!rows ? (
        <p className="text-sm text-muted">Loading…</p>
      ) : rows.length === 0 ? (
        <p className="text-sm text-muted">No entries yet today. Sign in and set the pace!</p>
      ) : (
        <ol className="space-y-1.5">
          {[...rows.slice(0, 15), ...(me ? [me] : [])].map((r) => (
            <li key={r.userId} className="flex items-center gap-2 text-sm">
              <span className="w-6 text-right font-mono text-muted">{r.position}</span>
              <Avatar emoji={r.avatar} color={r.avatarColor} size={22} />
              <Link to={`/u/${r.username}`} className="flex-1 truncate font-medium hover:text-accent">
                {r.username}
              </Link>
              <span className="font-mono font-semibold">{Math.round(r.value)}</span>
              <span className="w-10 text-right font-mono text-xs text-muted">{Math.round(r.accuracy ?? 0)}%</span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

export default function DailyPage() {
  const today = useMemo(() => localDateKey(), []);
  const dateNum = dateKeyToNumber(today);
  const { stats, signedIn } = useProfileData();
  const [result, setResult] = useState<WordTestResult | null>(null);
  const [outcome, setOutcome] = useState<RecordedOutcome | null>(null);
  const [saving, setSaving] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const makeWords = useCallback(() => dailyChallenge(today).words, [today]);

  const onFinish = useCallback(
    (r: WordTestResult) => {
      setResult(r);
      const input = buildTestInput('daily', dateNum, r, true, false);
      if (!validateTestResult(input).ok) return;
      setSaving(true);
      progress
        .test(input)
        .then((o) => {
          setOutcome(o);
          setRefresh((x) => x + 1);
        })
        .catch(() => {})
        .finally(() => setSaving(false));
    },
    [dateNum],
  );

  const test = useWordTest({ makeWords, onFinish });
  const restart = () => {
    setResult(null);
    setOutcome(null);
    test.restart();
    setTimeout(capture.focus, 0);
  };
  const capture = useKeyCapture({ onChar: test.onChar, onBackspace: test.onBackspace, onTab: restart, onEscape: restart }, { enabled: !result });
  const doneToday = stats.lastDailyDate === today;

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <Seo title="Daily Typing Challenge" description="A new typing challenge every day — the same passage for everyone. Compete on the daily leaderboard and earn bonus XP." path="/daily" />
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-3xl font-bold">
            <CalendarDays className="h-7 w-7 text-accent-2" /> Daily Challenge
          </h1>
          <p className="text-muted">
            {new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })} · same 40 words for everyone · +50 XP for your first run
          </p>
        </div>
        <div className="text-right text-sm">
          <div className="font-semibold">{doneToday ? '✅ Completed today' : '⏳ Not completed yet'}</div>
          <div className="text-muted">{stats.dailyChallenges} challenges completed</div>
        </div>
      </div>
      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="relative">
          <textarea {...capture.inputProps} />
          {result ? (
            <ResultsView result={result} label="daily" outcome={outcome} saving={saving} onNext={restart} />
          ) : (
            <div className="card space-y-6 p-6">
              <TypingArea engine={test.engine} version={test.version} focused={capture.focused} onFocusRequest={capture.focus} />
              <div className="flex justify-center">
                <button className="btn btn-ghost btn-sm" onClick={restart}>
                  <RotateCcw className="h-4 w-4" /> Restart
                </button>
              </div>
            </div>
          )}
          {!signedIn && <p className="mt-4 text-center text-sm text-muted"><Link to="/register" className="font-semibold text-accent">Sign up</Link> to appear on the daily leaderboard.</p>}
        </div>
        <DailyBoard date={dateNum} refresh={refresh} />
      </div>
    </div>
  );
}
