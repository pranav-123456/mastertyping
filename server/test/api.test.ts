import assert from 'node:assert/strict';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, describe, it } from 'node:test';
import { Server } from 'socket.io';
import { io as ioClient } from 'socket.io-client';
import { createApp } from '../src/app';
import { closeDb, initDb } from '../src/db';
import { attachRaceServer } from '../src/realtime/race';

let base = '';
let server: http.Server;
let ioServer: Server;

async function call(path: string, init: { method?: string; body?: unknown; token?: string } = {}) {
  const res = await fetch(`${base}${path}`, {
    method: init.method ?? (init.body ? 'POST' : 'GET'),
    headers: {
      'content-type': 'application/json',
      ...(init.token ? { authorization: `Bearer ${init.token}` } : {}),
    },
    body: init.body ? JSON.stringify(init.body) : undefined,
  });
  return { status: res.status, body: (await res.json()) as any };
}

before(async () => {
  await initDb('memory://');
  server = http.createServer(createApp());
  ioServer = new Server(server);
  attachRaceServer(ioServer);
  await new Promise<void>((r) => server.listen(0, r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

after(async () => {
  ioServer.close();
  await new Promise((r) => server.close(r));
  await closeDb();
});

describe('API', () => {
  let token = '';

  it('reports health', async () => {
    const r = await call('/api/health');
    assert.equal(r.status, 200);
    assert.equal(r.body.status, 'ok');
  });

  it('registers, rejects duplicates, and logs in', async () => {
    const reg = await call('/api/auth/register', { body: { email: 'Ada@Example.com', username: 'ada_types', password: 'hunter2hunter2' } });
    assert.equal(reg.status, 201, JSON.stringify(reg.body));
    assert.ok(reg.body.token);
    assert.equal(reg.body.user.email, 'ada@example.com');

    const dup = await call('/api/auth/register', { body: { email: 'ada@example.com', username: 'other', password: 'hunter2hunter2' } });
    assert.equal(dup.status, 409);

    const bad = await call('/api/auth/login', { body: { identifier: 'ada_types', password: 'wrong-password' } });
    assert.equal(bad.status, 401);

    const login = await call('/api/auth/login', { body: { identifier: 'ADA_TYPES', password: 'hunter2hunter2' } });
    assert.equal(login.status, 200);
    token = login.body.token;
  });

  it('requires auth for progress', async () => {
    const r = await call('/api/progress/results', { body: {} });
    assert.equal(r.status, 401);
  });

  it('saves a test result and awards XP + achievements', async () => {
    const r = await call('/api/progress/results', {
      token,
      body: {
        mode: 'time',
        modeValue: 30,
        wpm: 72,
        rawWpm: 75,
        accuracy: 98.5,
        consistency: 81,
        correctChars: 180,
        incorrectChars: 3,
        extraChars: 0,
        missedChars: 0,
        durationSec: 30,
        punctuation: false,
        numbers: false,
        keyStats: { a: { hits: 20, misses: 1 } },
      },
    });
    assert.equal(r.status, 201, JSON.stringify(r.body));
    assert.ok(r.body.outcome.xpGained > 0);
    assert.ok(r.body.outcome.newAchievements.includes('first-test'));
    assert.equal(r.body.user.bestWpm, 72);
    assert.equal(r.body.user.stats.keyStats.a.hits, 20);
  });

  it('rejects implausible results', async () => {
    const r = await call('/api/progress/results', {
      token,
      body: { mode: 'time', modeValue: 30, wpm: 300, rawWpm: 300, accuracy: 100, consistency: 90, correctChars: 50, incorrectChars: 0, extraChars: 0, missedChars: 0, durationSec: 30 },
    });
    assert.equal(r.status, 422);
  });

  it('saves games and lessons, and syncs guest data', async () => {
    const g = await call('/api/progress/games', { token, body: { game: 'word-rain', score: 1200, wpm: 45, accuracy: 95, level: 4, durationSec: 90 } });
    assert.equal(g.status, 201, JSON.stringify(g.body));
    const l = await call('/api/progress/lessons', { token, body: { lessonId: 'home-1', wpm: 18, accuracy: 98, stars: 3, durationSec: 40 } });
    assert.equal(l.status, 201, JSON.stringify(l.body));
    const s = await call('/api/progress/sync', {
      token,
      body: { results: [], games: [{ game: 'bomb-defuse', score: 300, wpm: 40, accuracy: 90, level: 5, durationSec: 60 }], lessons: [] },
    });
    assert.equal(s.status, 200, JSON.stringify(s.body));
    assert.equal(s.body.imported, 1);
  });

  it('serves leaderboards and public profiles', async () => {
    const speed = await call('/api/leaderboard/speed?mode=time&value=30&period=all');
    assert.equal(speed.status, 200);
    assert.equal(speed.body.entries[0].username, 'ada_types');
    assert.equal(speed.body.entries[0].value, 72);

    const xp = await call('/api/leaderboard/xp');
    assert.equal(xp.body.entries.length, 1);

    const game = await call('/api/leaderboard/games/word-rain');
    assert.equal(game.body.entries[0].value, 1200);

    const profile = await call('/api/users/Ada_Types');
    assert.equal(profile.status, 200);
    assert.equal(profile.body.user.username, 'ada_types');
    assert.equal(profile.body.user.email, undefined);
  });

  it('runs a realtime race against bots', async () => {
    const socket = ioClient(base, { transports: ['websocket'], auth: { guestName: 'tester' } });
    const state = await new Promise<any>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('no race state')), 5000);
      socket.on('race:state', (s) => {
        if (s.players.length >= 2) {
          clearTimeout(timer);
          resolve(s);
        }
      });
      socket.emit('race:create');
      socket.once('race:joined', () => {
        socket.emit('race:add-bot');
      });
    });
    assert.equal(state.isPrivate, true);
    assert.ok(state.code);
    assert.ok(state.players.some((p: any) => p.isBot));
    socket.close();
  });
});
