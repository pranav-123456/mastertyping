import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { playError, playKey } from '@/lib/sound';
import { StreamEngine } from '@/lib/typing/streamEngine';

export function useStreamTyping(text: string, opts: { onFinish?: (e: StreamEngine) => void; onKey?: (ok: boolean, e: StreamEngine) => void; enabled?: boolean } = {}) {
  const [engine, setEngine] = useState(() => new StreamEngine(text));
  const [version, bump] = useReducer((x: number) => x + 1, 0);
  const [now, setNow] = useState(() => performance.now());
  const cb = useRef(opts);
  cb.current = opts;

  useEffect(() => {
    setEngine(new StreamEngine(text));
  }, [text]);

  useEffect(() => {
    if (engine.status !== 'running') return;
    const id = window.setInterval(() => setNow(performance.now()), 200);
    return () => window.clearInterval(id);
  }, [engine, engine.status]);

  const onChar = useCallback(
    (c: string) => {
      if (cb.current.enabled === false || engine.status === 'finished') return;
      const r = engine.type(c);
      if (r.ok) playKey(c === ' ');
      else playError();
      cb.current.onKey?.(r.ok, engine);
      bump();
      if (r.finished) cb.current.onFinish?.(engine);
    },
    [engine],
  );

  const reset = useCallback((t?: string) => {
    setEngine(new StreamEngine(t ?? text));
    setNow(performance.now());
  }, [text]);

  return { engine, version, now, onChar, reset };
}
