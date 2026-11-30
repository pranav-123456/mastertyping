export type LessonKind = 'keys' | 'words' | 'shift' | 'numbers' | 'symbols' | 'speed';

export interface LessonDef {
  id: string;
  section: string;
  title: string;
  description: string;
  /** keys introduced in this lesson */
  newKeys: string;
  /** every key allowed in the drill (cumulative) */
  keys: string;
  kind: LessonKind;
  targetWpm: number;
}

export interface LessonSection {
  id: string;
  title: string;
  description: string;
  color: string;
}

export const LESSON_SECTIONS: LessonSection[] = [
  { id: 'home', title: 'Home Row', description: 'The foundation. Anchor your fingers on ASDF and JKL;.', color: '#7c5cff' },
  { id: 'top', title: 'Top Row', description: 'Reach up to QWERTYUIOP without losing your home position.', color: '#22c55e' },
  { id: 'bottom', title: 'Bottom Row', description: 'Master ZXCVBNM and the comma, period and slash.', color: '#f59e0b' },
  { id: 'shift', title: 'Capitals & Shift', description: 'Use the opposite-hand Shift key for capital letters.', color: '#06b6d4' },
  { id: 'numbers', title: 'Number Row', description: 'Type digits without looking down.', color: '#ec4899' },
  { id: 'symbols', title: 'Punctuation & Symbols', description: 'Quotes, brackets and the symbols programmers love.', color: '#ef4444' },
  { id: 'speed', title: 'Speed Building', description: 'Real words and sentences to push your speed.', color: '#eab308' },
];

const HOME = 'asdfghjkl;';
const TOP = 'qwertyuiop';
const BOTTOM = 'zxcvbnm,./';

function l(
  id: string,
  section: string,
  title: string,
  newKeys: string,
  keys: string,
  kind: LessonKind,
  targetWpm: number,
  description: string,
): LessonDef {
  return { id, section, title, newKeys, keys, kind, targetWpm, description };
}

export const LESSONS: LessonDef[] = [
  l('home-1', 'home', 'F and J', 'fj', 'fj', 'keys', 10, 'Find the bumps on F and J — your index fingers live here.'),
  l('home-2', 'home', 'D and K', 'dk', 'fjdk', 'keys', 12, 'Middle fingers rest on D and K.'),
  l('home-3', 'home', 'S and L', 'sl', 'fjdksl', 'keys', 12, 'Ring fingers take S and L.'),
  l('home-4', 'home', 'A and ;', 'a;', 'fjdksla;', 'keys', 14, 'Pinkies anchor A and the semicolon.'),
  l('home-5', 'home', 'G and H', 'gh', HOME, 'keys', 14, 'Stretch your index fingers inward to G and H.'),
  l('home-6', 'home', 'Home Row Words', '', HOME, 'words', 16, 'Real words using only the home row.'),

  l('top-1', 'top', 'E and I', 'ei', HOME + 'ei', 'keys', 15, 'Middle fingers reach up to E and I.'),
  l('top-2', 'top', 'R and U', 'ru', HOME + 'eiru', 'keys', 16, 'Index fingers reach up to R and U.'),
  l('top-3', 'top', 'T and Y', 'ty', HOME + 'eiruty', 'keys', 16, 'Index fingers stretch diagonally to T and Y.'),
  l('top-4', 'top', 'W and O', 'wo', HOME + 'eirutywo', 'keys', 17, 'Ring fingers reach up to W and O.'),
  l('top-5', 'top', 'Q and P', 'qp', HOME + TOP, 'keys', 17, 'Pinkies reach up to Q and P.'),
  l('top-6', 'top', 'Top Row Words', '', HOME + TOP, 'words', 20, 'Words built from the home and top rows.'),

  l('bottom-1', 'bottom', 'V and M', 'vm', HOME + TOP + 'vm', 'keys', 18, 'Index fingers curl down to V and M.'),
  l('bottom-2', 'bottom', 'C and Comma', 'c,', HOME + TOP + 'vmc,', 'keys', 18, 'Middle fingers drop to C and the comma.'),
  l('bottom-3', 'bottom', 'X and Period', 'x.', HOME + TOP + 'vmc,x.', 'keys', 18, 'Ring fingers drop to X and the period.'),
  l('bottom-4', 'bottom', 'Z and Slash', 'z/', HOME + TOP + 'vmc,x.z/', 'keys', 18, 'Pinkies drop to Z and the slash.'),
  l('bottom-5', 'bottom', 'B and N', 'bn', HOME + TOP + BOTTOM, 'keys', 19, 'Index fingers stretch to B and N.'),
  l('bottom-6', 'bottom', 'All Letters', '', HOME + TOP + BOTTOM, 'words', 22, 'Every letter of the alphabet in real words.'),

  l('shift-1', 'shift', 'Left Shift', 'ABCDEFGQRSTVWXZ', 'all', 'shift', 18, 'Right-hand capitals: hold LEFT Shift with your left pinky.'),
  l('shift-2', 'shift', 'Right Shift', 'HIJKLMNOPUY', 'all', 'shift', 18, 'Left-hand capitals: hold RIGHT Shift with your right pinky.'),
  l('shift-3', 'shift', 'Sentences', '', 'all', 'shift', 22, 'Capitalised sentences with punctuation.'),

  l('numbers-1', 'numbers', '1 2 3 4 5', '12345', '12345', 'numbers', 14, 'Left hand reaches up to the number row.'),
  l('numbers-2', 'numbers', '6 7 8 9 0', '67890', '67890', 'numbers', 14, 'Right hand reaches up to the number row.'),
  l('numbers-3', 'numbers', 'All Numbers', '', '1234567890', 'numbers', 16, 'Mix every digit with words.'),

  l('symbols-1', 'symbols', 'Quotes & Apostrophes', "'\"", "'\"", 'symbols', 16, "Right pinky handles ' and \" (with Shift)."),
  l('symbols-2', 'symbols', '! ? - :', '!?-:', '!?-:', 'symbols', 16, 'Expressive punctuation for real writing.'),
  l('symbols-3', 'symbols', 'Brackets', '()[]{}', '()[]{}', 'symbols', 14, 'Programmers type these all day.'),
  l('symbols-4', 'symbols', '@ # $ % & *', '@#$%&*', '@#$%&*', 'symbols', 12, 'Shifted number-row symbols.'),

  l('speed-1', 'speed', 'Top 100 Words', '', 'all', 'speed', 30, 'The hundred most common English words.'),
  l('speed-2', 'speed', 'Top 500 Words', '', 'all', 'speed', 35, 'Expand your vocabulary at speed.'),
  l('speed-3', 'speed', 'Sentences', '', 'all', 'speed', 38, 'Flowing, natural sentences.'),
  l('speed-4', 'speed', 'Paragraph Sprint', '', 'all', 'speed', 42, 'A full paragraph — keep your rhythm steady.'),
];

export const LESSON_IDS = new Set(LESSONS.map((x) => x.id));

export function getLesson(id: string): LessonDef | undefined {
  return LESSONS.find((x) => x.id === id);
}

export function lessonStars(accuracy: number, wpm: number, targetWpm: number): number {
  if (accuracy >= 97 && wpm >= targetWpm) return 3;
  if (accuracy >= 92 && wpm >= targetWpm * 0.75) return 2;
  if (accuracy >= 85) return 1;
  return 0;
}
