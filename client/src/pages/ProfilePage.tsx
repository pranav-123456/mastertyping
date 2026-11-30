import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Award, Calendar, Edit3, Flame, Gauge, Keyboard, Target, Timer, Trophy } from 'lucide-react';
import { ACHIEVEMENT_MAP, addDays, localDateKey, normalizeStats, type ProfileStats, type PublicUser, type UnlockedAchievement } from '@shared';
import { LineChart } from '@/components/charts/LineChart';
import { Seo } from '@/components/Seo';
import { VirtualKeyboard } from '@/components/typing/VirtualKeyboard';
import { Avatar, RankBadge, XpBar } from '@/components/ui/badges';
import { GAMES } from '@/games/meta';
import { api, ApiError, type HistoryResult } from '@/lib/api';
import { formatDuration, formatNumber, modeLabel, timeAgo } from '@/lib/format';
import { WORDS } from '@/data/words';
import { useAuth } from '@/store/auth';
import { useGuest } from '@/store/guest';
import { useSettings } from '@/store/settings';
import { toast } from '@/store/toasts';

const AVATARS = ['🦊', '🐼', '🐯', '🦁', '🐸', '🐙', '🦄', '🐲', '🦉', '🐧', '🐺', '🐨', '🐵', '🐳', '🦖', '🐝', '🚀', '⚡', '🎮', '👾'];
const COLORS = ['#7c5cff', '#22c55e', '#f59e0b', '#06b6d4', '#ec4899', '#ef4444', '#eab308', '#3b82f6', '#14b8a6', '#a855f7'];

interface ProfileData {
  user: Pick<PublicUser, 'username' | 'avatar' | 'avatarColor' | 'bio' | 'createdAt' | 'xp'> | null;
  stats: ProfileStats;
  achievements: UnlockedAchievement[];
  results: HistoryResult[];
}

function Tile({ icon: Icon, label, value, sub }: { icon: typeof Gauge; label: string; value: string | number; sub?: string }) {
  return (
    <div className="card p-4">
      <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted">
        <Icon className="h-4 w-4" /> {label}
      </div>
      <div className="font-mono text-2xl font-bold">{value}</div>
      {sub && <div className="text-xs text-muted">{sub}</div>}
    </div>
  );
}

function ActivityCalendar({ activity }: { activity: Record<string, number> }) {
  const weeks = 26;
  const today = localDateKey();
  const dow = new Date().getDay();
  const start = addDays(today, -(weeks * 7 - 1) - (6 - dow));
  const cells: { key: string; n: number }[] = [];
  for (let i = 0; i < weeks * 7 + (6 - dow) + 1 && cells.length < weeks * 7 + 7; i++) {
    const key = addDays(start, i);
    if (key > today) break;
    cells.push({ key, n: activity[key] ?? 0 });
  }
  const level = (n: number) => (n === 0 ? 0 : n < 3 ? 1 : n < 6 ? 2 : n < 10 ? 3 : 4);
  const days = Object.values(activity).filter((n) => n > 0).length;
  return (
    <div>
      <div className="overflow-x-auto pb-1">
        <div className="grid w-max grid-flow-col grid-rows-7 gap-[3px]">
          {cells.map((c) => (
            <div
              key={c.key}
              className="h-3 w-3 rounded-[3px]"
              title={`${c.key}: ${c.n} session${c.n === 1 ? '' : 's'}`}
              style={{ background: level(c.n) ? `color-mix(in srgb, var(--accent) ${[0, 30, 55, 80, 100][level(c.n)]}%, var(--surface-2))` : 'var(--surface-2)' }}
            />
          ))}
        </div>
      </div>
      <div className="mt-2 flex items-center justify-between text-xs text-muted">
        <span>{days} active days</span>
        <span className="flex items-center gap-1">
          less
          {[0, 1, 2, 3, 4].map((l) => (
            <span key={l} className="h-2.5 w-2.5 rounded-[2px]" style={{ background: l ? `color-mix(in srgb, var(--accent) ${[0, 30, 55, 80, 100][l]}%, var(--surface-2))` : 'var(--surface-2)' }} />
          ))}
          more
        </span>
      </div>
    </div>
  );
}

function EditProfile({ onClose }: { onClose: () => void }) {
  const user = useAuth((s) => s.user)!;
  const setUser = useAuth((s) => s.setUser);
  const [form, setForm] = useState({ username: user.username, avatar: user.avatar, avatarColor: user.avatarColor, bio: user.bio });
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    try {
      const { user: u } = await api.updateMe(form);
      setUser(u);
      toast.success('Profile updated');
      onClose();
    } catch (e) {
      toast.error('Could not save', (e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="card animate-pop-in space-y-4 p-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="space-y-1 text-sm">
          <span className="font-semibold">Username</span>
          <input className="input" value={form.username} maxLength={20} onChange={(e) => setForm({ ...form, username: e.target.value })} />
        </label>
        <label className="space-y-1 text-sm">
          <span className="font-semibold">Bio</span>
          <input className="input" value={form.bio} maxLength={160} placeholder="Say something about yourself" onChange={(e) => setForm({ ...form, bio: e.target.value })} />
        </label>
      </div>
      <div>
        <div className="mb-2 text-sm font-semibold">Avatar</div>
        <div className="flex flex-wrap gap-2">
          {AVATARS.map((a) => (
            <button key={a} onClick={() => setForm({ ...form, avatar: a })} className={`rounded-full p-0.5 ${form.avatar === a ? 'ring-2 ring-accent' : ''}`} aria-label={`Avatar ${a}`}>
              <Avatar emoji={a} color={form.avatarColor} size={36} />
            </button>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {COLORS.map((c) => (
            <button key={c} onClick={() => setForm({ ...form, avatarColor: c })} className={`h-7 w-7 rounded-full ${form.avatarColor === c ? 'ring-2 ring-fg ring-offset-2 ring-offset-bg' : ''}`} style={{ background: c }} aria-label={`Color ${c}`} />
          ))}
        </div>
      </div>
      <div className="flex justify-end gap-2">
        <button className="btn btn-ghost btn-sm" onClick={onClose}>
          Cancel
        </button>
        <button className="btn btn-primary btn-sm" onClick={save} disabled={busy}>
          Save
        </button>
      </div>
    </div>
  );
}

export default function ProfilePage() {
  const { username } = useParams();
  const authUser = useAuth((s) => s.user);
  const guest = useGuest();
  const navigate = useNavigate();
  const setSettings = useSettings((s) => s.set);
  const isOwn = !username || username.toLowerCase() === authUser?.username.toLowerCase();
  const [remote, setRemote] = useState<ProfileData | null>(null);
  const [history, setHistory] = useState<HistoryResult[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    setError(null);
    if (!isOwn && username) {
      setRemote(null);
      api
        .profile(username)
        .then((p) => setRemote({ user: p.user, stats: normalizeStats(p.stats), achievements: p.achievements, results: p.results }))
        .catch((e: ApiError) => setError(e.status === 404 ? 'Player not found.' : e.message));
    } else if (authUser) {
      api
        .history(60)
        .then((h) => setHistory(h.results))
        .catch(() => setHistory([]));
    }
  }, [username, isOwn, authUser?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const data: ProfileData | null = useMemo(() => {
    if (!isOwn) return remote;
    if (authUser) return { user: authUser, stats: normalizeStats(authUser.stats), achievements: authUser.achievements, results: history ?? [] };
    return {
      user: null,
      stats: normalizeStats(guest.stats),
      achievements: guest.achievements,
      results: [...guest.results]
        .reverse()
        .map((r, i) => ({ id: String(i), mode: r.mode, modeValue: r.modeValue, wpm: r.wpm, rawWpm: r.rawWpm, accuracy: r.accuracy, consistency: r.consistency, durationSec: r.durationSec, createdAt: r.createdAt ?? new Date().toISOString() })),
    };
  }, [isOwn, remote, authUser, history, guest.stats, guest.achievements, guest.results]);

  if (error) return <div className="mx-auto max-w-3xl px-4 py-20 text-center text-muted">{error}</div>;
  if (!data) return <div className="mx-auto max-w-3xl px-4 py-20 text-center text-muted">Loading profile…</div>;

  const { stats, achievements } = data;
  const keyTotals = Object.values(stats.keyStats).reduce((a, k) => ({ hits: a.hits + k.hits, misses: a.misses + k.misses }), { hits: 0, misses: 0 });
  const keyAcc = keyTotals.hits + keyTotals.misses ? Math.round((keyTotals.hits / (keyTotals.hits + keyTotals.misses)) * 1000) / 10 : 0;
  const weakKeys = Object.entries(stats.keyStats)
    .filter(([k, v]) => /[a-z]/.test(k) && v.hits + v.misses >= 10)
    .map(([k, v]) => ({ k, acc: v.hits / (v.hits + v.misses) }))
    .sort((a, b) => a.acc - b.acc)
    .slice(0, 5);
  const chartResults = [...data.results].reverse().slice(-50);
  const name = data.user?.username ?? 'Guest';
  const xp = data.user?.xp ?? stats.xp;
  const bests = Object.entries(stats.bestByMode).sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true }));
  const recentAch = [...achievements].sort((a, b) => b.unlockedAt.localeCompare(a.unlockedAt)).slice(0, 6);

  const practiceWeak = () => {
    const letters = weakKeys.map((w) => w.k);
    const words = WORDS.filter((w) => letters.some((l) => w.includes(l)));
    const picked = Array.from({ length: 40 }, () => words[Math.floor(Math.random() * words.length)]);
    setSettings({ mode: 'custom', customText: picked.join(' ') });
    navigate('/test');
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-10">
      <Seo title={`${name}'s typing profile`} description={`${name} — best ${Math.round(stats.bestWpm)} WPM, ${stats.testsCompleted} tests completed on MasterTyping.`} path={username ? `/u/${username}` : '/profile'} />

      {!data.user && isOwn && (
        <div className="card flex flex-col items-start justify-between gap-3 border-accent/40 p-4 sm:flex-row sm:items-center">
          <p className="text-sm">
            You are playing as a <b>guest</b>. Your progress is stored in this browser only.
          </p>
          <Link to="/register" className="btn btn-primary btn-sm">
            Create account & keep progress
          </Link>
        </div>
      )}

      <div className="card flex flex-col gap-6 p-6 md:flex-row md:items-center">
        <Avatar emoji={data.user?.avatar ?? '🙂'} color={data.user?.avatarColor ?? '#64748b'} size={88} />
        <div className="min-w-0 flex-1 space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-3xl font-extrabold">{name}</h1>
            {isOwn && authUser && !editing && (
              <button className="btn btn-ghost btn-sm" onClick={() => setEditing(true)}>
                <Edit3 className="h-3.5 w-3.5" /> Edit
              </button>
            )}
          </div>
          {data.user?.bio && <p className="text-muted">{data.user.bio}</p>}
          <XpBar xp={xp} className="max-w-md" />
          {data.user && <div className="text-xs text-muted">Joined {new Date(data.user.createdAt).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</div>}
        </div>
        <div className="rounded-2xl bg-surface-2 p-4">
          <RankBadge recentWpm={stats.recentWpm} />
        </div>
      </div>
      {editing && <EditProfile onClose={() => setEditing(false)} />}

      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-6">
        <Tile icon={Gauge} label="Best WPM" value={Math.round(stats.bestWpm)} />
        <Tile icon={Target} label="Key accuracy" value={keyAcc ? `${keyAcc}%` : '—'} />
        <Tile icon={Keyboard} label="Tests" value={formatNumber(stats.testsCompleted)} />
        <Tile icon={Timer} label="Time typing" value={formatDuration(stats.totalTimeSec)} />
        <Tile icon={Flame} label="Streak" value={`${stats.currentStreak}d`} sub={`best ${stats.longestStreak} days`} />
        <Tile icon={Award} label="Achievements" value={achievements.length} sub={`${formatNumber(Math.round(stats.totalChars / 5))} words typed`} />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="card p-5">
          <h2 className="mb-3 font-bold">WPM over your last {chartResults.length} tests</h2>
          {chartResults.length >= 2 ? (
            <LineChart
              height={230}
              xLabels={chartResults.map((r) => `${modeLabel(r.mode, r.modeValue)} · ${timeAgo(r.createdAt)}`)}
              formatX={(i) => `#${i + 1}`}
              series={[{ id: 'wpm', label: 'WPM', color: 'var(--accent)', values: chartResults.map((r) => r.wpm) }]}
            />
          ) : (
            <p className="py-10 text-center text-sm text-muted">
              Complete a couple of <Link to="/test" className="text-accent">typing tests</Link> to see your progress chart.
            </p>
          )}
        </div>
        <div className="card p-5">
          <h2 className="mb-3 font-bold">Personal bests</h2>
          {bests.length ? (
            <table className="w-full text-sm">
              <tbody>
                {bests.map(([k, v]) => {
                  const [mode, value] = k.split(':');
                  return (
                    <tr key={k} className="border-b border-line/50 last:border-0">
                      <td className="py-2 text-muted">{modeLabel(mode, Number(value))}</td>
                      <td className="py-2 text-right font-mono font-bold">{Math.round(v)} wpm</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ) : (
            <p className="text-sm text-muted">No personal bests yet.</p>
          )}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="card overflow-hidden p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-bold">Key accuracy heatmap</h2>
            {isOwn && weakKeys.length > 0 && (
              <button className="btn btn-ghost btn-sm" onClick={practiceWeak}>
                Practice weak keys: <span className="font-mono uppercase">{weakKeys.map((w) => w.k).join(' ')}</span>
              </button>
            )}
          </div>
          <div className="overflow-x-auto">
            <VirtualKeyboard heatmap={stats.keyStats} fingers={false} compact />
          </div>
          <p className="mt-2 text-xs text-muted">Green keys are accurate, red keys need work. Hover a key to see its accuracy.</p>
        </div>
        <div className="card p-5">
          <h2 className="mb-3 flex items-center gap-2 font-bold">
            <Calendar className="h-4 w-4" /> Activity
          </h2>
          <ActivityCalendar activity={stats.activity} />
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-bold">Recent achievements</h2>
            <Link to="/achievements" className="text-sm text-accent hover:underline">
              View all
            </Link>
          </div>
          {recentAch.length ? (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {recentAch.map((a) => {
                const def = ACHIEVEMENT_MAP.get(a.id);
                return def ? (
                  <div key={a.id} className="rounded-xl bg-surface-2 p-3 text-center" title={def.description}>
                    <div className="text-2xl">{def.icon}</div>
                    <div className="truncate text-xs font-semibold">{def.name}</div>
                  </div>
                ) : null;
              })}
            </div>
          ) : (
            <p className="text-sm text-muted">No achievements yet — your first one is one test away!</p>
          )}
        </div>
        <div className="card p-5">
          <h2 className="mb-3 flex items-center gap-2 font-bold">
            <Trophy className="h-4 w-4 text-warn" /> Arcade high scores
          </h2>
          <ul className="space-y-2">
            {GAMES.map((g) => (
              <li key={g.id} className="flex items-center gap-3 text-sm">
                <span className="text-xl">{g.emoji}</span>
                <span className="flex-1">{g.name}</span>
                <span className="text-xs text-muted">{stats.gamesPlayed[g.id] ?? 0} played</span>
                <span className="w-16 text-right font-mono font-bold">{stats.gameBest[g.id] ?? '—'}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {data.results.length > 0 && (
        <div className="card overflow-hidden">
          <h2 className="p-5 pb-2 font-bold">Recent tests</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-line text-left text-xs uppercase tracking-wider text-muted">
                  <th className="px-5 py-2">Test</th>
                  <th className="py-2 text-right">WPM</th>
                  <th className="py-2 text-right">Raw</th>
                  <th className="py-2 text-right">Acc</th>
                  <th className="hidden py-2 text-right sm:table-cell">Consistency</th>
                  <th className="px-5 py-2 text-right">When</th>
                </tr>
              </thead>
              <tbody>
                {data.results.slice(0, 15).map((r) => (
                  <tr key={r.id} className="border-b border-line/50 last:border-0">
                    <td className="px-5 py-2 text-muted">{modeLabel(r.mode, r.modeValue)}</td>
                    <td className="py-2 text-right font-mono font-bold">{Math.round(r.wpm)}</td>
                    <td className="py-2 text-right font-mono text-muted">{Math.round(r.rawWpm)}</td>
                    <td className="py-2 text-right font-mono">{Math.round(r.accuracy)}%</td>
                    <td className="hidden py-2 text-right font-mono text-muted sm:table-cell">{Math.round(r.consistency)}%</td>
                    <td className="px-5 py-2 text-right text-xs text-muted">{timeAgo(r.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
