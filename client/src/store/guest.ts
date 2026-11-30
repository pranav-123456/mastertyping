import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import {
  createEmptyStats,
  type GameScoreInput,
  type LessonResultInput,
  type ProfileStats,
  type ProgressOutcome,
  type TestResultInput,
  type UnlockedAchievement,
} from '@shared';

/**
 * Progress for players who haven't signed in (and an offline queue for those who have).
 * Everything here is uploaded through /progress/sync once the player signs in.
 */
interface GuestStore {
  stats: ProfileStats;
  achievements: UnlockedAchievement[];
  results: TestResultInput[];
  games: GameScoreInput[];
  lessons: LessonResultInput[];
  applyOutcome: (outcome: ProgressOutcome) => void;
  queueTest: (r: TestResultInput) => void;
  queueGame: (g: GameScoreInput) => void;
  queueLesson: (l: LessonResultInput) => void;
  hasData: () => boolean;
  clear: () => void;
}

const cap = <T>(arr: T[], n: number) => (arr.length > n ? arr.slice(arr.length - n) : arr);

export const useGuest = create<GuestStore>()(
  persist(
    (set, get) => ({
      stats: createEmptyStats(),
      achievements: [],
      results: [],
      games: [],
      lessons: [],
      applyOutcome: (outcome) => {
        const now = new Date().toISOString();
        set({
          stats: outcome.stats,
          achievements: [...get().achievements, ...outcome.newAchievements.map((id) => ({ id, unlockedAt: now }))],
        });
      },
      queueTest: (r) => set({ results: cap([...get().results, r], 300) }),
      queueGame: (g) => set({ games: cap([...get().games, g], 300) }),
      queueLesson: (l) => set({ lessons: cap([...get().lessons, l], 200) }),
      hasData: () => {
        const s = get();
        return s.results.length + s.games.length + s.lessons.length > 0;
      },
      clear: () => set({ stats: createEmptyStats(), achievements: [], results: [], games: [], lessons: [] }),
    }),
    { name: 'mt-guest', version: 1 },
  ),
);
