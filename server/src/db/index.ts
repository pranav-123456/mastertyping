import fs from 'node:fs';
import path from 'node:path';
import { drizzle as drizzlePg, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { migrate as migratePg } from 'drizzle-orm/node-postgres/migrator';
import pg from 'pg';
import { env } from '../env';
import * as schema from './schema';

export type DB = NodePgDatabase<typeof schema>;

export let db: DB;
let closeFn: (() => Promise<void>) | null = null;
export let dbKind: 'postgres' | 'pglite' = 'postgres';

function migrationsFolder(): string {
  const candidates = [path.resolve(process.cwd(), 'drizzle'), path.resolve(process.cwd(), 'server', 'drizzle')];
  const found = candidates.find((p) => fs.existsSync(path.join(p, 'meta', '_journal.json')));
  if (!found) throw new Error(`Could not find the drizzle migrations folder (looked in ${candidates.join(', ')})`);
  return found;
}

function sslConfig(url: URL): pg.PoolConfig['ssl'] {
  const local = ['localhost', '127.0.0.1', '::1'].includes(url.hostname);
  const mode = env.DATABASE_SSL || url.searchParams.get('sslmode') || (local ? 'disable' : 'require');
  if (mode === 'disable') return false;
  if (mode === 'no-verify') return { rejectUnauthorized: false };
  return { rejectUnauthorized: true };
}

/**
 * Connects to Postgres (Neon / Supabase / any Postgres) when DATABASE_URL is set.
 * Without DATABASE_URL — or with `memory://` — an embedded PGlite database is used so
 * the app runs locally with zero setup.
 */
export async function initDb(url = env.DATABASE_URL): Promise<void> {
  const folder = migrationsFolder();
  if (url && !url.startsWith('memory://') && !url.startsWith('pglite://')) {
    const parsed = new URL(url);
    const ssl = sslConfig(parsed);
    // We pass SSL explicitly, so strip libpq-only params that pg would otherwise reinterpret.
    for (const p of ['sslmode', 'sslrootcert', 'channel_binding']) parsed.searchParams.delete(p);
    const pool = new pg.Pool({ connectionString: parsed.toString(), ssl, max: 10, idleTimeoutMillis: 30_000 });
    pool.on('error', (err) => console.error('[db] idle client error', err.message));
    db = drizzlePg({ client: pool, schema });
    await migratePg(db, { migrationsFolder: folder });
    closeFn = () => pool.end();
    dbKind = 'postgres';
    console.log(`[db] connected to Postgres at ${parsed.hostname}`);
    return;
  }

  if (env.isProd && !url) {
    throw new Error('DATABASE_URL is required in production (Neon or Supabase connection string).');
  }
  const { PGlite } = await import('@electric-sql/pglite');
  const { drizzle } = await import('drizzle-orm/pglite');
  const { migrate } = await import('drizzle-orm/pglite/migrator');
  const memory = url.startsWith('memory://');
  const dir = url.startsWith('pglite://') ? url.slice('pglite://'.length) : env.PGLITE_DIR;
  if (!memory) fs.mkdirSync(path.resolve(dir), { recursive: true });
  const client = memory ? new PGlite() : new PGlite(path.resolve(dir));
  const local = drizzle({ client, schema });
  await migrate(local, { migrationsFolder: folder });
  db = local as unknown as DB;
  closeFn = () => client.close();
  dbKind = 'pglite';
  console.log(memory ? '[db] using in-memory PGlite' : `[db] using embedded PGlite at ${path.resolve(dir)} (set DATABASE_URL to use Postgres)`);
}

export async function closeDb(): Promise<void> {
  await closeFn?.();
  closeFn = null;
}

export { schema };
