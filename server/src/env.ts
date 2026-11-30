import 'dotenv/config';

const NODE_ENV = process.env.NODE_ENV ?? 'development';
const isProd = NODE_ENV === 'production';

function list(value: string | undefined, fallback: string[]): string[] {
  if (!value) return fallback;
  return value
    .split(',')
    .map((s) => s.trim().replace(/\/$/, ''))
    .filter(Boolean);
}

const JWT_SECRET = process.env.JWT_SECRET ?? '';
if (isProd && (JWT_SECRET.length < 24 || JWT_SECRET === 'change-me-in-production')) {
  throw new Error('JWT_SECRET must be set to a long random string in production.');
}

export const env = {
  NODE_ENV,
  isProd,
  PORT: Number(process.env.PORT ?? 4000),
  DATABASE_URL: process.env.DATABASE_URL?.trim() ?? '',
  DATABASE_SSL: (process.env.DATABASE_SSL ?? '').trim().toLowerCase(),
  JWT_SECRET: JWT_SECRET || 'dev-only-insecure-secret-do-not-use-in-production',
  CLIENT_ORIGINS: list(process.env.CLIENT_ORIGIN, ['http://localhost:5173', 'http://127.0.0.1:5173']),
  PGLITE_DIR: process.env.PGLITE_DIR ?? '.data/pglite',
};
