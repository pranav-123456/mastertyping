import type { GameId, ProfileStats, ProgressEvent } from './types';
import { LESSONS } from './lessons';
import { GAME_IDS } from './types';

export type AchievementTier = 'bronze' | 'silver' | 'gold' | 'platinum';
export type AchievementCategory = 'milestones' | 'speed' | 'accuracy' | 'dedication' | 'learning' | 'arcade' | 'rank' | 'secret';

export interface AchievementContext {
  stats: ProfileStats;
  event: ProgressEvent | null;
  level: number;
  rating: number;
  rankedTests: number;
  hour: number;
}

export interface AchievementDef {
  id: string;
  name: string;
  description: string;
  icon: string;
  tier: AchievementTier;
  category: AchievementCategory;
  secret?: boolean;
  /** optional progress reporter for the UI: [current, target] */
  progress?: (s: ProfileStats, level: number, rating: number) => [number, number];
  check: (ctx: AchievementContext) => boolean;
}

export const TIER_XP: Record<AchievementTier, number> = { bronze: 25, silver: 60, gold: 150, platinum: 400 };

const HOME_LESSONS = LESSONS.filter((x) => x.section === 'home').map((x) => x.id);

function completedLessons(s: ProfileStats): number {
  return Object.values(s.lessons).filter((x) => x.stars > 0).length;
}
function threeStarLessons(s: ProfileStats): number {
  return Object.values(s.lessons).filter((x) => x.stars >= 3).length;
}
function testEvent(ctx: AchievementContext) {
  return ctx.event?.type === 'test' ? ctx.event.data : null;
}
function gameEvent(ctx: AchievementContext, game?: GameId) {
  if (ctx.event?.type !== 'game') return null;
  if (game && ctx.event.data.game !== game) return null;
  return ctx.event.data;
}

const count = (
  id: string,
  name: string,
  description: string,
  icon: string,
  tier: AchievementTier,
  category: AchievementCategory,
  value: (s: ProfileStats, level: number, rating: number) => number,
  target: number,
): AchievementDef => ({
  id,
  name,
  description,
  icon,
  tier,
  category,
  progress: (s, level, rating) => [Math.min(target, Math.floor(value(s, level, rating))), target],
  check: (ctx) => value(ctx.stats, ctx.level, ctx.rating) >= target,
});

export const ACHIEVEMENTS: AchievementDef[] = [
  // Milestones
  count('first-test', 'First Keystrokes', 'Complete your first typing test.', '⌨️', 'bronze', 'milestones', (s) => s.testsCompleted, 1),
  count('tests-10', 'Warming Up', 'Complete 10 typing tests.', '🔥', 'bronze', 'milestones', (s) => s.testsCompleted, 10),
  count('tests-50', 'Dedicated', 'Complete 50 typing tests.', '💪', 'silver', 'milestones', (s) => s.testsCompleted, 50),
  count('tests-250', 'Keyboard Warrior', 'Complete 250 typing tests.', '⚔️', 'gold', 'milestones', (s) => s.testsCompleted, 250),
  count('tests-1000', 'Unstoppable', 'Complete 1,000 typing tests.', '🚀', 'platinum', 'milestones', (s) => s.testsCompleted, 1000),

  // Speed
  count('wpm-30', 'Off the Line', 'Reach 30 WPM in a test.', '🚲', 'bronze', 'speed', (s) => s.bestWpm, 30),
  count('wpm-50', 'Cruising', 'Reach 50 WPM in a test.', '🚗', 'silver', 'speed', (s) => s.bestWpm, 50),
  count('wpm-70', 'Fast Fingers', 'Reach 70 WPM in a test.', '🏎️', 'silver', 'speed', (s) => s.bestWpm, 70),
  count('wpm-90', 'Speed Demon', 'Reach 90 WPM in a test.', '😈', 'gold', 'speed', (s) => s.bestWpm, 90),
  count('wpm-120', 'Supersonic', 'Reach 120 WPM in a test.', '✈️', 'gold', 'speed', (s) => s.bestWpm, 120),
  count('wpm-150', 'Light Speed', 'Reach 150 WPM in a test.', '⚡', 'platinum', 'speed', (s) => s.bestWpm, 150),

  // Accuracy
  count('perfect-1', 'Flawless', 'Finish a 15s+ test with 100% accuracy.', '💎', 'silver', 'accuracy', (s) => s.perfectTests, 1),
  count('perfect-10', 'Precision Machine', 'Finish 10 tests with 100% accuracy.', '🎯', 'gold', 'accuracy', (s) => s.perfectTests, 10),
  {
    id: 'sharpshooter',
    name: 'Sharpshooter',
    description: 'Hit 98%+ accuracy at 60+ WPM.',
    icon: '🏹',
    tier: 'gold',
    category: 'accuracy',
    check: (ctx) => {
      const t = testEvent(ctx);
      return !!t && t.accuracy >= 98 && t.wpm >= 60 && t.durationSec >= 15;
    },
  },
  {
    id: 'marathon',
    name: 'Marathoner',
    description: 'Complete a 120-second test.',
    icon: '🏃',
    tier: 'silver',
    category: 'dedication',
    check: (ctx) => {
      const t = testEvent(ctx);
      return !!t && t.mode === 'time' && t.modeValue >= 120;
    },
  },

  // Dedication
  count('time-1h', 'One Hour Club', 'Spend a total of 1 hour typing.', '⏱️', 'silver', 'dedication', (s) => s.totalTimeSec / 60, 60),
  count('time-10h', 'Ten Hour Titan', 'Spend a total of 10 hours typing.', '🏛️', 'platinum', 'dedication', (s) => s.totalTimeSec / 60, 600),
  count('streak-3', 'On a Roll', 'Practice 3 days in a row.', '📅', 'bronze', 'dedication', (s) => s.longestStreak, 3),
  count('streak-7', 'Week Warrior', 'Practice 7 days in a row.', '🗓️', 'silver', 'dedication', (s) => s.longestStreak, 7),
  count('streak-30', 'Habit Formed', 'Practice 30 days in a row.', '🌱', 'gold', 'dedication', (s) => s.longestStreak, 30),
  count('streak-100', 'Centurion', 'Practice 100 days in a row.', '🏆', 'platinum', 'dedication', (s) => s.longestStreak, 100),
  count('daily-1', 'Daily Driver', 'Complete a Daily Challenge.', '☀️', 'bronze', 'dedication', (s) => s.dailyChallenges, 1),
  count('daily-10', 'Challenge Accepted', 'Complete 10 Daily Challenges.', '🌟', 'silver', 'dedication', (s) => s.dailyChallenges, 10),

  // Learning
  count('lesson-1', 'Back to School', 'Complete your first lesson.', '📘', 'bronze', 'learning', completedLessons, 1),
  {
    id: 'home-row',
    name: 'Home Sweet Home',
    description: 'Complete every Home Row lesson.',
    icon: '🏠',
    tier: 'silver',
    category: 'learning',
    progress: (s) => [HOME_LESSONS.filter((id) => (s.lessons[id]?.stars ?? 0) > 0).length, HOME_LESSONS.length],
    check: (ctx) => HOME_LESSONS.every((id) => (ctx.stats.lessons[id]?.stars ?? 0) > 0),
  },
  count('lessons-half', 'Halfway There', `Complete ${Math.ceil(LESSONS.length / 2)} lessons.`, '🧭', 'silver', 'learning', completedLessons, Math.ceil(LESSONS.length / 2)),
  count('lessons-all', 'Graduate', 'Complete every lesson in the course.', '🎓', 'gold', 'learning', completedLessons, LESSONS.length),
  count('stars-15', 'Star Student', 'Earn 3 stars on 15 lessons.', '⭐', 'gold', 'learning', threeStarLessons, 15),
  count('stars-all', 'Teacher’s Pet', 'Earn 3 stars on every lesson.', '🍎', 'platinum', 'learning', threeStarLessons, LESSONS.length),

  // Arcade
  count('game-first', 'Player One', 'Play your first arcade game.', '🕹️', 'bronze', 'arcade', (s) => Object.values(s.gamesPlayed).reduce((a, b) => a + b, 0), 1),
  count('game-all', 'Arcade Explorer', 'Play every game mode at least once.', '🎮', 'silver', 'arcade', (s) => GAME_IDS.filter((g) => (s.gamesPlayed[g] ?? 0) > 0).length, GAME_IDS.length),
  count('games-100', 'Arcade Addict', 'Play 100 arcade games.', '👾', 'gold', 'arcade', (s) => Object.values(s.gamesPlayed).reduce((a, b) => a + b, 0), 100),
  count('race-win', 'Podium Finish', 'Win a race in first place.', '🥇', 'silver', 'arcade', (s) => s.racesWon, 1),
  count('race-win-25', 'Champion', 'Win 25 races.', '🏁', 'gold', 'arcade', (s) => s.racesWon, 25),
  count('live-race', 'Multiplayer Debut', 'Finish a live multiplayer race.', '🌐', 'bronze', 'arcade', (s) => s.gamesPlayed['live-race'] ?? 0, 1),
  {
    id: 'rain-10',
    name: 'Storm Chaser',
    description: 'Reach level 10 in Word Rain.',
    icon: '🌧️',
    tier: 'gold',
    category: 'arcade',
    check: (ctx) => (gameEvent(ctx, 'word-rain')?.level ?? 0) >= 10,
  },
  {
    id: 'blaster-10',
    name: 'Galaxy Guardian',
    description: 'Survive 10 waves in Space Blaster.',
    icon: '🛸',
    tier: 'gold',
    category: 'arcade',
    check: (ctx) => (gameEvent(ctx, 'space-blaster')?.level ?? 0) >= 10,
  },
  {
    id: 'bomb-25',
    name: 'Bomb Squad',
    description: 'Defuse 25 bombs in a single game.',
    icon: '💣',
    tier: 'gold',
    category: 'arcade',
    check: (ctx) => (gameEvent(ctx, 'bomb-defuse')?.level ?? 0) >= 25,
  },
  {
    id: 'balloon-80',
    name: 'Pop Star',
    description: 'Pop 80 balloons in one round.',
    icon: '🎈',
    tier: 'silver',
    category: 'arcade',
    check: (ctx) => (gameEvent(ctx, 'balloon-pop')?.level ?? 0) >= 80,
  },

  // Rank & level
  count('level-10', 'Rising Star', 'Reach level 10.', '🌠', 'silver', 'rank', (_s, level) => level, 10),
  count('level-25', 'Elite Typist', 'Reach level 25.', '🛡️', 'gold', 'rank', (_s, level) => level, 25),
  count('level-50', 'Living Legend', 'Reach level 50.', '👑', 'platinum', 'rank', (_s, level) => level, 50),
  {
    id: 'rank-gold',
    name: 'Gold Standard',
    description: 'Reach Gold rank (40+ rating).',
    icon: '🥉',
    tier: 'silver',
    category: 'rank',
    check: (ctx) => ctx.rankedTests >= 3 && ctx.rating >= 40,
  },
  {
    id: 'rank-diamond',
    name: 'Diamond Hands',
    description: 'Reach Diamond rank (70+ rating).',
    icon: '💠',
    tier: 'gold',
    category: 'rank',
    check: (ctx) => ctx.rankedTests >= 3 && ctx.rating >= 70,
  },
  {
    id: 'rank-legend',
    name: 'Legendary',
    description: 'Reach Legend rank (135+ rating).',
    icon: '🐉',
    tier: 'platinum',
    category: 'rank',
    check: (ctx) => ctx.rankedTests >= 3 && ctx.rating >= 135,
  },

  // Secret
  {
    id: 'night-owl',
    name: 'Night Owl',
    description: 'Complete a test between midnight and 4 AM.',
    icon: '🦉',
    tier: 'bronze',
    category: 'secret',
    secret: true,
    check: (ctx) => !!testEvent(ctx) && ctx.hour >= 0 && ctx.hour < 4,
  },
  {
    id: 'early-bird',
    name: 'Early Bird',
    description: 'Complete a test between 5 and 7 AM.',
    icon: '🐦',
    tier: 'bronze',
    category: 'secret',
    secret: true,
    check: (ctx) => !!testEvent(ctx) && ctx.hour >= 5 && ctx.hour < 7,
  },
  {
    id: 'comeback',
    name: 'Never Give Up',
    description: 'Finish a test after making 25+ mistakes.',
    icon: '🧗',
    tier: 'bronze',
    category: 'secret',
    secret: true,
    check: (ctx) => (testEvent(ctx)?.incorrectChars ?? 0) >= 25,
  },
];

export const ACHIEVEMENT_MAP = new Map(ACHIEVEMENTS.map((a) => [a.id, a]));

export const CATEGORY_LABELS: Record<AchievementCategory, string> = {
  milestones: 'Milestones',
  speed: 'Speed',
  accuracy: 'Accuracy',
  dedication: 'Dedication',
  learning: 'Learning',
  arcade: 'Arcade',
  rank: 'Rank & Level',
  secret: 'Secret',
};
