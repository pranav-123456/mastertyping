import { mulberry32, pick, QUOTES, type LessonDef, type Quote } from '@shared';
import { TOP_100, TOP_500, WORDS, wordsWithLetters } from '@/data/words';

type Rand = () => number;

const PUNCT_END = ['.', '.', '.', ',', ',', '!', '?', ';', ':'];

function maybeNumber(rand: Rand): string {
  const n = Math.floor(rand() * (rand() < 0.5 ? 100 : 10000));
  return String(n);
}

export interface WordGenOptions {
  count: number;
  punctuation?: boolean;
  numbers?: boolean;
  pool?: string[];
  rand?: Rand;
}

/** Generates a list of words for word/time tests, optionally with punctuation & numbers. */
export function generateWords({ count, punctuation, numbers, pool = TOP_500, rand = Math.random }: WordGenOptions): string[] {
  const out: string[] = [];
  let capitalizeNext = !!punctuation;
  let prev = '';
  for (let i = 0; i < count; i++) {
    let w: string;
    if (numbers && rand() < 0.12) w = maybeNumber(rand);
    else {
      do w = pick(pool, rand);
      while (w === prev && pool.length > 1);
    }
    prev = w;
    if (punctuation) {
      if (capitalizeNext && /[a-z]/.test(w[0])) w = w[0].toUpperCase() + w.slice(1);
      capitalizeNext = false;
      const r = rand();
      if (r < 0.1) {
        const p = pick(PUNCT_END, rand);
        w += p;
        if ('.!?'.includes(p)) capitalizeNext = true;
      } else if (r < 0.13) w = `"${w}"`;
      else if (r < 0.15) w = `(${w})`;
      else if (r < 0.17 && w.length > 3) w = `${w}'s`;
      else if (r < 0.19) w = `${w}-${pick(pool, rand)}`;
    }
    out.push(w);
  }
  if (punctuation && out.length && !/[.!?]$/.test(out[out.length - 1])) out[out.length - 1] += '.';
  return out;
}

export function randomQuote(length?: 'short' | 'medium' | 'long' | 'any', rand: Rand = Math.random): Quote {
  const pool =
    length && length !== 'any'
      ? QUOTES.filter((q) => {
          const n = q.text.split(' ').length;
          return length === 'short' ? n < 22 : length === 'medium' ? n >= 22 && n < 32 : n >= 32;
        })
      : QUOTES;
  return pick(pool.length ? pool : QUOTES, rand);
}

/** Same passage for every player on a given day. */
export function dailyChallenge(dateKey: string): { words: string[]; seed: number } {
  const seed = Number(dateKey.replaceAll('-', ''));
  const rand = mulberry32(seed * 7919);
  return { words: generateWords({ count: 40, punctuation: true, numbers: false, rand }), seed };
}

/** Game word pools by difficulty */
export function gameWords(difficulty: 'easy' | 'medium' | 'hard' | 'insane'): string[] {
  const [min, max] = { easy: [2, 4], medium: [3, 7], hard: [5, 10], insane: [7, 14] }[difficulty];
  return WORDS.filter((w) => w.length >= min && w.length <= max);
}

export function randomWord(pool: string[], avoidFirstLetters: Set<string> = new Set(), rand: Rand = Math.random): string {
  for (let i = 0; i < 25; i++) {
    const w = pick(pool, rand);
    if (!avoidFirstLetters.has(w[0])) return w;
  }
  return pick(pool, rand);
}

// ---------------- Lesson drills ----------------

function pseudoWord(keys: string[], rand: Rand, min = 2, max = 5): string {
  const len = min + Math.floor(rand() * (max - min + 1));
  let s = '';
  for (let i = 0; i < len; i++) s += pick(keys, rand);
  return s;
}

const SENTENCES = [
  'The quick brown fox jumps over the lazy dog.',
  'Practice makes progress, not perfection.',
  'Keep your eyes on the screen and trust your fingers.',
  'Every great typist started exactly where you are now.',
  'Slow and steady wins the race, then speed follows.',
  'Rest your fingers on the home row before each line.',
  'Jack quietly moved up front and seized the big ball of wax.',
  'Pack my box with five dozen liquor jugs.',
  'Sphinx of black quartz, judge my vow.',
  'How vexingly quick daft zebras jump!',
];

function lettersOnly(keys: string) {
  return [...keys].filter((c) => /[a-z;,./]/.test(c));
}

export function generateLessonText(lesson: LessonDef, seed = Date.now()): string {
  const rand = mulberry32(seed);
  const parts: string[] = [];
  switch (lesson.kind) {
    case 'keys': {
      const all = lettersOnly(lesson.keys);
      const fresh = lesson.newKeys ? [...lesson.newKeys] : all;
      // 1) repetition of the new keys
      for (const k of fresh) parts.push(k.repeat(3), (k + fresh[(fresh.indexOf(k) + 1) % fresh.length]).repeat(2));
      // 2) pseudo-words emphasising the new keys
      for (let i = 0; i < 10; i++) {
        const w = pseudoWord(rand() < 0.6 ? [...fresh, ...fresh, ...all] : all, rand, 2, 5);
        parts.push(w);
      }
      // 3) real words if the key set allows any
      const real = wordsWithLetters(lesson.keys).filter((w) => fresh.some((k) => w.includes(k)));
      for (let i = 0; i < Math.min(12, real.length * 2); i++) parts.push(pick(real, rand));
      while (parts.join(' ').length < 160) parts.push(pseudoWord(all, rand, 3, 5));
      break;
    }
    case 'words': {
      const real = wordsWithLetters(lesson.keys);
      const pool = real.length >= 8 ? real : real.concat(Array.from({ length: 10 }, () => pseudoWord(lettersOnly(lesson.keys), rand)));
      while (parts.join(' ').length < 200) parts.push(pick(pool, rand));
      break;
    }
    case 'shift': {
      const caps = [...lesson.newKeys];
      if (caps.length) {
        for (let i = 0; i < 16; i++) {
          const c = pick(caps, rand);
          const candidates = WORDS.filter((w) => w[0] === c.toLowerCase() && w.length > 2);
          const w = candidates.length ? pick(candidates, rand) : c.toLowerCase() + pseudoWord(lettersOnly('asdfjkl'), rand);
          parts.push(c + w.slice(1));
        }
      } else {
        const picks = new Set<string>();
        while (picks.size < 4) picks.add(pick(SENTENCES, rand));
        parts.push(...picks);
      }
      break;
    }
    case 'numbers': {
      const digits = [...lesson.keys];
      for (let i = 0; i < 16; i++) {
        if (rand() < 0.35) parts.push(pick(TOP_100, rand));
        else parts.push(Array.from({ length: 2 + Math.floor(rand() * 3) }, () => pick(digits, rand)).join(''));
      }
      break;
    }
    case 'symbols': {
      const sym = [...lesson.keys];
      const wrap: Record<string, string> = { '(': ')', '[': ']', '{': '}', '"': '"', "'": "'" };
      for (let i = 0; i < 16; i++) {
        const w = pick(TOP_100, rand);
        const s = pick(sym, rand);
        if (wrap[s]) parts.push(`${s}${w}${wrap[s]}`);
        else if (s === '-') parts.push(`${w}-${pick(TOP_100, rand)}`);
        else if (s === '@') parts.push(`${w}@${pick(TOP_100, rand)}.com`);
        else if (s === '#' || s === '$' || s === '%') parts.push(s === '%' ? `${Math.floor(rand() * 100)}%` : `${s}${Math.floor(rand() * 1000)}`);
        else parts.push(`${w}${s}`);
      }
      break;
    }
    case 'speed': {
      if (lesson.id === 'speed-1') while (parts.join(' ').length < 220) parts.push(pick(TOP_100, rand));
      else if (lesson.id === 'speed-2') while (parts.join(' ').length < 240) parts.push(pick(TOP_500, rand));
      else if (lesson.id === 'speed-3') {
        const picks = new Set<string>();
        while (picks.size < 3) picks.add(pick(SENTENCES, rand));
        parts.push(...picks);
      } else parts.push(randomQuote('long', rand).text);
      break;
    }
  }
  return parts.join(' ').replace(/\s+/g, ' ').trim();
}
