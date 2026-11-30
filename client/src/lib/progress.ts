import {
  ACHIEVEMENT_MAP,
  levelFromXp,
  localDateKey,
  normalizeStats,
  processEvent,
  type GameScoreInput,
  type LessonResultInput,
  type ProfileStats,
  type ProgressEvent,
  type ProgressOutcome,
  type TestResultInput,
  type UnlockedAchievement,
} from '@shared';
import { api, ApiError } from '@/lib/api';
import { sfx } from '@/lib/sound';
import { useAuth } from '@/store/auth';
import { useGuest } from '@/store/guest';
import { toast, useToasts } from '@/store/toasts';

export type RecordedOutcome = Omit<ProgressOutcome, 'stats'> & { savedTo: 'cloud' | 'local' | 'queued' };

function withClock<T extends object>(data: T): T & { localDate: string; localHour: number; createdAt: string } {
  const now = new Date();
  return { ...data, localDate: localDateKey(now), localHour: now.getHours(), createdAt: now.toISOString() };
}

export function announce(outcome: Pick<ProgressOutcome, 'newAchievements' | 'levelBefore' | 'levelAfter' | 'rankBefore' | 'rankAfter'>) {
  const push = useToasts.getState().push;
  for (const id of outcome.newAchievements) {
    const a = ACHIEVEMENT_MAP.get(id);
    if (a) push({ kind: 'achievement', title: a.name, description: a.description, icon: a.icon });
  }
  if (outcome.levelAfter > outcome.levelBefore) {
    sfx.levelUp();
    push({ kind: 'level', title: `Level ${outcome.levelAfter}!`, description: `You are now a ${levelFromXp(currentXp()).title}.`, icon: '⬆️' });
  } else if (outcome.newAchievements.length) sfx.success();
  if (outcome.rankAfter !== outcome.rankBefore && outcome.rankAfter !== 'Unranked') {
    push({ kind: 'rank', title: `Rank: ${outcome.rankAfter}`, description: outcome.rankBefore === 'Unranked' ? 'Placement complete!' : 'Your skill rating changed.', icon: '🏅' });
  }
}

function currentXp(): number {
  const u = useAuth.getState().user;
  return u ? u.xp : useGuest.getState().stats.xp;
}

async function record(event: ProgressEvent): Promise<RecordedOutcome> {
  const auth = useAuth.getState();
  const guest = useGuest.getState();
  const queue = () => {
    if (event.type === 'test') guest.queueTest(event.data);
    else if (event.type === 'game') guest.queueGame(event.data);
    else guest.queueLesson(event.data);
  };

  if (auth.user && auth.token) {
    try {
      const res =
        event.type === 'test'
          ? await api.submitTest(event.data)
          : event.type === 'game'
            ? await api.submitGame(event.data)
            : await api.submitLesson(event.data);
      useAuth.getState().setUser(res.user);
      announce(res.outcome);
      return { ...res.outcome, savedTo: 'cloud' };
    } catch (err) {
      if (err instanceof ApiError && err.status === 0) {
        queue();
        toast.info('Saved offline', 'We will sync this result when the server is reachable.');
        const preview = processEvent(auth.user.stats, auth.user.achievements.map((a) => a.id), event);
        const { stats: _s, ...rest } = preview;
        return { ...rest, savedTo: 'queued' };
      }
      if (err instanceof ApiError && err.status === 401) {
        // session expired — fall through to guest mode
      } else {
        toast.error('Could not save result', (err as Error).message);
        throw err;
      }
    }
  }

  const outcome = processEvent(guest.stats, guest.achievements.map((a) => a.id), event);
  guest.applyOutcome(outcome);
  if (outcome.counted) queue();
  announce(outcome);
  const { stats: _s, ...rest } = outcome;
  return { ...rest, savedTo: 'local' };
}

export const progress = {
  test: (data: TestResultInput) => record({ type: 'test', data: withClock(data) }),
  game: (data: GameScoreInput) => record({ type: 'game', data: withClock(data) }),
  lesson: (data: LessonResultInput) => record({ type: 'lesson', data: withClock(data) }),
};

/** Uploads guest / offline progress after signing in. */
export async function syncGuestProgress(): Promise<void> {
  const guest = useGuest.getState();
  if (!useAuth.getState().user || !guest.hasData()) return;
  try {
    const res = await api.sync({ results: guest.results, games: guest.games, lessons: guest.lessons });
    useGuest.getState().clear();
    useAuth.getState().setUser(res.user);
    if (res.imported > 0) {
      const ach = res.newAchievements.length ? ` and ${res.newAchievements.length} achievements` : '';
      toast.success('Progress synced', `${res.imported} sessions, ${res.xpGained} XP${ach} moved to your account.`);
    }
  } catch (err) {
    if (err instanceof ApiError && err.status !== 0) {
      toast.error('Could not sync guest progress', err.message);
    }
  }
}

/** Current player's stats & achievements — from the account when signed in, otherwise local guest data. */
export function useProfileData(): { stats: ProfileStats; achievements: UnlockedAchievement[]; xp: number; signedIn: boolean } {
  const user = useAuth((s) => s.user);
  const gStats = useGuest((s) => s.stats);
  const gAch = useGuest((s) => s.achievements);
  if (user) return { stats: normalizeStats(user.stats), achievements: user.achievements, xp: user.xp, signedIn: true };
  return { stats: normalizeStats(gStats), achievements: gAch, xp: gStats.xp, signedIn: false };
}
