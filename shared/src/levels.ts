/** XP needed to go from `level` to `level + 1` */
export function xpForLevelStep(level: number): number {
  return 100 + 25 * (level - 1);
}

/** Total XP needed to reach `level` from zero */
export function totalXpForLevel(level: number): number {
  const n = Math.max(0, level - 1);
  return 100 * n + (25 * n * (n - 1)) / 2;
}

export interface LevelInfo {
  level: number;
  xpIntoLevel: number;
  xpForNext: number;
  progress: number;
  title: string;
}

export function levelFromXp(xp: number): LevelInfo {
  let level = 1;
  const safeXp = Math.max(0, Math.floor(xp));
  while (level < 999 && totalXpForLevel(level + 1) <= safeXp) level++;
  const base = totalXpForLevel(level);
  const step = xpForLevelStep(level);
  const into = safeXp - base;
  return { level, xpIntoLevel: into, xpForNext: step, progress: into / step, title: levelTitle(level) };
}

const TITLES: [number, string][] = [
  [100, 'Mythic Typist'],
  [75, 'Keyboard Legend'],
  [50, 'Grand Virtuoso'],
  [40, 'Virtuoso'],
  [30, 'Expert'],
  [20, 'Pro'],
  [10, 'Typist'],
  [5, 'Apprentice'],
  [1, 'Rookie'],
];

export function levelTitle(level: number): string {
  for (const [min, title] of TITLES) if (level >= min) return title;
  return 'Rookie';
}
