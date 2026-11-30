import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { playError, playKey } from '@/lib/sound';
import { WordEngine, type WordTestResult } from '@/lib/typing/wordEngine';

interface Options {
  makeWords: () => string[];
  /** seconds — time mode */
  timeLimit?: number;
  /** generate more words when running low (time mode) */
  moreWords?: () => string[];
  onFinish: (result: WordTestResult, engine: WordEngine) => void;
}

export function useWordTest({ makeWords, timeLimit, moreWords, onFinish }: Options) {
  const [engine, setEngine] = useState(() => new WordEngine(makeWords()));
  const [version, bump] = useReducer((x: number) => x + 1, 0);
  const [now, setNow] = useState(() => performance.now());
  const finishRef = useRef(onFinish);
  finishRef.current = onFinish;
  const done = useRef(false);

  const finalize = useCallback(
    (e: WordEngine) => {
      if (done.current) return;
      done.current = true;
      e.finish();
      bump();
      finishRef.current(e.result(timeLimit), e);
    },
    [timeLimit],
  );

  useEffect(() => {
    if (engine.status !== 'running') return;
    const id = window.setInterval(() => {
      const t = performance.now();
      setNow(t);
      if (timeLimit && engine.elapsedMs(t) >= timeLimit * 1000) finalize(engine);
    }, 100);
    return () => window.clearInterval(id);
  }, [engine, engine.status, timeLimit, finalize]);

  const onChar = useCallback(
    (c: string) => {
      if (engine.status === 'finished') return;
      const r = engine.type(c);
      if (r.ok || c === ' ') playKey(c === ' ');
      if (!r.ok && c !== ' ') playError();
      if (moreWords && engine.words.length - engine.index < 40) engine.appendWords(moreWords());
      bump();
      if (r.finished) finalize(engine);
    },
    [engine, moreWords, finalize],
  );

  const onBackspace = useCallback(
    (whole: boolean) => {
      engine.backspace(whole);
      bump();
    },
    [engine],
  );

  const restart = useCallback(
    (words?: string[]) => {
      done.current = false;
      setEngine(new WordEngine(words ?? makeWords()));
      setNow(performance.now());
    },
    [makeWords],
  );

  return { engine, version, now, onChar, onBackspace, restart };
}
