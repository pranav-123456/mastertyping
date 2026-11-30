import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { eq, or, sql } from 'drizzle-orm';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { db } from '../db';
import { users } from '../db/schema';
import { requireAuth, signToken, userIdOf } from '../lib/auth';
import { HttpError, parse } from '../lib/http';
import { passwordSchema, usernameSchema } from '../lib/schemas';
import { createEmptyStats } from '../shared';
import { toPrivateUser } from '../services/users';

export const authRouter = Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many attempts. Please wait a few minutes and try again.' },
});

const AVATARS = ['🦊', '🐼', '🐯', '🦁', '🐸', '🐙', '🦄', '🐲', '🦉', '🐧', '🐺', '🐨'];
const COLORS = ['#7c5cff', '#22c55e', '#f59e0b', '#06b6d4', '#ec4899', '#ef4444', '#eab308', '#3b82f6'];

const registerSchema = z.object({
  email: z.email('Please enter a valid email address').max(255),
  username: usernameSchema,
  password: passwordSchema,
});

authRouter.post('/register', authLimiter, async (req, res) => {
  const body = parse(registerSchema, req.body);
  const email = body.email.trim().toLowerCase();
  const existing = await db
    .select({ email: users.email, username: users.username })
    .from(users)
    .where(or(eq(sql`lower(${users.email})`, email), eq(sql`lower(${users.username})`, body.username.toLowerCase())))
    .limit(2);
  if (existing.some((u) => u.email.toLowerCase() === email)) throw new HttpError(409, 'An account with this email already exists.');
  if (existing.length) throw new HttpError(409, 'That username is taken. Try another one.');

  const passwordHash = await bcrypt.hash(body.password, 11);
  const [user] = await db
    .insert(users)
    .values({
      email,
      username: body.username,
      passwordHash,
      avatar: AVATARS[Math.floor(Math.random() * AVATARS.length)],
      avatarColor: COLORS[Math.floor(Math.random() * COLORS.length)],
      stats: createEmptyStats(),
    })
    .returning();
  res.status(201).json({ token: signToken(user.id), user: await toPrivateUser(user) });
});

let dummyHash: string | undefined;

const loginSchema = z.object({
  identifier: z.string().trim().min(1, 'Enter your email or username').max(255),
  password: z.string().min(1, 'Enter your password').max(128),
});

authRouter.post('/login', authLimiter, async (req, res) => {
  const body = parse(loginSchema, req.body);
  const id = body.identifier.toLowerCase();
  const [user] = await db
    .select()
    .from(users)
    .where(or(eq(sql`lower(${users.email})`, id), eq(sql`lower(${users.username})`, id)))
    .limit(1);
  // Always run a bcrypt comparison so response timing doesn't reveal whether an account exists.
  dummyHash ??= await bcrypt.hash('timing-equaliser', 11);
  const ok = await bcrypt.compare(body.password, user?.passwordHash ?? dummyHash);
  if (!user || !ok) throw new HttpError(401, 'Incorrect email/username or password.');
  res.json({ token: signToken(user.id), user: await toPrivateUser(user) });
});

authRouter.get('/me', requireAuth, async (req, res) => {
  const [user] = await db.select().from(users).where(eq(users.id, userIdOf(req))).limit(1);
  if (!user) throw new HttpError(401, 'Your session has expired. Please sign in again.', 'unauthorized');
  res.json({ user: await toPrivateUser(user) });
});
