import { sql } from 'drizzle-orm';
import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  real,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import type { ProfileStats } from '../../../shared/src/types';

export const users = pgTable(
  'users',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    email: varchar('email', { length: 255 }).notNull(),
    username: varchar('username', { length: 24 }).notNull(),
    passwordHash: text('password_hash').notNull(),
    avatar: varchar('avatar', { length: 16 }).notNull().default('🦊'),
    avatarColor: varchar('avatar_color', { length: 16 }).notNull().default('#7c5cff'),
    bio: varchar('bio', { length: 160 }).notNull().default(''),
    country: varchar('country', { length: 2 }),
    xp: integer('xp').notNull().default(0),
    level: integer('level').notNull().default(1),
    bestWpm: real('best_wpm').notNull().default(0),
    rating: real('rating').notNull().default(0),
    testsCompleted: integer('tests_completed').notNull().default(0),
    stats: jsonb('stats').$type<ProfileStats>().notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('users_email_lower_idx').on(sql`lower(${t.email})`),
    uniqueIndex('users_username_lower_idx').on(sql`lower(${t.username})`),
    index('users_xp_idx').on(t.xp),
    index('users_rating_idx').on(t.rating),
  ],
);

export const testResults = pgTable(
  'test_results',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    mode: varchar('mode', { length: 16 }).notNull(),
    modeValue: integer('mode_value').notNull().default(0),
    wpm: real('wpm').notNull(),
    rawWpm: real('raw_wpm').notNull(),
    accuracy: real('accuracy').notNull(),
    consistency: real('consistency').notNull().default(0),
    correctChars: integer('correct_chars').notNull().default(0),
    incorrectChars: integer('incorrect_chars').notNull().default(0),
    extraChars: integer('extra_chars').notNull().default(0),
    missedChars: integer('missed_chars').notNull().default(0),
    durationSec: real('duration_sec').notNull(),
    punctuation: boolean('punctuation').notNull().default(false),
    numbers: boolean('numbers').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('results_user_created_idx').on(t.userId, t.createdAt),
    index('results_board_idx').on(t.mode, t.modeValue, t.wpm),
    index('results_created_idx').on(t.createdAt),
  ],
);

export const gameScores = pgTable(
  'game_scores',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    game: varchar('game', { length: 32 }).notNull(),
    score: integer('score').notNull(),
    wpm: real('wpm').notNull().default(0),
    accuracy: real('accuracy').notNull().default(0),
    level: integer('level').notNull().default(0),
    durationSec: real('duration_sec').notNull().default(0),
    placement: integer('placement'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('games_board_idx').on(t.game, t.score), index('games_user_created_idx').on(t.userId, t.createdAt)],
);

export const userAchievements = pgTable(
  'user_achievements',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    achievementId: varchar('achievement_id', { length: 48 }).notNull(),
    unlockedAt: timestamp('unlocked_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.achievementId] })],
);

export type UserRow = typeof users.$inferSelect;
