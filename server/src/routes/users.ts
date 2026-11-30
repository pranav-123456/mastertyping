import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { and, desc, eq, ne, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../db';
import { gameScores, testResults, users } from '../db/schema';
import { requireAuth, userIdOf } from '../lib/auth';
import { HttpError, parse } from '../lib/http';
import { passwordSchema, usernameSchema } from '../lib/schemas';
import { normalizeStats } from '../shared';
import { listAchievements, toPrivateUser, toPublicUser } from '../services/users';

export const usersRouter = Router();

const updateSchema = z.object({
  username: usernameSchema.optional(),
  avatar: z.string().min(1).max(16).optional(),
  avatarColor: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .optional(),
  bio: z.string().trim().max(160).optional(),
  country: z
    .string()
    .regex(/^[A-Z]{2}$/)
    .nullable()
    .optional(),
});

usersRouter.patch('/me', requireAuth, async (req, res) => {
  const body = parse(updateSchema, req.body);
  const userId = userIdOf(req);
  if (body.username) {
    const [taken] = await db
      .select({ id: users.id })
      .from(users)
      .where(and(eq(sql`lower(${users.username})`, body.username.toLowerCase()), ne(users.id, userId)))
      .limit(1);
    if (taken) throw new HttpError(409, 'That username is taken.');
  }
  const [user] = await db
    .update(users)
    .set({ ...body, updatedAt: new Date() })
    .where(eq(users.id, userId))
    .returning();
  if (!user) throw new HttpError(404, 'Account not found');
  res.json({ user: await toPrivateUser(user) });
});

usersRouter.post('/me/password', requireAuth, async (req, res) => {
  const body = parse(z.object({ currentPassword: z.string().min(1), newPassword: passwordSchema }), req.body);
  const userId = userIdOf(req);
  const [user] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  if (!user || !(await bcrypt.compare(body.currentPassword, user.passwordHash))) {
    throw new HttpError(400, 'Your current password is incorrect.');
  }
  await db
    .update(users)
    .set({ passwordHash: await bcrypt.hash(body.newPassword, 11), updatedAt: new Date() })
    .where(eq(users.id, userId));
  res.json({ ok: true });
});

usersRouter.delete('/me', requireAuth, async (req, res) => {
  const body = parse(z.object({ password: z.string().min(1) }), req.body);
  const userId = userIdOf(req);
  const [user] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  if (!user || !(await bcrypt.compare(body.password, user.passwordHash))) throw new HttpError(400, 'Incorrect password.');
  await db.delete(users).where(eq(users.id, userId));
  res.json({ ok: true });
});

/** Public profile */
usersRouter.get('/:username', async (req, res) => {
  const username = String(req.params.username ?? '').toLowerCase();
  const [user] = await db
    .select()
    .from(users)
    .where(eq(sql`lower(${users.username})`, username))
    .limit(1);
  if (!user) throw new HttpError(404, 'Player not found');
  const [achievements, results, games] = await Promise.all([
    listAchievements(user.id),
    db
      .select({
        id: testResults.id,
        mode: testResults.mode,
        modeValue: testResults.modeValue,
        wpm: testResults.wpm,
        rawWpm: testResults.rawWpm,
        accuracy: testResults.accuracy,
        consistency: testResults.consistency,
        durationSec: testResults.durationSec,
        createdAt: testResults.createdAt,
      })
      .from(testResults)
      .where(eq(testResults.userId, user.id))
      .orderBy(desc(testResults.createdAt))
      .limit(50),
    db
      .select({ game: gameScores.game, score: gameScores.score, wpm: gameScores.wpm, createdAt: gameScores.createdAt })
      .from(gameScores)
      .where(eq(gameScores.userId, user.id))
      .orderBy(desc(gameScores.createdAt))
      .limit(20),
  ]);
  const stats = normalizeStats(user.stats);
  res.json({ user: toPublicUser(user), stats, achievements, results, games });
});

export { toPrivateUser };
