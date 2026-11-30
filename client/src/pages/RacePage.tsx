import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import { Bot, Copy, DoorOpen, Globe, Loader2, Lock, Play, Users, Zap } from 'lucide-react';
import type { RaceRoomState } from '@shared';
import { RaceTrack, type Racer } from '@/components/race/RaceTrack';
import { Seo } from '@/components/Seo';
import { StreamText } from '@/components/typing/StreamText';
import { useKeyCapture } from '@/hooks/useKeyCapture';
import { useStreamTyping } from '@/hooks/useStreamTyping';
import { API_URL } from '@/lib/api';
import { progress } from '@/lib/progress';
import { sfx } from '@/lib/sound';
import { useAuth } from '@/store/auth';
import { FONT_SIZES, useSettings } from '@/store/settings';
import { toast } from '@/store/toasts';
import { cn } from '@/lib/format';

const PLACE = ['', '1st', '2nd', '3rd', '4th', '5th', '6th'];

function useRaceSocket() {
  const token = useAuth((s) => s.token);
  const guestName = useSettings((s) => s.guestName);
  const [socket, setSocket] = useState<Socket | null>(null);
  const [connected, setConnected] = useState(false);
  const [room, setRoom] = useState<RaceRoomState | null>(null);
  const [you, setYou] = useState<string | null>(null);
  const offset = useRef(0);

  useEffect(() => {
    const s = io(API_URL || undefined, { auth: { token, guestName }, transports: ['websocket', 'polling'], reconnectionAttempts: 8 });
    setSocket(s);
    s.on('connect', () => setConnected(true));
    s.on('disconnect', () => {
      setConnected(false);
      setRoom(null);
    });
    s.on('connect_error', () => setConnected(false));
    s.on('race:joined', (p: { you: string }) => setYou(p.you));
    s.on('race:state', (st: RaceRoomState) => {
      offset.current = st.serverNow - Date.now();
      setRoom(st);
    });
    s.on('race:error', (e: { message: string }) => toast.error(e.message));
    return () => {
      s.close();
    };
  }, [token, guestName]);

  return { socket, connected, room, you, offset, setRoom };
}

export default function RacePage() {
  const { socket, connected, room, you, offset, setRoom } = useRaceSocket();
  const fontSize = useSettings((s) => s.fontSize);
  const [code, setCode] = useState('');
  const [now, setNow] = useState(Date.now());
  const recorded = useRef<string | null>(null);
  const status = room?.status;
  const text = room?.text ?? '';
  const raceKey = room ? `${room.id}:${room.text}` : '';

  const typing = useStreamTyping(text, {
    enabled: status === 'racing',
    onKey: (_ok, e) => socket?.emit('race:progress', { chars: e.pos, accuracy: e.accuracy() }),
    onFinish: (e) => {
      socket?.emit('race:progress', { chars: e.pos, accuracy: e.accuracy() });
      socket?.emit('race:finish', { accuracy: e.accuracy() });
    },
  });

  const capture = useKeyCapture({ onChar: typing.onChar }, { enabled: status === 'racing' });

  // reset engine when a new race text arrives
  useEffect(() => {
    typing.reset(text);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [raceKey]);

  useEffect(() => {
    if (status !== 'countdown' && status !== 'waiting') return;
    const id = window.setInterval(() => setNow(Date.now()), 200);
    return () => window.clearInterval(id);
  }, [status]);

  const countdown = room?.countdownEndsAt ? Math.max(0, Math.ceil((room.countdownEndsAt - (now + offset.current)) / 1000)) : null;
  const lastBeep = useRef<number | null>(null);
  useEffect(() => {
    if (status === 'countdown' && countdown !== null && countdown <= 3 && countdown !== lastBeep.current) {
      lastBeep.current = countdown;
      sfx.beep(false);
    }
    if (status === 'racing' && lastBeep.current !== -1) {
      lastBeep.current = -1;
      sfx.beep(true);
      setTimeout(capture.focus, 0);
    }
  }, [status, countdown, capture.focus]);

  const me = room?.players.find((p) => p.id === you);

  // record the result once we have a place
  useEffect(() => {
    if (!room || !me?.place || !room.startedAt) return;
    const key = `${room.id}:${room.startedAt}`;
    if (recorded.current === key) return;
    recorded.current = key;
    const e = typing.engine;
    const wpm = Math.round(e.wpm() * 10) / 10;
    const acc = Math.round(e.accuracy() * 10) / 10;
    const humans = room.players.length;
    const bonus = Math.max(0, (humans - me.place + 1) * 100);
    if (me.place === 1) sfx.success();
    void progress
      .game({
        game: 'live-race',
        score: Math.round(wpm * (acc / 100) * 10 + bonus),
        wpm,
        accuracy: acc,
        level: me.place,
        placement: me.place,
        durationSec: Math.max(1, Math.round(e.elapsedMs() / 100) / 10),
        keyStats: e.keyStats,
      })
      .catch(() => {});
  }, [room, me?.place, typing.engine]);

  const racers: Racer[] = useMemo(
    () =>
      (room?.players ?? []).map((p) => ({
        id: p.id,
        name: p.id === you ? `${p.name} (you)` : p.name,
        avatar: p.avatar,
        color: p.color,
        progress: room && room.text.length ? (p.id === you ? typing.engine.pos : p.progress) / room.text.length : 0,
        wpm: p.id === you && status === 'racing' ? typing.engine.wpm() : p.wpm,
        isYou: p.id === you,
        isBot: p.isBot,
        place: p.place,
        connected: p.connected,
      })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [room, you, typing.version],
  );

  const leave = useCallback(() => {
    socket?.emit('race:leave');
    setRoom(null);
  }, [socket, setRoom]);

  const copyCode = () => {
    if (!room?.code) return;
    void navigator.clipboard?.writeText(room.code);
    toast.success('Room code copied', 'Share it with your friends!');
  };

  const isHost = room?.hostId === you;

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <Seo title="Live Typing Race — Multiplayer" description="Race other typists in real time. Quick match against players worldwide or create a private room for your friends." path="/race" />
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Live Race</h1>
          <p className="text-muted">Real-time multiplayer typing races.</p>
        </div>
        <span className={cn('inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold', connected ? 'bg-good/15 text-good' : 'bg-warn/15 text-warn')}>
          <span className={cn('h-2 w-2 rounded-full', connected ? 'bg-good' : 'animate-pulse bg-warn')} />
          {connected ? 'Connected' : 'Connecting…'}
        </span>
      </div>

      {!room && (
        <div className="grid gap-5 md:grid-cols-3">
          <button className="card group p-6 text-left transition-all hover:-translate-y-1 hover:border-accent/50 disabled:opacity-50" disabled={!connected} onClick={() => socket?.emit('race:quick')}>
            <Zap className="mb-3 h-8 w-8 text-accent" />
            <h2 className="text-lg font-bold">Quick race</h2>
            <p className="text-sm text-muted">Get matched with other players instantly. Bots fill empty seats so you never wait long.</p>
          </button>
          <button className="card group p-6 text-left transition-all hover:-translate-y-1 hover:border-accent/50 disabled:opacity-50" disabled={!connected} onClick={() => socket?.emit('race:create')}>
            <Lock className="mb-3 h-8 w-8 text-accent-2" />
            <h2 className="text-lg font-bold">Private room</h2>
            <p className="text-sm text-muted">Create a room and share the 5-letter code with friends. You control when the race starts.</p>
          </button>
          <form
            className="card p-6"
            onSubmit={(e) => {
              e.preventDefault();
              if (code.trim()) socket?.emit('race:join', { code });
            }}
          >
            <Users className="mb-3 h-8 w-8 text-warn" />
            <h2 className="text-lg font-bold">Join with code</h2>
            <div className="mt-3 flex gap-2">
              <input className="input font-mono uppercase tracking-widest" maxLength={5} value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="ABCDE" aria-label="Room code" />
              <button className="btn btn-primary" disabled={!connected || code.length < 5}>
                Join
              </button>
            </div>
          </form>
          {!connected && (
            <p className="text-sm text-muted md:col-span-3">
              Connecting to the race server… If you are running locally, make sure the API is running (<code>npm run dev</code>). Free hosting may take ~30s to wake up.
            </p>
          )}
        </div>
      )}

      {room && (
        <div className="relative space-y-5" onClick={capture.focus}>
          <textarea {...capture.inputProps} />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-sm">
              {room.isPrivate ? (
                <button className="inline-flex items-center gap-2 rounded-xl border border-line bg-surface-2 px-3 py-1.5 font-mono font-bold tracking-widest" onClick={copyCode} title="Copy code">
                  {room.code} <Copy className="h-3.5 w-3.5" />
                </button>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-muted">
                  <Globe className="h-4 w-4" /> Public race
                </span>
              )}
              <span className="text-muted">
                {room.players.length}/{room.maxPlayers} racers
              </span>
            </div>
            <div className="flex gap-2">
              {isHost && room.isPrivate && room.status === 'waiting' && (
                <>
                  <button className="btn btn-ghost btn-sm" onClick={() => socket?.emit('race:add-bot')} disabled={room.players.length >= room.maxPlayers}>
                    <Bot className="h-4 w-4" /> Add bot
                  </button>
                  <button className="btn btn-primary btn-sm" onClick={() => socket?.emit('race:start')}>
                    <Play className="h-4 w-4" /> Start race
                  </button>
                </>
              )}
              <button className="btn btn-ghost btn-sm" onClick={leave}>
                <DoorOpen className="h-4 w-4" /> Leave
              </button>
            </div>
          </div>

          <RaceTrack racers={racers} moving={room.status === 'racing'} />

          <div className="relative">
            <div className="card p-5" style={{ fontSize: FONT_SIZES[fontSize] }}>
              <StreamText engine={typing.engine} version={typing.version} dim={room.status !== 'racing' && room.status !== 'finished'} />
            </div>
            {room.status === 'waiting' && (
              <div className="absolute inset-0 flex items-center justify-center gap-2 font-semibold">
                <Loader2 className="h-5 w-5 animate-spin" />
                {room.isPrivate ? (isHost ? 'Invite friends with the code, then start the race.' : 'Waiting for the host to start…') : 'Finding opponents…'}
              </div>
            )}
            {room.status === 'countdown' && countdown !== null && (
              <div className="absolute inset-0 flex items-center justify-center">
                <span className="font-mono text-7xl font-extrabold text-accent drop-shadow-lg">{countdown || 'GO!'}</span>
              </div>
            )}
            {room.status === 'racing' && !capture.focused && !me?.finished && (
              <div className="absolute inset-0 flex items-center justify-center rounded-2xl bg-black/40 font-semibold text-white">Click to focus</div>
            )}
          </div>
          <div className="flex items-center justify-between text-sm text-muted">
            <span>— {room.source}</span>
            {room.status === 'racing' && (
              <span className="font-mono">
                {Math.round(typing.engine.wpm())} wpm · {Math.round(typing.engine.accuracy())}%
              </span>
            )}
          </div>

          {(room.status === 'finished' || me?.finished) && (
            <div className="card animate-pop-in p-6">
              <h2 className="mb-4 text-xl font-bold">{me?.place === 1 ? '🏆 You won!' : me?.place ? `You finished ${PLACE[me.place] ?? me.place}` : 'Race over'}</h2>
              <ol className="mb-5 space-y-2">
                {[...room.players]
                  .sort((a, b) => (a.place ?? 99) - (b.place ?? 99) || b.progress - a.progress)
                  .map((p) => (
                    <li key={p.id} className={cn('flex items-center gap-3 rounded-xl px-3 py-2', p.id === you ? 'bg-accent/10' : 'bg-surface-2')}>
                      <span className="w-10 font-mono font-bold">{p.place ? PLACE[p.place] : 'DNF'}</span>
                      <span>{p.avatar}</span>
                      <span className="flex-1 font-semibold">
                        {p.name} {p.isBot && <span className="text-xs text-muted">BOT</span>}
                      </span>
                      <span className="font-mono">{p.wpm} wpm</span>
                      <span className="w-14 text-right font-mono text-muted">{p.accuracy}%</span>
                    </li>
                  ))}
              </ol>
              <div className="flex flex-wrap gap-2">
                {room.isPrivate && isHost && room.status === 'finished' ? (
                  <button className="btn btn-primary" onClick={() => socket?.emit('race:again')}>
                    <Play className="h-4 w-4" /> Rematch
                  </button>
                ) : (
                  <button className="btn btn-primary" onClick={() => socket?.emit('race:quick')}>
                    <Zap className="h-4 w-4" /> Race again
                  </button>
                )}
                <button className="btn btn-ghost" onClick={leave}>
                  Back to lobby
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
