import { ACHIEVEMENTS, ACHIEVEMENT_MAP, TIER_XP } from './achievements';
import { dayDiff, isDateKey, utcDateKey } from './dates';
import { getLesson } from './lessons';
import { levelFromXp } from './levels';
import { computeRating, rankFromRating } from './ranks';
import type {
  GameScoreInput,
  KeyStats,
  LessonResultInput,
  ProfileStats,
  ProgressEvent,
  ProgressOutcome,
  TestResultInput,
  XpLine,
} from './types';

export const MAX_WPM = 350;
const RECENT_WINDOW = 10;
const ACTIVITY_DAYS = 400;
const RATED_MODES = new Set(['time', 'words', 'quote', 'daily']);

export function createEmptyStats(): ProfileStats {
  return {
    xp: 0,
    testsCompleted: 0,
    totalTimeSec: 0,
    totalChars: 0,
    bestWpm: 0,
    bestByMode: {},
    perfectTests: 0,
    dailyChallenges: 0,
    lastDailyDate: null,
    currentStreak: 0,
    longestStreak: 0,
    lastActiveDate: null,
    recentWpm: [],
    lessons: {},
    gamesPlayed: {},
    gameBest: {},
    racesWon: 0,
    keyStats: {},
    activity: {},
  };
}

/** Fills in any fields missing from older stored stats objects. */
export function normalizeStats(raw: Partial<ProfileStats> | null | undefined): ProfileStats {
  const base = createEmptyStats();
  if (!raw || typeof raw !== 'object') return base;
  return { ...base, ...raw } as ProfileStats;
}

export function bestKey(mode: string, modeValue: number): string {
  if (mode === 'time' || mode === 'words') return `${mode}:${modeValue}`;
  return mode;
}

export interface ResultValidation {
  ok: boolean;
  reason?: string;
}

/** Plausibility checks so obviously forged results never reach the leaderboards. */
export function validateTestResult(r: TestResultInput): ResultValidation {
  const nums = [r.wpm, r.rawWpm, r.accuracy, r.consistency, r.correctChars, r.incorrectChars, r.extraChars, r.missedChars, r.durationSec];
  if (nums.some((n) => typeof n !== 'number' || !Number.isFinite(n) || n < 0)) return { ok: false, reason: 'Invalid numbers' };
  if (r.wpm > MAX_WPM || r.rawWpm > MAX_WPM + 50) return { ok: false, reason: 'Speed is not humanly plausible' };
  if (r.accuracy > 100 || r.consistency > 100) return { ok: false, reason: 'Percentages out of range' };
  if (r.durationSec < 1 || r.durationSec > 3600) return { ok: false, reason: 'Duration out of range' };
  if (r.mode === 'time' && r.modeValue > 0 && Math.abs(r.durationSec - r.modeValue) > 3) {
    return { ok: false, reason: 'Duration does not match the selected time' };
  }
  const expected = r.correctChars / 5 / (r.durationSec / 60);
  if (Math.abs(expected - r.wpm) > Math.max(3, expected * 0.12)) return { ok: false, reason: 'WPM does not match typed characters' };
  return { ok: true };
}

function mergeKeyStats(target: KeyStats, add: KeyStats | undefined) {
  if (!add) return;
  let n = 0;
  for (const [k, v] of Object.entries(add)) {
    if (++n > 120) break;
    if (k.length !== 1 || !v) continue;
    const hits = Math.max(0, Math.min(10_000, Math.floor(v.hits || 0)));
    const misses = Math.max(0, Math.min(10_000, Math.floor(v.misses || 0)));
    const cur = target[k] ?? { hits: 0, misses: 0 };
    target[k] = { hits: cur.hits + hits, misses: cur.misses + misses };
  }
}

function touchStreak(stats: ProfileStats, dateKey: string, xp: XpLine[]) {
  stats.activity[dateKey] = (stats.activity[dateKey] ?? 0) + 1;
  const keys = Object.keys(stats.activity);
  if (keys.length > ACTIVITY_DAYS) {
    keys.sort();
    for (const k of keys.slice(0, keys.length - ACTIVITY_DAYS)) delete stats.activity[k];
  }
  const last = stats.lastActiveDate;
  if (last === dateKey) return;
  if (last && dayDiff(last, dateKey) < 0) return; // older event during sync — don't rewind
  if (last && dayDiff(last, dateKey) === 1) stats.currentStreak += 1;
  else stats.currentStreak = 1;
  stats.longestStreak = Math.max(stats.longestStreak, stats.currentStreak);
  stats.lastActiveDate = dateKey;
  if (stats.currentStreak > 1) xp.push({ label: `${stats.currentStreak}-day streak`, amount: 5 * Math.min(stats.currentStreak, 10) });
  else xp.push({ label: 'First session today', amount: 5 });
}

function applyTest(stats: ProfileStats, r: TestResultInput, dateKey: string, xp: XpLine[]): { counted: boolean; pb: boolean } {
  if (r.accuracy < 50 || r.wpm < 1 || r.durationSec < 5) return { counted: false, pb: false };
  stats.testsCompleted += 1;
  stats.totalTimeSec += Math.round(r.durationSec);
  stats.totalChars += r.correctChars + r.incorrectChars + r.extraChars;
  mergeKeyStats(stats.keyStats, r.keyStats);

  const accFactor = (r.accuracy / 100) ** 2;
  xp.push({ label: 'Words typed', amount: Math.round((r.correctChars / 5) * accFactor) });
  xp.push({ label: 'Test complete', amount: 5 });

  let pb = false;
  if (r.mode !== 'custom') {
    const key = bestKey(r.mode, r.modeValue);
    const prevBest = stats.bestByMode[key] ?? 0;
    if (r.wpm > prevBest) {
      stats.bestByMode[key] = Math.round(r.wpm * 100) / 100;
      if (prevBest > 0) {
        pb = true;
        xp.push({ label: 'Personal best!', amount: 25 });
      }
    }
    stats.bestWpm = Math.max(stats.bestWpm, Math.round(r.wpm * 100) / 100);
  }
  if (r.accuracy >= 100 && r.durationSec >= 15) stats.perfectTests += 1;
  if (RATED_MODES.has(r.mode) && r.durationSec >= 10 && r.accuracy >= 75) {
    stats.recentWpm.push(Math.round(r.wpm * 10) / 10);
    if (stats.recentWpm.length > RECENT_WINDOW) stats.recentWpm.splice(0, stats.recentWpm.length - RECENT_WINDOW);
  }
  if (r.mode === 'daily') {
    if (stats.lastDailyDate !== dateKey) {
      stats.dailyChallenges += 1;
      stats.lastDailyDate = dateKey;
      xp.push({ label: 'Daily challenge', amount: 50 });
    }
  }
  return { counted: true, pb };
}

function applyGame(stats: ProfileStats, g: GameScoreInput, xp: XpLine[]): { counted: boolean; pb: boolean } {
  if (g.durationSec < 3 || g.wpm > MAX_WPM) return { counted: false, pb: false };
  stats.gamesPlayed[g.game] = (stats.gamesPlayed[g.game] ?? 0) + 1;
  const prev = stats.gameBest[g.game] ?? 0;
  const pb = g.score > prev;
  if (pb) stats.gameBest[g.game] = Math.round(g.score);
  if ((g.game === 'nitro-race' || g.game === 'live-race') && g.placement === 1) stats.racesWon += 1;
  stats.totalTimeSec += Math.round(g.durationSec);
  mergeKeyStats(stats.keyStats, g.keyStats);
  const words = (g.wpm * g.durationSec) / 60;
  xp.push({ label: 'Game played', amount: Math.min(150, Math.round(words * (g.accuracy / 100) ** 2) + 5) });
  if (pb && prev > 0) xp.push({ label: 'New high score!', amount: 20 });
  if (g.placement === 1) xp.push({ label: 'Race win', amount: 20 });
  return { counted: true, pb: pb && prev > 0 };
}

function applyLesson(stats: ProfileStats, lr: LessonResultInput, now: Date, xp: XpLine[]): { counted: boolean; pb: boolean } {
  if (!getLesson(lr.lessonId)) return { counted: false, pb: false };
  const stars = Math.max(0, Math.min(3, Math.floor(lr.stars)));
  const prev = stats.lessons[lr.lessonId];
  stats.totalTimeSec += Math.round(lr.durationSec);
  mergeKeyStats(stats.keyStats, lr.keyStats);
  if (stars === 0) {
    xp.push({ label: 'Lesson practice', amount: 5 });
    return { counted: true, pb: false };
  }
  stats.lessons[lr.lessonId] = {
    stars: Math.max(prev?.stars ?? 0, stars),
    bestWpm: Math.max(prev?.bestWpm ?? 0, Math.round(lr.wpm * 10) / 10),
    bestAccuracy: Math.max(prev?.bestAccuracy ?? 0, Math.round(lr.accuracy * 10) / 10),
    completedAt: prev?.completedAt ?? now.toISOString(),
  };
  xp.push({ label: `Lesson (${stars}★)`, amount: 10 + stars * 10 });
  if (!prev) xp.push({ label: 'New lesson completed', amount: 15 });
  if (stars === 3 && (prev?.stars ?? 0) < 3) xp.push({ label: 'First 3-star clear', amount: 20 });
  return { counted: true, pb: !!prev && stars > prev.stars };
}

export interface ProcessOptions {
  now?: Date;
}

function resolveClock(event: ProgressEvent, now: Date): { dateKey: string; hour: number } {
  const d = event.data;
  let dateKey = utcDateKey(now);
  if (isDateKey(d.localDate) && Math.abs(dayDiff(dateKey, d.localDate)) <= 1) dateKey = d.localDate;
  const hour = typeof d.localHour === 'number' && d.localHour >= 0 && d.localHour < 24 ? Math.floor(d.localHour) : now.getUTCHours();
  return { dateKey, hour };
}

/**
 * Applies a single progress event (test / game / lesson) to a stats object.
 * Used by the server for signed-in users and by the client for guests, so both produce identical progression.
 */
export function processEvent(prev: ProfileStats, unlocked: Iterable<string>, event: ProgressEvent, opts: ProcessOptions = {}): ProgressOutcome {
  const now = opts.now ?? new Date();
  const stats = structuredClone(normalizeStats(prev));
  const before = levelFromXp(stats.xp).level;
  const rankBefore = rankFromRating(computeRating(stats.recentWpm), stats.recentWpm.length).label;
  const xp: XpLine[] = [];
  const { dateKey, hour } = resolveClock(event, now);

  let res: { counted: boolean; pb: boolean };
  if (event.type === 'test') res = applyTest(stats, event.data, dateKey, xp);
  else if (event.type === 'game') res = applyGame(stats, event.data, xp);
  else res = applyLesson(stats, event.data, now, xp);

  if (res.counted) touchStreak(stats, dateKey, xp);

  const have = new Set(unlocked);
  const fresh: string[] = [];
  if (res.counted) {
    // Iterate because achievement XP can unlock level-based achievements.
    for (let pass = 0; pass < 4; pass++) {
      const xpNow = stats.xp + xp.reduce((a, b) => a + b.amount, 0);
      const ctx = {
        stats,
        event,
        level: levelFromXp(xpNow).level,
        rating: computeRating(stats.recentWpm),
        rankedTests: stats.recentWpm.length,
        hour,
      };
      let added = false;
      for (const a of ACHIEVEMENTS) {
        if (have.has(a.id)) continue;
        if (a.check(ctx)) {
          have.add(a.id);
          fresh.push(a.id);
          xp.push({ label: `Achievement: ${a.name}`, amount: TIER_XP[a.tier] });
          added = true;
        }
      }
      if (!added) break;
    }
  }

  const xpGained = Math.max(0, xp.reduce((a, b) => a + b.amount, 0));
  stats.xp += xpGained;
  const after = levelFromXp(stats.xp).level;
  const rankAfter = rankFromRating(computeRating(stats.recentWpm), stats.recentWpm.length).label;
  return {
    stats,
    xpGained,
    xpBreakdown: xp.filter((x) => x.amount > 0),
    newAchievements: fresh,
    isPersonalBest: res.pb,
    counted: res.counted,
    levelBefore: before,
    levelAfter: after,
    rankBefore,
    rankAfter,
  };
}

export function achievementName(id: string): string {
  return ACHIEVEMENT_MAP.get(id)?.name ?? id;
}
