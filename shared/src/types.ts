export const GAME_IDS = [
  'nitro-race',
  'word-rain',
  'space-blaster',
  'balloon-pop',
  'bomb-defuse',
  'live-race',
] as const;
export type GameId = (typeof GAME_IDS)[number];

export const TEST_MODES = ['time', 'words', 'quote', 'custom', 'daily'] as const;
export type TestMode = (typeof TEST_MODES)[number];

export interface KeyStat {
  hits: number;
  misses: number;
}
export type KeyStats = Record<string, KeyStat>;

/** Optional client context so streaks and time-of-day achievements use the player's local clock. */
export interface ClientClock {
  localDate?: string; // YYYY-MM-DD
  localHour?: number; // 0-23
}

export interface TestResultInput extends ClientClock {
  mode: TestMode;
  /** seconds for time mode, word count for words mode, YYYYMMDD for daily, 0 otherwise */
  modeValue: number;
  wpm: number;
  rawWpm: number;
  accuracy: number;
  consistency: number;
  correctChars: number;
  incorrectChars: number;
  extraChars: number;
  missedChars: number;
  durationSec: number;
  punctuation: boolean;
  numbers: boolean;
  keyStats?: KeyStats;
  createdAt?: string;
}

export interface GameScoreInput extends ClientClock {
  game: GameId;
  score: number;
  wpm: number;
  accuracy: number;
  /** level / wave / bombs defused depending on the game */
  level: number;
  durationSec: number;
  /** 1 = first place (races only) */
  placement?: number;
  keyStats?: KeyStats;
  createdAt?: string;
}

export interface LessonResultInput extends ClientClock {
  lessonId: string;
  wpm: number;
  accuracy: number;
  stars: number;
  durationSec: number;
  keyStats?: KeyStats;
  createdAt?: string;
}

export interface LessonRecord {
  stars: number;
  bestWpm: number;
  bestAccuracy: number;
  completedAt: string;
}

export interface ProfileStats {
  xp: number;
  testsCompleted: number;
  totalTimeSec: number;
  totalChars: number;
  bestWpm: number;
  /** key = `${mode}:${modeValue}` */
  bestByMode: Record<string, number>;
  perfectTests: number;
  dailyChallenges: number;
  lastDailyDate: string | null;
  currentStreak: number;
  longestStreak: number;
  lastActiveDate: string | null;
  /** last 10 qualifying test WPMs, newest last — drives the skill rating */
  recentWpm: number[];
  lessons: Record<string, LessonRecord>;
  gamesPlayed: Record<string, number>;
  gameBest: Record<string, number>;
  racesWon: number;
  keyStats: KeyStats;
  /** YYYY-MM-DD -> sessions that day (last ~400 days) */
  activity: Record<string, number>;
}

export type ProgressEvent =
  | { type: 'test'; data: TestResultInput }
  | { type: 'game'; data: GameScoreInput }
  | { type: 'lesson'; data: LessonResultInput };

export interface PublicUser {
  id: string;
  username: string;
  avatar: string;
  avatarColor: string;
  bio: string;
  country: string | null;
  xp: number;
  level: number;
  bestWpm: number;
  rating: number;
  testsCompleted: number;
  createdAt: string;
}

export interface PrivateUser extends PublicUser {
  email: string;
  stats: ProfileStats;
  achievements: UnlockedAchievement[];
}

export interface UnlockedAchievement {
  id: string;
  unlockedAt: string;
}

export interface XpLine {
  label: string;
  amount: number;
}

export interface ProgressOutcome {
  stats: ProfileStats;
  xpGained: number;
  xpBreakdown: XpLine[];
  newAchievements: string[];
  isPersonalBest: boolean;
  counted: boolean;
  levelBefore: number;
  levelAfter: number;
  rankBefore: string;
  rankAfter: string;
}

export interface LeaderboardEntry {
  position: number;
  userId: string;
  username: string;
  avatar: string;
  avatarColor: string;
  level: number;
  rating: number;
  /** qualifying tests in the rating window — fewer than 3 means unranked */
  rankedTests: number;
  value: number;
  accuracy?: number;
  createdAt?: string;
}

export interface RacePlayerState {
  id: string;
  name: string;
  avatar: string;
  color: string;
  level: number;
  isBot: boolean;
  isYou?: boolean;
  progress: number; // chars typed correctly
  wpm: number;
  accuracy: number;
  finished: boolean;
  place: number | null;
  connected: boolean;
}

export interface RaceRoomState {
  id: string;
  code: string | null;
  isPrivate: boolean;
  hostId: string | null;
  status: 'waiting' | 'countdown' | 'racing' | 'finished';
  text: string;
  source: string;
  players: RacePlayerState[];
  countdownEndsAt: number | null;
  startedAt: number | null;
  serverNow: number;
  maxPlayers: number;
}
