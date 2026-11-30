import { Router } from 'express';
import { sql, type SQL } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../db';
import { optionalAuth } from '../lib/auth';
import { parse } from '../lib/http';
import { GAME_IDS, type LeaderboardEntry } from '../shared';

export const leaderboardRouter = Router();
leaderboardRouter.use(optionalAuth);

const PERIODS = { day: 1, week: 7, month: 30, all: 0 } as const;
type Period = keyof typeof PERIODS;

function since(period: Period): Date {
  const days = PERIODS[period];
  if (!days) return new Date(0);
  return new Date(Date.now() - days * 86_400_000);
}

interface Row {
  user_id: string;
  username: string;
  avatar: string;
  avatar_color: string;
  level: number;
  rating: number;
  ranked_tests: number | null;
  value: number;
  accuracy: number | null;
  created_at: string | Date | null;
}

function toEntries(rows: Row[], offset = 0): LeaderboardEntry[] {
  return rows.map((r, i) => ({
    position: offset + i + 1,
    userId: r.user_id,
    username: r.username,
    avatar: r.avatar,
    avatarColor: r.avatar_color,
    level: Number(r.level),
    rating: Number(r.rating),
    rankedTests: Number(r.ranked_tests ?? 0),
    value: Math.round(Number(r.value) * 100) / 100,
    accuracy: r.accuracy == null ? undefined : Math.round(Number(r.accuracy) * 10) / 10,
    createdAt: r.created_at ? new Date(r.created_at).toISOString() : undefined,
  }));
}

async function rows(query: SQL): Promise<Row[]> {
  const result = await db.execute(query);
  return result.rows as unknown as Row[];
}

/** Best result per user, then ranked. Returns top N plus the caller's own row if they are outside it. */
async function bestPerUser(filter: SQL, limit: number, me?: string) {
  const ranked = sql`
    WITH best AS (
      SELECT DISTINCT ON (r.user_id) r.user_id, r.wpm AS value, r.accuracy, r.created_at
      FROM test_results r
      WHERE ${filter}
      ORDER BY r.user_id, r.wpm DESC, r.created_at ASC
    ), ranked AS (
      SELECT b.*, u.username, u.avatar, u.avatar_color, u.level, u.rating, COALESCE(jsonb_array_length(u.stats->'recentWpm'), 0) AS ranked_tests,
             ROW_NUMBER() OVER (ORDER BY b.value DESC, b.created_at ASC) AS position
      FROM best b JOIN users u ON u.id = b.user_id
    )`;
  const top = await rows(sql`${ranked} SELECT * FROM ranked ORDER BY position LIMIT ${limit}`);
  let mine: LeaderboardEntry | null = null;
  if (me && !top.some((r) => r.user_id === me)) {
    const [row] = await rows(sql`${ranked} SELECT * FROM ranked WHERE user_id = ${me}`);
    if (row) mine = { ...toEntries([row])[0], position: Number((row as unknown as { position: number }).position) };
  }
  return { entries: toEntries(top), me: mine };
}

const speedSchema = z.object({
  mode: z.enum(['time', 'words']).default('time'),
  value: z.coerce.number().int().min(1).max(500).default(60),
  period: z.enum(['day', 'week', 'month', 'all']).default('all'),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

leaderboardRouter.get('/speed', async (req, res) => {
  const q = parse(speedSchema, req.query);
  const filter = sql`r.mode = ${q.mode} AND r.mode_value = ${q.value} AND r.created_at >= ${since(q.period).toISOString()} AND r.accuracy >= 75`;
  res.json(await bestPerUser(filter, q.limit, req.userId));
});

leaderboardRouter.get('/daily', async (req, res) => {
  const q = parse(
    z.object({ date: z.coerce.number().int().min(20200101).max(29991231), limit: z.coerce.number().int().min(1).max(100).default(50) }),
    req.query,
  );
  const filter = sql`r.mode = 'daily' AND r.mode_value = ${q.date}`;
  res.json(await bestPerUser(filter, q.limit, req.userId));
});

leaderboardRouter.get('/xp', async (req, res) => {
  const q = parse(z.object({ limit: z.coerce.number().int().min(1).max(100).default(50) }), req.query);
  const top = await rows(sql`
    SELECT u.id AS user_id, u.username, u.avatar, u.avatar_color, u.level, u.rating, COALESCE(jsonb_array_length(u.stats->'recentWpm'), 0) AS ranked_tests, u.xp AS value, NULL AS accuracy, u.created_at
    FROM users u WHERE u.xp > 0 ORDER BY u.xp DESC, u.created_at ASC LIMIT ${q.limit}`);
  res.json({ entries: toEntries(top), me: null });
});

leaderboardRouter.get('/rating', async (req, res) => {
  const q = parse(z.object({ limit: z.coerce.number().int().min(1).max(100).default(50) }), req.query);
  const top = await rows(sql`
    SELECT u.id AS user_id, u.username, u.avatar, u.avatar_color, u.level, u.rating, COALESCE(jsonb_array_length(u.stats->'recentWpm'), 0) AS ranked_tests, u.rating AS value, NULL AS accuracy, u.created_at
    FROM users u WHERE u.rating > 0 AND jsonb_array_length(u.stats->'recentWpm') >= 3
    ORDER BY u.rating DESC, u.created_at ASC LIMIT ${q.limit}`);
  res.json({ entries: toEntries(top), me: null });
});

leaderboardRouter.get('/games/:game', async (req, res) => {
  const { game } = parse(z.object({ game: z.enum(GAME_IDS) }), req.params);
  const q = parse(z.object({ period: z.enum(['day', 'week', 'month', 'all']).default('all'), limit: z.coerce.number().int().min(1).max(100).default(50) }), req.query);
  const top = await rows(sql`
    WITH best AS (
      SELECT DISTINCT ON (g.user_id) g.user_id, g.score AS value, g.accuracy, g.created_at
      FROM game_scores g
      WHERE g.game = ${game} AND g.created_at >= ${since(q.period).toISOString()}
      ORDER BY g.user_id, g.score DESC, g.created_at ASC
    )
    SELECT b.*, u.username, u.avatar, u.avatar_color, u.level, u.rating, COALESCE(jsonb_array_length(u.stats->'recentWpm'), 0) AS ranked_tests
    FROM best b JOIN users u ON u.id = b.user_id
    ORDER BY b.value DESC, b.created_at ASC LIMIT ${q.limit}`);
  res.json({ entries: toEntries(top), me: null });
});

leaderboardRouter.get('/summary', async (_req, res) => {
  const result = await db.execute(sql`
    SELECT
      (SELECT COUNT(*) FROM users) AS players,
      (SELECT COUNT(*) FROM test_results) AS tests,
      (SELECT COALESCE(SUM(correct_chars), 0) FROM test_results) AS chars`);
  const r = result.rows[0] as { players?: unknown; tests?: unknown; chars?: unknown } | undefined;
  res.json({ players: Number(r?.players ?? 0), tests: Number(r?.tests ?? 0), charsTyped: Number(r?.chars ?? 0) });
});
