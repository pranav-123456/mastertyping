import type { KeyStats } from '@shared';

/**
 * Character-stream engine used by lessons and races: the cursor only advances on the
 * correct key, so every mistake must be fixed immediately (great for building accuracy).
 */
export class StreamEngine {
  text: string;
  pos = 0;
  errorsAt = new Set<number>();
  wrongNow = false;
  keystrokes = 0;
  correctKeys = 0;
  status: 'idle' | 'running' | 'finished' = 'idle';
  startedAt = 0;
  endedAt = 0;
  keyStats: KeyStats = {};
  lastError = 0;

  constructor(text: string) {
    this.text = text;
  }

  get expected(): string {
    return this.text[this.pos] ?? '';
  }

  type(ch: string): { ok: boolean; finished: boolean } {
    if (this.status === 'finished') return { ok: false, finished: true };
    const now = performance.now();
    if (this.status === 'idle') {
      this.status = 'running';
      this.startedAt = now;
    }
    const expected = this.expected;
    const ok = ch === expected || (expected === '\n' && ch === ' ');
    this.keystrokes++;
    const k = expected.toLowerCase();
    if (k && k !== ' ') {
      const s = (this.keyStats[k] ??= { hits: 0, misses: 0 });
      if (ok) s.hits++;
      else s.misses++;
    }
    if (ok) {
      this.correctKeys++;
      this.pos++;
      this.wrongNow = false;
      if (this.pos >= this.text.length) {
        this.status = 'finished';
        this.endedAt = now;
        return { ok, finished: true };
      }
    } else {
      this.errorsAt.add(this.pos);
      this.wrongNow = true;
      this.lastError = now;
    }
    return { ok, finished: false };
  }

  elapsedMs(now = performance.now()) {
    if (this.status === 'idle') return 0;
    return (this.status === 'finished' ? this.endedAt : now) - this.startedAt;
  }

  wpm(now = performance.now()) {
    const min = this.elapsedMs(now) / 60000;
    if (min < 0.01) return 0;
    return this.pos / 5 / min;
  }

  accuracy() {
    return this.keystrokes ? (this.correctKeys / this.keystrokes) * 100 : 100;
  }

  progress() {
    return this.text.length ? this.pos / this.text.length : 0;
  }

  /** index of the word the cursor is in */
  wordIndex(): number {
    let n = 0;
    for (let i = 0; i < this.pos; i++) if (this.text[i] === ' ') n++;
    return n;
  }
}
