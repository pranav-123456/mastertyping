import { z } from 'zod';
import { GAME_IDS, TEST_MODES } from '../shared';

const num = (max: number) => z.number().finite().min(0).max(max);

const keyStats = z
  .record(z.string().max(2), z.object({ hits: z.number().int().min(0).max(100_000), misses: z.number().int().min(0).max(100_000) }))
  .optional();

const clock = {
  localDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  localHour: z.number().int().min(0).max(23).optional(),
  createdAt: z.string().max(40).optional(),
};

export const testResultSchema = z.object({
  mode: z.enum(TEST_MODES),
  modeValue: z.number().int().min(0).max(99_999_999),
  wpm: num(400),
  rawWpm: num(500),
  accuracy: num(100),
  consistency: num(100),
  correctChars: z.number().int().min(0).max(100_000),
  incorrectChars: z.number().int().min(0).max(100_000),
  extraChars: z.number().int().min(0).max(100_000),
  missedChars: z.number().int().min(0).max(100_000),
  durationSec: num(3600),
  punctuation: z.boolean().default(false),
  numbers: z.boolean().default(false),
  keyStats,
  ...clock,
});

export const gameScoreSchema = z.object({
  game: z.enum(GAME_IDS),
  score: z.number().int().min(0).max(10_000_000),
  wpm: num(400),
  accuracy: num(100),
  level: z.number().int().min(0).max(100_000),
  durationSec: num(7200),
  placement: z.number().int().min(1).max(10).optional(),
  keyStats,
  ...clock,
});

export const lessonResultSchema = z.object({
  lessonId: z.string().min(1).max(48),
  wpm: num(400),
  accuracy: num(100),
  stars: z.number().int().min(0).max(3),
  durationSec: num(3600),
  keyStats,
  ...clock,
});

export const usernameSchema = z
  .string()
  .trim()
  .min(3, 'Username must be at least 3 characters')
  .max(20, 'Username must be at most 20 characters')
  .regex(/^[a-zA-Z0-9_]+$/, 'Username can only contain letters, numbers and underscores');

export const passwordSchema = z.string().min(8, 'Password must be at least 8 characters').max(128);
