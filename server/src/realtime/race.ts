import { eq } from 'drizzle-orm';
import type { Server, Socket } from 'socket.io';
import { db } from '../db';
import { users } from '../db/schema';
import { verifyToken } from '../lib/auth';
import { QUOTES, type RacePlayerState, type RaceRoomState } from '../shared';

const MAX_PLAYERS = 5;
const PUBLIC_WAIT_MS = 6_000;
const PUBLIC_COUNTDOWN_MS = 6_000;
const PRIVATE_COUNTDOWN_MS = 4_000;
const RACE_TIMEOUT_MS = 180_000;
const TICK_MS = 250;
const MAX_CHARS_PER_SEC = 32; // ≈ 384 WPM — anything faster is rejected
const CAR_COLORS = ['#7c5cff', '#22c55e', '#f59e0b', '#ec4899', '#06b6d4', '#ef4444'];
const BOT_NAMES = ['TurboTom', 'KeyNinja', 'SwiftSam', 'QwertyQueen', 'PixelPete', 'LunaLetters', 'ByteBolt', 'CaretCarl', 'NovaKeys', 'ZippyZoe'];
const BOT_AVATARS = ['🤖', '👾', '🦾', '🛸', '⚙️'];

interface Player extends RacePlayerState {
  socketId: string | null;
  botWpm: number;
  botChars: number;
  botPauseUntil: number;
  finishedAt: number | null;
}

interface Room {
  id: string;
  code: string | null;
  isPrivate: boolean;
  hostId: string | null;
  status: RaceRoomState['status'];
  text: string;
  source: string;
  players: Map<string, Player>;
  countdownEndsAt: number | null;
  startedAt: number | null;
  finishCount: number;
  waitTimer?: NodeJS.Timeout;
  countdownTimer?: NodeJS.Timeout;
  tickTimer?: NodeJS.Timeout;
  cleanupTimer?: NodeJS.Timeout;
}

interface SocketUser {
  userId: string | null;
  name: string;
  avatar: string;
  level: number;
}

const rooms = new Map<string, Room>();
const socketRoom = new Map<string, string>();
let io: Server;

function randomId(len = 8) {
  return Math.random().toString(36).slice(2, 2 + len);
}

function roomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (;;) {
    let code = '';
    for (let i = 0; i < 5; i++) code += chars[Math.floor(Math.random() * chars.length)];
    if (![...rooms.values()].some((r) => r.code === code)) return code;
  }
}

function pickText() {
  const q = QUOTES[Math.floor(Math.random() * QUOTES.length)];
  return { text: q.text, source: q.source };
}

function snapshot(room: Room): RaceRoomState {
  return {
    id: room.id,
    code: room.code,
    isPrivate: room.isPrivate,
    hostId: room.hostId,
    status: room.status,
    text: room.text,
    source: room.source,
    countdownEndsAt: room.countdownEndsAt,
    startedAt: room.startedAt,
    serverNow: Date.now(),
    maxPlayers: MAX_PLAYERS,
    players: [...room.players.values()].map((p) => ({
      id: p.id,
      name: p.name,
      avatar: p.avatar,
      color: p.color,
      level: p.level,
      isBot: p.isBot,
      progress: Math.floor(p.progress),
      wpm: Math.round(p.wpm),
      accuracy: Math.round(p.accuracy),
      finished: p.finished,
      place: p.place,
      connected: p.connected,
    })),
  };
}

function broadcast(room: Room) {
  io.to(room.id).emit('race:state', snapshot(room));
}

function humans(room: Room) {
  return [...room.players.values()].filter((p) => !p.isBot);
}

function nextColor(room: Room) {
  const used = new Set([...room.players.values()].map((p) => p.color));
  return CAR_COLORS.find((c) => !used.has(c)) ?? CAR_COLORS[room.players.size % CAR_COLORS.length];
}

function createRoom(isPrivate: boolean): Room {
  const { text, source } = pickText();
  const room: Room = {
    id: `race-${randomId()}`,
    code: isPrivate ? roomCode() : null,
    isPrivate,
    hostId: null,
    status: 'waiting',
    text,
    source,
    players: new Map(),
    countdownEndsAt: null,
    startedAt: null,
    finishCount: 0,
  };
  rooms.set(room.id, room);
  return room;
}

function clearTimers(room: Room) {
  clearTimeout(room.waitTimer);
  clearTimeout(room.countdownTimer);
  clearInterval(room.tickTimer);
  clearTimeout(room.cleanupTimer);
}

function destroyRoom(room: Room) {
  clearTimers(room);
  rooms.delete(room.id);
}

function addBot(room: Room, skill?: number) {
  if (room.players.size >= MAX_PLAYERS) return;
  const used = new Set([...room.players.values()].map((p) => p.name));
  const name = BOT_NAMES.filter((n) => !used.has(n))[Math.floor(Math.random() * 5)] ?? `Bot${randomId(3)}`;
  const base = skill ?? [30, 45, 60, 75, 90][Math.floor(Math.random() * 5)];
  const wpm = Math.max(15, Math.round(base + (Math.random() - 0.5) * 16));
  const id = `bot-${randomId()}`;
  room.players.set(id, {
    id,
    name,
    avatar: BOT_AVATARS[Math.floor(Math.random() * BOT_AVATARS.length)],
    color: nextColor(room),
    level: Math.max(1, Math.round(wpm / 4)),
    isBot: true,
    progress: 0,
    wpm: 0,
    accuracy: 96 + Math.random() * 4,
    finished: false,
    place: null,
    connected: true,
    socketId: null,
    botWpm: wpm,
    botChars: 0,
    botPauseUntil: 0,
    finishedAt: null,
  });
}

function startCountdown(room: Room, ms: number) {
  if (room.status !== 'waiting') return;
  clearTimeout(room.waitTimer);
  room.status = 'countdown';
  room.countdownEndsAt = Date.now() + ms;
  room.countdownTimer = setTimeout(() => startRace(room), ms);
  broadcast(room);
}

function startRace(room: Room) {
  room.status = 'racing';
  room.startedAt = Date.now();
  room.countdownEndsAt = null;
  room.tickTimer = setInterval(() => tick(room), TICK_MS);
  broadcast(room);
}

function tick(room: Room) {
  const now = Date.now();
  const elapsed = (now - (room.startedAt ?? now)) / 1000;
  for (const p of room.players.values()) {
    if (!p.isBot || p.finished) continue;
    if (now < p.botPauseUntil) continue;
    if (Math.random() < 0.03) {
      p.botPauseUntil = now + 300 + Math.random() * 700; // a "typo"
      continue;
    }
    const cps = (p.botWpm * 5) / 60;
    p.botChars += cps * (TICK_MS / 1000) * (0.75 + Math.random() * 0.5);
    p.progress = Math.min(room.text.length, p.botChars);
    p.wpm = elapsed > 0 ? p.progress / 5 / (elapsed / 60) : 0;
    if (p.progress >= room.text.length) finishPlayer(room, p, p.wpm, p.accuracy);
  }
  const everyoneHumanDone = humans(room).every((p) => p.finished || !p.connected);
  if (everyoneHumanDone || now - (room.startedAt ?? now) > RACE_TIMEOUT_MS) endRace(room);
  else broadcast(room);
}

function finishPlayer(room: Room, p: Player, wpm: number, accuracy: number) {
  if (p.finished) return;
  p.finished = true;
  p.progress = room.text.length;
  p.wpm = wpm;
  p.accuracy = accuracy;
  p.finishedAt = Date.now();
  p.place = ++room.finishCount;
}

function endRace(room: Room) {
  clearInterval(room.tickTimer);
  room.status = 'finished';
  broadcast(room);
  // Public rooms are single-use; private rooms stay open for rematches.
  if (!room.isPrivate) room.cleanupTimer = setTimeout(() => destroyRoom(room), 60_000);
}

function resetForRematch(room: Room) {
  clearTimers(room);
  const { text, source } = pickText();
  room.text = text;
  room.source = source;
  room.status = 'waiting';
  room.startedAt = null;
  room.countdownEndsAt = null;
  room.finishCount = 0;
  for (const p of room.players.values()) {
    Object.assign(p, { progress: 0, wpm: 0, finished: false, place: null, finishedAt: null, botChars: 0, botPauseUntil: 0 });
  }
  broadcast(room);
}

function leaveCurrent(socket: Socket) {
  const roomId = socketRoom.get(socket.id);
  if (!roomId) return;
  socketRoom.delete(socket.id);
  socket.leave(roomId);
  const room = rooms.get(roomId);
  if (!room) return;
  const p = room.players.get(socket.id);
  if (p && (room.status === 'racing' || room.status === 'finished')) {
    p.connected = false; // keep their car on the track for others
  } else {
    room.players.delete(socket.id);
  }
  if (humans(room).filter((h) => h.connected).length === 0) {
    destroyRoom(room);
    return;
  }
  if (room.hostId === socket.id) room.hostId = humans(room).find((h) => h.connected)?.id ?? null;
  broadcast(room);
}

function joinRoom(socket: Socket, room: Room) {
  const u = socket.data.user as SocketUser;
  room.players.set(socket.id, {
    id: socket.id,
    name: u.name,
    avatar: u.avatar,
    color: nextColor(room),
    level: u.level,
    isBot: false,
    progress: 0,
    wpm: 0,
    accuracy: 100,
    finished: false,
    place: null,
    connected: true,
    socketId: socket.id,
    botWpm: 0,
    botChars: 0,
    botPauseUntil: 0,
    finishedAt: null,
  });
  if (!room.hostId) room.hostId = socket.id;
  socketRoom.set(socket.id, room.id);
  socket.join(room.id);
  socket.emit('race:joined', { roomId: room.id, you: socket.id });
  broadcast(room);
}

function quickMatch(socket: Socket) {
  leaveCurrent(socket);
  const now = Date.now();
  let room = [...rooms.values()].find(
    (r) =>
      !r.isPrivate &&
      r.players.size < MAX_PLAYERS &&
      (r.status === 'waiting' || (r.status === 'countdown' && (r.countdownEndsAt ?? 0) - now > 2500)),
  );
  const isNew = !room;
  room ??= createRoom(false);
  joinRoom(socket, room);
  if (isNew) {
    room.waitTimer = setTimeout(() => {
      const r = room!;
      if (r.status !== 'waiting' || !rooms.has(r.id)) return;
      const target = 4;
      while (r.players.size < target) addBot(r);
      startCountdown(r, 4_000);
    }, PUBLIC_WAIT_MS);
  } else if (room.status === 'waiting' && humans(room).length >= 2) {
    startCountdown(room, PUBLIC_COUNTDOWN_MS);
  }
}

async function identify(socket: Socket): Promise<SocketUser> {
  const auth = (socket.handshake.auth ?? {}) as { token?: string; guestName?: string };
  const userId = typeof auth.token === 'string' ? verifyToken(auth.token) : null;
  if (userId) {
    try {
      const [u] = await db
        .select({ username: users.username, avatar: users.avatar, level: users.level })
        .from(users)
        .where(eq(users.id, userId))
        .limit(1);
      if (u) return { userId, name: u.username, avatar: u.avatar, level: u.level };
    } catch (err) {
      console.error('[race] failed to load user', err);
    }
  }
  const guest = typeof auth.guestName === 'string' ? auth.guestName.replace(/[^\w-]/g, '').slice(0, 16) : '';
  return { userId: null, name: guest || `Guest${Math.floor(1000 + Math.random() * 9000)}`, avatar: '🙂', level: 1 };
}

export function attachRaceServer(server: Server) {
  io = server;
  io.use(async (socket, next) => {
    socket.data.user = await identify(socket);
    socket.data.lastProgress = 0;
    next();
  });

  io.on('connection', (socket) => {
    socket.on('race:quick', () => quickMatch(socket));

    socket.on('race:create', () => {
      leaveCurrent(socket);
      const room = createRoom(true);
      joinRoom(socket, room);
    });

    socket.on('race:join', (payload: { code?: string }) => {
      const code = String(payload?.code ?? '')
        .trim()
        .toUpperCase();
      const room = [...rooms.values()].find((r) => r.code === code);
      if (!room) return void socket.emit('race:error', { message: 'No room found with that code.' });
      if (room.status !== 'waiting') return void socket.emit('race:error', { message: 'That race has already started.' });
      if (room.players.size >= MAX_PLAYERS) return void socket.emit('race:error', { message: 'That room is full.' });
      leaveCurrent(socket);
      joinRoom(socket, room);
    });

    socket.on('race:add-bot', () => {
      const room = rooms.get(socketRoom.get(socket.id) ?? '');
      if (!room || room.hostId !== socket.id || room.status !== 'waiting') return;
      addBot(room);
      broadcast(room);
    });

    socket.on('race:start', () => {
      const room = rooms.get(socketRoom.get(socket.id) ?? '');
      if (!room || room.hostId !== socket.id || room.status !== 'waiting') return;
      if (room.players.size < 2) addBot(room);
      startCountdown(room, PRIVATE_COUNTDOWN_MS);
    });

    socket.on('race:again', () => {
      const room = rooms.get(socketRoom.get(socket.id) ?? '');
      if (!room || !room.isPrivate || room.hostId !== socket.id || room.status !== 'finished') return;
      for (const [id, p] of room.players) if (!p.isBot && !p.connected) room.players.delete(id);
      resetForRematch(room);
    });

    socket.on('race:progress', (payload: { chars?: number; accuracy?: number }) => {
      const now = Date.now();
      if (now - (socket.data.lastProgress as number) < 50) return;
      socket.data.lastProgress = now;
      const room = rooms.get(socketRoom.get(socket.id) ?? '');
      if (!room || room.status !== 'racing' || !room.startedAt) return;
      const p = room.players.get(socket.id);
      if (!p || p.finished) return;
      const elapsed = Math.max(0.25, (now - room.startedAt) / 1000);
      const chars = Math.max(0, Math.min(room.text.length, Math.floor(Number(payload?.chars) || 0)));
      if (chars < p.progress) return;
      if (chars / elapsed > MAX_CHARS_PER_SEC) return; // implausible
      p.progress = chars;
      p.wpm = chars / 5 / (elapsed / 60);
      if (typeof payload?.accuracy === 'number') p.accuracy = Math.max(0, Math.min(100, payload.accuracy));
    });

    socket.on('race:finish', (payload: { accuracy?: number }) => {
      const room = rooms.get(socketRoom.get(socket.id) ?? '');
      if (!room || room.status !== 'racing' || !room.startedAt) return;
      const p = room.players.get(socket.id);
      if (!p || p.finished) return;
      const elapsed = (Date.now() - room.startedAt) / 1000;
      if (room.text.length / elapsed > MAX_CHARS_PER_SEC) return;
      const wpm = room.text.length / 5 / (elapsed / 60);
      finishPlayer(room, p, wpm, Math.max(0, Math.min(100, Number(payload?.accuracy) || 0)));
      broadcast(room);
    });

    socket.on('race:leave', () => leaveCurrent(socket));
    socket.on('disconnect', () => leaveCurrent(socket));
  });
}

export function raceStats() {
  return { rooms: rooms.size, players: socketRoom.size };
}
