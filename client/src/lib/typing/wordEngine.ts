import type { KeyStats } from '@shared';

export interface SecondSample {
  second: number;
  wpm: number;
  raw: number;
  errors: number;
}

export interface WordTestResult {
  wpm: number;
  rawWpm: number;
  accuracy: number;
  consistency: number;
  /** characters that count toward WPM (correct words + spaces) */
  wpmChars: number;
  correctLetters: number;
  incorrectChars: number;
  extraChars: number;
  missedChars: number;
  durationSec: number;
  samples: SecondSample[];
  keyStats: KeyStats;
  wordsTyped: number;
}

interface KeyEvent {
  t: number;
  ok: boolean;
}

const MAX_EXTRA = 12;

/** Kogasa consistency: 100 = perfectly even pace. */
export function consistencyOf(values: number[]): number {
  const v = values.filter((x) => Number.isFinite(x));
  if (v.length < 2) return 100;
  const mean = v.reduce((a, b) => a + b, 0) / v.length;
  if (mean <= 0) return 0;
  const sd = Math.sqrt(v.reduce((a, b) => a + (b - mean) ** 2, 0) / v.length);
  const cov = sd / mean;
  return Math.max(0, Math.min(100, 100 * (1 - Math.tanh(cov + cov ** 3 / 3 + cov ** 5 / 5))));
}

/**
 * Word-based typing engine (space moves to the next word, mistakes stay visible).
 * Mutable for speed; the React hook re-renders on a version counter.
 */
export class WordEngine {
  words: string[];
  typed: string[] = [''];
  index = 0;
  status: 'idle' | 'running' | 'finished' = 'idle';
  startedAt = 0;
  endedAt = 0;
  keystrokes = 0;
  correctKeys = 0;
  events: KeyEvent[] = [];
  keyStats: KeyStats = {};
  lastError = 0;

  constructor(words: string[]) {
    this.words = words;
  }

  private stat(ch: string, ok: boolean) {
    const k = ch.toLowerCase();
    const s = (this.keyStats[k] ??= { hits: 0, misses: 0 });
    if (ok) s.hits++;
    else s.misses++;
  }

  private record(ok: boolean, expected: string | undefined) {
    const now = performance.now();
    if (this.status === 'idle') {
      this.status = 'running';
      this.startedAt = now;
    }
    this.keystrokes++;
    if (ok) this.correctKeys++;
    else this.lastError = now;
    this.events.push({ t: now - this.startedAt, ok });
    if (expected && expected !== ' ') this.stat(expected, ok);
  }

  get current(): string {
    return this.words[this.index] ?? '';
  }

  /** returns false when the key was rejected */
  type(ch: string): { ok: boolean; finished: boolean } {
    if (this.status === 'finished') return { ok: false, finished: true };
    if (ch === ' ' || ch === '\n') return this.space();
    const word = this.current;
    const t = this.typed[this.index] ?? '';
    if (t.length >= word.length + MAX_EXTRA) return { ok: false, finished: false };
    const expected = word[t.length];
    const ok = expected === ch;
    this.record(ok, expected ?? ch);
    this.typed[this.index] = t + ch;
    // Finish instantly when the last word is typed correctly.
    if (this.index === this.words.length - 1 && this.typed[this.index] === word) {
      this.finish();
      return { ok, finished: true };
    }
    return { ok, finished: false };
  }

  private space(): { ok: boolean; finished: boolean } {
    const t = this.typed[this.index] ?? '';
    if (t.length === 0) return { ok: false, finished: false }; // ignore leading spaces
    const ok = t === this.current;
    this.record(ok, ' ');
    if (this.index >= this.words.length - 1) {
      this.finish();
      return { ok, finished: true };
    }
    this.index++;
    this.typed[this.index] = '';
    return { ok, finished: false };
  }

  backspace(wholeWord: boolean) {
    if (this.status !== 'running') return;
    const t = this.typed[this.index] ?? '';
    if (t.length > 0) {
      this.typed[this.index] = wholeWord ? '' : t.slice(0, -1);
      return;
    }
    // Allow going back into the previous word only if it contains a mistake.
    if (this.index > 0 && this.typed[this.index - 1] !== this.words[this.index - 1]) {
      this.typed.pop();
      this.index--;
      if (wholeWord) this.typed[this.index] = '';
    }
  }

  appendWords(more: string[]) {
    this.words = this.words.concat(more);
  }

  finish() {
    if (this.status === 'finished') return;
    if (this.status === 'idle') this.startedAt = performance.now();
    this.status = 'finished';
    this.endedAt = performance.now();
  }

  elapsedMs(now = performance.now()): number {
    if (this.status === 'idle') return 0;
    return (this.status === 'finished' ? this.endedAt : now) - this.startedAt;
  }

  /** Quick live WPM (correct keystrokes based) */
  liveWpm(now = performance.now()): number {
    const min = this.elapsedMs(now) / 60000;
    if (min <= 0.02) return 0;
    return Math.round(this.correctKeys / 5 / min);
  }

  liveAccuracy(): number {
    return this.keystrokes ? Math.round((this.correctKeys / this.keystrokes) * 100) : 100;
  }

  result(forcedDurationSec?: number): WordTestResult {
    const durationMs = forcedDurationSec ? forcedDurationSec * 1000 : this.elapsedMs();
    const durationSec = Math.max(0.5, durationMs / 1000);
    const lastIdx = (this.typed[this.index] ?? '').length > 0 ? this.index : this.index - 1;
    let wpmChars = 0;
    let correct = 0;
    let incorrect = 0;
    let extra = 0;
    let missed = 0;
    let wordsTyped = 0;
    for (let i = 0; i <= lastIdx; i++) {
      const w = this.words[i];
      const t = this.typed[i] ?? '';
      const isLast = i === lastIdx;
      for (let j = 0; j < Math.max(w.length, t.length); j++) {
        if (j < t.length && j < w.length) {
          if (t[j] === w[j]) correct++;
          else incorrect++;
        } else if (j >= w.length) extra++;
        else if (!isLast) missed++;
      }
      if (t === w) {
        wpmChars += w.length + (isLast ? 0 : 1);
        wordsTyped++;
      } else if (isLast && w.startsWith(t)) wpmChars += t.length;
    }
    const min = durationSec / 60;
    const allTyped = this.typed.slice(0, lastIdx + 1).reduce((a, t) => a + t.length, 0) + Math.max(0, lastIdx);

    // per-second samples
    const secs = Math.max(1, Math.ceil(durationSec));
    const samples: SecondSample[] = [];
    let ei = 0;
    let cumCorrect = 0;
    for (let s = 1; s <= secs; s++) {
      let keys = 0;
      let errs = 0;
      const end = Math.min(s, durationSec) * 1000;
      while (ei < this.events.length && this.events[ei].t <= end) {
        keys++;
        if (this.events[ei].ok) cumCorrect++;
        else errs++;
        ei++;
      }
      const secLen = Math.min(1, durationSec - (s - 1));
      samples.push({
        second: s,
        wpm: Math.round(cumCorrect / 5 / (Math.min(s, durationSec) / 60)),
        raw: Math.round(keys / 5 / (secLen / 60)),
        errors: errs,
      });
    }
    return {
      wpm: round2(wpmChars / 5 / min),
      rawWpm: round2(allTyped / 5 / min),
      accuracy: round2(this.keystrokes ? (this.correctKeys / this.keystrokes) * 100 : 0),
      consistency: round2(consistencyOf(samples.map((x) => x.raw))),
      wpmChars,
      correctLetters: correct,
      incorrectChars: incorrect,
      extraChars: extra,
      missedChars: missed,
      durationSec: round2(durationSec),
      samples,
      keyStats: this.keyStats,
      wordsTyped,
    };
  }
}

function round2(n: number) {
  return Math.round(n * 100) / 100;
}
