import { eq } from 'drizzle-orm';
import { db } from '../db';
import { gameScores, testResults, userAchievements, users } from '../db/schema';
import { HttpError } from '../lib/http';
import {
  computeRating,
  levelFromXp,
  normalizeStats,
  processEvent,
  type ProgressEvent,
  type ProgressOutcome,
} from '../shared';

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

function eventDate(event: ProgressEvent, fallback: Date): Date {
  const raw = event.data.createdAt;
  if (!raw) return fallback;
  const t = Date.parse(raw);
  // Only accept historical timestamps (used when syncing guest progress), never future ones.
  if (Number.isNaN(t) || t > fallback.getTime() + 60_000 || t < fallback.getTime() - 400 * 86_400_000) return fallback;
  return new Date(t);
}

async function applyInTx(tx: Tx, userId: string, events: ProgressEvent[]): Promise<ProgressOutcome[]> {
  const [user] = await tx.select().from(users).where(eq(users.id, userId)).for('update');
  if (!user) throw new HttpError(404, 'Account not found');
  const unlockedRows = await tx
    .select({ id: userAchievements.achievementId })
    .from(userAchievements)
    .where(eq(userAchievements.userId, userId));
  const unlocked = new Set(unlockedRows.map((r) => r.id));

  let stats = normalizeStats(user.stats);
  const outcomes: ProgressOutcome[] = [];
  const now = new Date();

  for (const event of events) {
    const at = eventDate(event, now);
    const outcome = processEvent(stats, unlocked, event, { now: at });
    outcomes.push(outcome);
    stats = outcome.stats;
    if (!outcome.counted) continue;

    if (event.type === 'test') {
      const r = event.data;
      await tx.insert(testResults).values({
        userId,
        mode: r.mode,
        modeValue: Math.round(r.modeValue),
        wpm: r.wpm,
        rawWpm: r.rawWpm,
        accuracy: r.accuracy,
        consistency: r.consistency,
        correctChars: r.correctChars,
        incorrectChars: r.incorrectChars,
        extraChars: r.extraChars,
        missedChars: r.missedChars,
        durationSec: r.durationSec,
        punctuation: r.punctuation,
        numbers: r.numbers,
        createdAt: at,
      });
    } else if (event.type === 'game') {
      const g = event.data;
      await tx.insert(gameScores).values({
        userId,
        game: g.game,
        score: Math.round(g.score),
        wpm: g.wpm,
        accuracy: g.accuracy,
        level: Math.round(g.level),
        durationSec: g.durationSec,
        placement: g.placement ?? null,
        createdAt: at,
      });
    }

    if (outcome.newAchievements.length) {
      await tx
        .insert(userAchievements)
        .values(outcome.newAchievements.map((id) => ({ userId, achievementId: id, unlockedAt: at })))
        .onConflictDoNothing();
      outcome.newAchievements.forEach((id) => unlocked.add(id));
    }
  }

  await tx
    .update(users)
    .set({
      stats,
      xp: stats.xp,
      level: levelFromXp(stats.xp).level,
      bestWpm: stats.bestWpm,
      rating: computeRating(stats.recentWpm),
      testsCompleted: stats.testsCompleted,
      updatedAt: new Date(),
    })
    .where(eq(users.id, userId));

  return outcomes;
}

export async function applyEvents(userId: string, events: ProgressEvent[]): Promise<ProgressOutcome[]> {
  return db.transaction((tx) => applyInTx(tx, userId, events));
}

export async function applyEvent(userId: string, event: ProgressEvent): Promise<ProgressOutcome> {
  const [outcome] = await applyEvents(userId, [event]);
  return outcome;
}
