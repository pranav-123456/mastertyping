import { Router } from 'express';
import { desc, eq } from 'drizzle-orm';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { db } from '../db';
import { gameScores, testResults, users } from '../db/schema';
import { requireAuth, userIdOf } from '../lib/auth';
import { HttpError, parse } from '../lib/http';
import { gameScoreSchema, lessonResultSchema, testResultSchema } from '../lib/schemas';
import { LESSON_IDS, validateTestResult, type ProgressEvent } from '../shared';
import { applyEvent, applyEvents } from '../services/progress';
import { toPrivateUser } from '../services/users';

export const progressRouter = Router();
progressRouter.use(requireAuth);

const submitLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 40,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'You are submitting results too quickly.' },
});

async function respond(userId: string, outcome: Awaited<ReturnType<typeof applyEvent>>) {
  const [user] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  return { outcome: { ...outcome, stats: undefined }, user: await toPrivateUser(user) };
}

progressRouter.post('/results', submitLimiter, async (req, res) => {
  const data = parse(testResultSchema, req.body);
  const check = validateTestResult(data);
  if (!check.ok) throw new HttpError(422, `Result rejected: ${check.reason}`, 'invalid_result');
  const userId = userIdOf(req);
  const outcome = await applyEvent(userId, { type: 'test', data });
  res.status(201).json(await respond(userId, outcome));
});

progressRouter.post('/games', submitLimiter, async (req, res) => {
  const data = parse(gameScoreSchema, req.body);
  const userId = userIdOf(req);
  const outcome = await applyEvent(userId, { type: 'game', data });
  res.status(201).json(await respond(userId, outcome));
});

progressRouter.post('/lessons', submitLimiter, async (req, res) => {
  const data = parse(lessonResultSchema, req.body);
  if (!LESSON_IDS.has(data.lessonId)) throw new HttpError(404, 'Unknown lesson');
  const userId = userIdOf(req);
  const outcome = await applyEvent(userId, { type: 'lesson', data });
  res.status(201).json(await respond(userId, outcome));
});

const syncSchema = z.object({
  results: z.array(testResultSchema).max(300).default([]),
  games: z.array(gameScoreSchema).max(300).default([]),
  lessons: z.array(lessonResultSchema).max(200).default([]),
});

/** Imports progress a guest made before creating an account. */
progressRouter.post('/sync', rateLimit({ windowMs: 60 * 60 * 1000, limit: 10, standardHeaders: 'draft-8', legacyHeaders: false }), async (req, res) => {
  const body = parse(syncSchema, req.body);
  const events: ProgressEvent[] = [
    ...body.results.filter((r) => validateTestResult(r).ok).map((data) => ({ type: 'test' as const, data })),
    ...body.games.map((data) => ({ type: 'game' as const, data })),
    ...body.lessons.filter((l) => LESSON_IDS.has(l.lessonId)).map((data) => ({ type: 'lesson' as const, data })),
  ];
  events.sort((a, b) => Date.parse(a.data.createdAt ?? '') - Date.parse(b.data.createdAt ?? '') || 0);
  const userId = userIdOf(req);
  const outcomes = events.length ? await applyEvents(userId, events) : [];
  const [user] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  res.json({
    imported: outcomes.filter((o) => o.counted).length,
    xpGained: outcomes.reduce((a, o) => a + o.xpGained, 0),
    newAchievements: outcomes.flatMap((o) => o.newAchievements),
    user: await toPrivateUser(user),
  });
});

progressRouter.get('/history', async (req, res) => {
  const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 50));
  const userId = userIdOf(req);
  const [results, games] = await Promise.all([
    db.select().from(testResults).where(eq(testResults.userId, userId)).orderBy(desc(testResults.createdAt)).limit(limit),
    db.select().from(gameScores).where(eq(gameScores.userId, userId)).orderBy(desc(gameScores.createdAt)).limit(limit),
  ]);
  res.json({ results, games });
});
