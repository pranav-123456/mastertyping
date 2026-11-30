import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { dbKind } from './db';
import { env } from './env';
import { errorHandler, notFound } from './lib/http';
import { raceStats } from './realtime/race';
import { authRouter } from './routes/auth';
import { leaderboardRouter } from './routes/leaderboard';
import { progressRouter } from './routes/progress';
import { usersRouter } from './routes/users';

export function isAllowedOrigin(origin: string | undefined): boolean {
  if (!origin) return true; // same-origin, curl, health checks
  const clean = origin.replace(/\/$/, '');
  return env.CLIENT_ORIGINS.some((allowed) => {
    if (allowed === '*') return true;
    if (allowed.includes('*')) {
      // e.g. https://*.vercel.app for preview deployments
      const re = new RegExp(`^${allowed.split('*').map((s) => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('[a-z0-9-]+')}$`, 'i');
      return re.test(clean);
    }
    return allowed === clean;
  });
}

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.use(
    cors({
      origin: (origin, cb) => cb(null, isAllowedOrigin(origin)),
      credentials: false,
      maxAge: 86_400,
    }),
  );
  app.use(express.json({ limit: '512kb' }));

  app.get('/', (_req, res) => {
    res.json({ name: 'MasterTyping API', status: 'ok', docs: '/api/health' });
  });
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', db: dbKind, uptime: Math.round(process.uptime()), races: raceStats() });
  });

  app.use('/api/auth', authRouter);
  app.use('/api/users', usersRouter);
  app.use('/api/progress', progressRouter);
  app.use('/api/leaderboard', leaderboardRouter);

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
