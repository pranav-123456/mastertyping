import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AtSign, Clock, Hash, Quote as QuoteIcon, RotateCcw, Type, Wrench } from 'lucide-react';
import { validateTestResult, type Quote, type TestMode, type TestResultInput } from '@shared';
import { TypingArea } from '@/components/typing/TypingArea';
import { ResultsView } from '@/components/typing/ResultsView';
import { Seo } from '@/components/Seo';
import { useKeyCapture } from '@/hooks/useKeyCapture';
import { useWordTest } from '@/hooks/useWordTest';
import { progress, type RecordedOutcome } from '@/lib/progress';
import { generateWords, randomQuote } from '@/lib/textgen';
import type { WordTestResult } from '@/lib/typing/wordEngine';
import { useSettings, type TestModeSetting } from '@/store/settings';
import { cn } from '@/lib/format';

const TIMES = [15, 30, 60, 120];
const WORD_COUNTS = [10, 25, 50, 100];
const QUOTE_LENGTHS = ['short', 'medium', 'long', 'any'] as const;

export function buildTestInput(mode: TestMode, modeValue: number, r: WordTestResult, punctuation: boolean, numbers: boolean): TestResultInput {
  return {
    mode,
    modeValue,
    wpm: r.wpm,
    rawWpm: r.rawWpm,
    accuracy: r.accuracy,
    consistency: r.consistency,
    correctChars: r.wpmChars,
    incorrectChars: r.incorrectChars,
    extraChars: r.extraChars,
    missedChars: r.missedChars,
    durationSec: r.durationSec,
    punctuation,
    numbers,
    keyStats: r.keyStats,
  };
}

function ConfigBar() {
  const s = useSettings();
  const [customOpen, setCustomOpen] = useState(false);
  const [draft, setDraft] = useState(s.customText);
  const modes: { id: TestModeSetting; label: string; icon: React.ReactNode }[] = [
    { id: 'time', label: 'time', icon: <Clock className="h-3.5 w-3.5" /> },
    { id: 'words', label: 'words', icon: <Type className="h-3.5 w-3.5" /> },
    { id: 'quote', label: 'quote', icon: <QuoteIcon className="h-3.5 w-3.5" /> },
    { id: 'custom', label: 'custom', icon: <Wrench className="h-3.5 w-3.5" /> },
  ];
  const canPunct = s.mode === 'time' || s.mode === 'words';
  return (
    <div className="mx-auto w-fit max-w-full">
      <div className="card flex flex-wrap items-center justify-center gap-1 px-2 py-1.5 text-sm">
        {canPunct && (
          <>
            <button className="chip" data-active={s.punctuation} onClick={() => s.set({ punctuation: !s.punctuation })}>
              <AtSign className="h-3.5 w-3.5" /> punctuation
            </button>
            <button className="chip" data-active={s.numbers} onClick={() => s.set({ numbers: !s.numbers })}>
              <Hash className="h-3.5 w-3.5" /> numbers
            </button>
            <span className="mx-1 h-5 w-px bg-line" />
          </>
        )}
        {modes.map((m) => (
          <button key={m.id} className="chip" data-active={s.mode === m.id} onClick={() => s.set({ mode: m.id })}>
            {m.icon} {m.label}
          </button>
        ))}
        <span className="mx-1 h-5 w-px bg-line" />
        {s.mode === 'time' &&
          TIMES.map((t) => (
            <button key={t} className="chip" data-active={s.time === t} onClick={() => s.set({ time: t })}>
              {t}
            </button>
          ))}
        {s.mode === 'words' &&
          WORD_COUNTS.map((w) => (
            <button key={w} className="chip" data-active={s.words === w} onClick={() => s.set({ words: w })}>
              {w}
            </button>
          ))}
        {s.mode === 'quote' &&
          QUOTE_LENGTHS.map((q) => (
            <button key={q} className="chip" data-active={s.quoteLength === q} onClick={() => s.set({ quoteLength: q })}>
              {q}
            </button>
          ))}
        {s.mode === 'custom' && (
          <button className="chip" data-active onClick={() => setCustomOpen((v) => !v)}>
            edit text
          </button>
        )}
      </div>
      {s.mode === 'custom' && customOpen && (
        <div className="card mt-3 space-y-3 p-4">
          <textarea className="input h-32 font-mono text-sm" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Paste or type the text you want to practise…" />
          <div className="flex justify-end gap-2">
            <button className="btn btn-ghost btn-sm" onClick={() => setCustomOpen(false)}>
              Cancel
            </button>
            <button
              className="btn btn-primary btn-sm"
              onClick={() => {
                const clean = draft.replace(/\s+/g, ' ').trim().slice(0, 5000);
                if (clean) s.set({ customText: clean });
                setCustomOpen(false);
              }}
            >
              Use this text
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function Runner() {
  const s = useSettings();
  const [result, setResult] = useState<WordTestResult | null>(null);
  const [outcome, setOutcome] = useState<RecordedOutcome | null>(null);
  const [saving, setSaving] = useState(false);
  const [invalid, setInvalid] = useState<string | null>(null);
  const [caps, setCaps] = useState(false);
  const quoteRef = useRef<Quote | null>(null);
  const lastWords = useRef<string[]>([]);
  const repeatNext = useRef(false);

  const makeWords = useCallback(() => {
    if (repeatNext.current && lastWords.current.length) {
      repeatNext.current = false;
      return [...lastWords.current];
    }
    let words: string[];
    if (s.mode === 'time') words = generateWords({ count: 120, punctuation: s.punctuation, numbers: s.numbers });
    else if (s.mode === 'words') words = generateWords({ count: s.words, punctuation: s.punctuation, numbers: s.numbers });
    else if (s.mode === 'quote') {
      quoteRef.current = randomQuote(s.quoteLength);
      words = quoteRef.current.text.split(' ');
    } else words = s.customText.split(/\s+/).filter(Boolean);
    if (!words.length) words = ['type', 'something'];
    lastWords.current = words;
    return words;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const moreWords = useCallback(() => generateWords({ count: 60, punctuation: s.punctuation, numbers: s.numbers }), [s.punctuation, s.numbers]);

  const onFinish = useCallback(
    (r: WordTestResult) => {
      setResult(r);
      const mode: TestMode = s.mode;
      const modeValue = s.mode === 'time' ? s.time : s.mode === 'words' ? s.words : 0;
      const input = buildTestInput(mode, modeValue, r, s.punctuation, s.numbers);
      const check = validateTestResult(input);
      if (!check.ok) {
        setInvalid(`Result not saved — ${check.reason?.toLowerCase()}.`);
        return;
      }
      setSaving(true);
      progress
        .test(input)
        .then(setOutcome)
        .catch(() => {})
        .finally(() => setSaving(false));
    },
    [s.mode, s.time, s.words, s.punctuation, s.numbers],
  );

  const test = useWordTest({
    makeWords,
    timeLimit: s.mode === 'time' ? s.time : undefined,
    moreWords: s.mode === 'time' ? moreWords : undefined,
    onFinish,
  });

  const restart = useCallback(
    (repeat = false) => {
      repeatNext.current = repeat;
      setResult(null);
      setOutcome(null);
      setInvalid(null);
      test.restart();
    },
    [test],
  );

  const capture = useKeyCapture(
    {
      onChar: test.onChar,
      onBackspace: test.onBackspace,
      onTab: () => restart(),
      onEscape: () => restart(),
      onCapsLock: setCaps,
    },
    { enabled: !result },
  );

  // Results screen shortcuts
  useEffect(() => {
    if (!result) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Tab') {
        e.preventDefault();
        restart();
        setTimeout(capture.focus, 0);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [result, restart, capture.focus]);

  const e = test.engine;
  const elapsed = e.elapsedMs(test.now) / 1000;
  const progressLabel =
    s.mode === 'time' ? Math.max(0, Math.ceil(s.time - elapsed)) : `${Math.min(e.index + (e.status === 'finished' ? 1 : 0), e.words.length)}/${e.words.length}`;
  const label = s.mode === 'time' ? `time ${s.time}s` : s.mode === 'words' ? `words ${s.words}` : s.mode;

  if (result) {
    return (
      <div className="relative">
        <textarea {...capture.inputProps} />
        <ResultsView
        result={result}
        label={label}
        outcome={outcome}
        saving={saving}
        invalidReason={invalid}
        onNext={() => {
          restart();
          setTimeout(capture.focus, 0);
        }}
        onRepeat={
          s.mode !== 'time'
            ? () => {
                restart(true);
                setTimeout(capture.focus, 0);
              }
            : undefined
        }
        />
      </div>
    );
  }

  return (
    <div className="relative space-y-6">
      <textarea {...capture.inputProps} />
      <div className="flex h-8 items-end justify-between px-1 font-mono text-2xl font-semibold text-accent">
        <div className={cn('transition-opacity', e.status === 'idle' && 'opacity-0')}>
          {progressLabel}
          {s.liveWpm && <span className="ml-5 text-lg text-muted">{e.liveWpm(test.now)} wpm</span>}
          {s.liveAccuracy && <span className="ml-4 text-lg text-muted">{e.liveAccuracy()}%</span>}
        </div>
        {caps && <div className="rounded-md bg-warn/15 px-2 py-0.5 font-sans text-xs font-bold text-warn">CAPS LOCK</div>}
      </div>
      <TypingArea engine={e} version={test.version} focused={capture.focused} onFocusRequest={capture.focus} />
      <div className="flex flex-col items-center gap-3">
        <button className="btn btn-ghost btn-sm" onClick={() => { restart(); setTimeout(capture.focus, 0); }} title="Restart (Tab)">
          <RotateCcw className="h-4 w-4" /> Restart
        </button>
        {s.mode === 'quote' && quoteRef.current && <div className="text-sm text-muted">— {quoteRef.current.source}</div>}
        <p className="text-xs text-muted">
          <span className="kbd">Tab</span> restart · <span className="kbd">Esc</span> reset · <span className="kbd">Ctrl</span>+<span className="kbd">⌫</span> delete word
        </p>
      </div>
    </div>
  );
}

export default function TestPage() {
  const s = useSettings();
  const key = useMemo(
    () => [s.mode, s.time, s.words, s.punctuation, s.numbers, s.quoteLength, s.customText].join('|'),
    [s.mode, s.time, s.words, s.punctuation, s.numbers, s.quoteLength, s.customText],
  );
  return (
    <div className="mx-auto max-w-5xl space-y-10 px-4 py-8 sm:py-12">
      <Seo title="Typing Speed Test" description="Take a free typing speed test. Measure your WPM, accuracy and consistency in 15, 30, 60 or 120 seconds — with punctuation, numbers, quotes or your own text." path="/test" />
      <ConfigBar />
      <Runner key={key} />
    </div>
  );
}
