import type {
  GameScoreInput,
  LeaderboardEntry,
  LessonResultInput,
  PrivateUser,
  ProfileStats,
  ProgressOutcome,
  PublicUser,
  TestResultInput,
  UnlockedAchievement,
} from '@shared';

export const API_URL = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '');

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public code?: string,
  ) {
    super(message);
  }
}

let authToken: string | null = null;
let onUnauthorized: (() => void) | null = null;

export function setAuthToken(token: string | null) {
  authToken = token;
}
export function setUnauthorizedHandler(fn: () => void) {
  onUnauthorized = fn;
}

async function request<T>(path: string, init: { method?: string; body?: unknown; signal?: AbortSignal } = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}/api${path}`, {
      method: init.method ?? (init.body !== undefined ? 'POST' : 'GET'),
      headers: {
        ...(init.body !== undefined ? { 'content-type': 'application/json' } : {}),
        ...(authToken ? { authorization: `Bearer ${authToken}` } : {}),
      },
      body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
      signal: init.signal,
    });
  } catch (err) {
    if ((err as Error).name === 'AbortError') throw err;
    throw new ApiError(0, 'Cannot reach the server. Check your connection — the server may be waking up, try again in a moment.');
  }
  const data = res.headers.get('content-type')?.includes('application/json') ? await res.json() : null;
  if (!res.ok) {
    if (res.status === 401 && authToken) onUnauthorized?.();
    throw new ApiError(res.status, data?.error ?? `Request failed (${res.status})`, data?.code);
  }
  return data as T;
}

export interface AuthResponse {
  token: string;
  user: PrivateUser;
}
export interface ProgressResponse {
  outcome: Omit<ProgressOutcome, 'stats'>;
  user: PrivateUser;
}
export interface LeaderboardResponse {
  entries: LeaderboardEntry[];
  me: LeaderboardEntry | null;
}
export interface HistoryResult {
  id: string;
  mode: string;
  modeValue: number;
  wpm: number;
  rawWpm: number;
  accuracy: number;
  consistency: number;
  durationSec: number;
  createdAt: string;
}
export interface PublicProfile {
  user: PublicUser;
  stats: ProfileStats;
  achievements: UnlockedAchievement[];
  results: HistoryResult[];
  games: { game: string; score: number; wpm: number; createdAt: string }[];
}

export const api = {
  register: (body: { email: string; username: string; password: string }) => request<AuthResponse>('/auth/register', { body }),
  login: (body: { identifier: string; password: string }) => request<AuthResponse>('/auth/login', { body }),
  me: () => request<{ user: PrivateUser }>('/auth/me'),
  updateMe: (body: Partial<Pick<PublicUser, 'username' | 'avatar' | 'avatarColor' | 'bio' | 'country'>>) =>
    request<{ user: PrivateUser }>('/users/me', { method: 'PATCH', body }),
  changePassword: (body: { currentPassword: string; newPassword: string }) => request<{ ok: true }>('/users/me/password', { body }),
  deleteAccount: (password: string) => request<{ ok: true }>('/users/me', { method: 'DELETE', body: { password } }),
  profile: (username: string) => request<PublicProfile>(`/users/${encodeURIComponent(username)}`),

  submitTest: (body: TestResultInput) => request<ProgressResponse>('/progress/results', { body }),
  submitGame: (body: GameScoreInput) => request<ProgressResponse>('/progress/games', { body }),
  submitLesson: (body: LessonResultInput) => request<ProgressResponse>('/progress/lessons', { body }),
  sync: (body: { results: TestResultInput[]; games: GameScoreInput[]; lessons: LessonResultInput[] }) =>
    request<{ imported: number; xpGained: number; newAchievements: string[]; user: PrivateUser }>('/progress/sync', { body }),
  history: (limit = 100) => request<{ results: HistoryResult[]; games: { game: string; score: number; createdAt: string }[] }>(`/progress/history?limit=${limit}`),

  leaderboardSpeed: (mode: string, value: number, period: string) =>
    request<LeaderboardResponse>(`/leaderboard/speed?mode=${mode}&value=${value}&period=${period}`),
  leaderboardDaily: (date: number) => request<LeaderboardResponse>(`/leaderboard/daily?date=${date}`),
  leaderboardXp: () => request<LeaderboardResponse>('/leaderboard/xp'),
  leaderboardRating: () => request<LeaderboardResponse>('/leaderboard/rating'),
  leaderboardGame: (game: string, period: string) => request<LeaderboardResponse>(`/leaderboard/games/${game}?period=${period}`),
  summary: () => request<{ players: number; tests: number; charsTyped: number }>('/leaderboard/summary'),
};
