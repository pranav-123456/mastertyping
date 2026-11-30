export type Finger = 'lp' | 'lr' | 'lm' | 'li' | 'ri' | 'rm' | 'rr' | 'rp' | 'th';

export interface KeyDef {
  id: string;
  label: string;
  shiftLabel?: string;
  width?: number;
  finger: Finger;
  home?: boolean;
}

const k = (id: string, finger: Finger, shiftLabel?: string, extra: Partial<KeyDef> = {}): KeyDef => ({
  id,
  label: id.length === 1 ? id.toUpperCase() : id,
  shiftLabel,
  finger,
  ...extra,
});

export const KEYBOARD_ROWS: KeyDef[][] = [
  [
    k('`', 'lp', '~'),
    k('1', 'lp', '!'),
    k('2', 'lr', '@'),
    k('3', 'lm', '#'),
    k('4', 'li', '$'),
    k('5', 'li', '%'),
    k('6', 'ri', '^'),
    k('7', 'ri', '&'),
    k('8', 'rm', '*'),
    k('9', 'rr', '('),
    k('0', 'rp', ')'),
    k('-', 'rp', '_'),
    k('=', 'rp', '+'),
    { id: 'backspace', label: '⌫', finger: 'rp', width: 2 },
  ],
  [
    { id: 'tab', label: 'Tab', finger: 'lp', width: 1.5 },
    k('q', 'lp'),
    k('w', 'lr'),
    k('e', 'lm'),
    k('r', 'li'),
    k('t', 'li'),
    k('y', 'ri'),
    k('u', 'ri'),
    k('i', 'rm'),
    k('o', 'rr'),
    k('p', 'rp'),
    k('[', 'rp', '{'),
    k(']', 'rp', '}'),
    k('\\', 'rp', '|', { width: 1.5 }),
  ],
  [
    { id: 'caps', label: 'Caps', finger: 'lp', width: 1.8 },
    k('a', 'lp', undefined, { home: true }),
    k('s', 'lr', undefined, { home: true }),
    k('d', 'lm', undefined, { home: true }),
    k('f', 'li', undefined, { home: true }),
    k('g', 'li'),
    k('h', 'ri'),
    k('j', 'ri', undefined, { home: true }),
    k('k', 'rm', undefined, { home: true }),
    k('l', 'rr', undefined, { home: true }),
    k(';', 'rp', ':', { home: true }),
    k("'", 'rp', '"'),
    { id: 'enter', label: 'Enter', finger: 'rp', width: 2.2 },
  ],
  [
    { id: 'lshift', label: 'Shift', finger: 'lp', width: 2.4 },
    k('z', 'lp'),
    k('x', 'lr'),
    k('c', 'lm'),
    k('v', 'li'),
    k('b', 'li'),
    k('n', 'ri'),
    k('m', 'ri'),
    k(',', 'rm', '<'),
    k('.', 'rr', '>'),
    k('/', 'rp', '?'),
    { id: 'rshift', label: 'Shift', finger: 'rp', width: 2.6 },
  ],
  [{ id: 'space', label: '', finger: 'th', width: 7 }],
];

const SHIFTED: Record<string, string> = {};
const FINGER_OF: Record<string, Finger> = {};
for (const row of KEYBOARD_ROWS)
  for (const key of row) {
    FINGER_OF[key.id] = key.finger;
    if (key.shiftLabel) SHIFTED[key.shiftLabel] = key.id;
  }

/** Maps a typed character to the physical key id and whether Shift is needed. */
export function keyForChar(ch: string): { id: string; shift: 'lshift' | 'rshift' | null } | null {
  if (!ch) return null;
  if (ch === ' ') return { id: 'space', shift: null };
  if (ch === '\n') return { id: 'enter', shift: null };
  let id = ch;
  let needsShift = false;
  if (/[A-Z]/.test(ch)) {
    id = ch.toLowerCase();
    needsShift = true;
  } else if (SHIFTED[ch]) {
    id = SHIFTED[ch];
    needsShift = true;
  }
  const finger = FINGER_OF[id];
  if (!finger) return null;
  const shift = needsShift ? (finger.startsWith('l') ? 'rshift' : 'lshift') : null;
  return { id, shift };
}

export const FINGER_NAMES: Record<Finger, string> = {
  lp: 'left pinky',
  lr: 'left ring finger',
  lm: 'left middle finger',
  li: 'left index finger',
  ri: 'right index finger',
  rm: 'right middle finger',
  rr: 'right ring finger',
  rp: 'right pinky',
  th: 'thumb',
};

export const FINGER_COLORS: Record<Finger, string> = {
  lp: '#f472b6',
  lr: '#fb923c',
  lm: '#facc15',
  li: '#4ade80',
  ri: '#22d3ee',
  rm: '#60a5fa',
  rr: '#a78bfa',
  rp: '#f87171',
  th: '#94a3b8',
};

export function fingerFor(ch: string): Finger | null {
  const key = keyForChar(ch);
  return key ? FINGER_OF[key.id] : null;
}
