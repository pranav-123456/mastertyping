import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { KeySound } from '@/lib/sound';

export const THEMES = [
  { id: 'midnight', name: 'Midnight', colors: ['#0d0f1a', '#8b5cf6', '#22d3ee'] },
  { id: 'daylight', name: 'Daylight', colors: ['#f5f6fb', '#6d28d9', '#0891b2'] },
  { id: 'ocean', name: 'Ocean', colors: ['#08141f', '#38bdf8', '#34d399'] },
  { id: 'matrix', name: 'Matrix', colors: ['#040904', '#22c55e', '#a3e635'] },
  { id: 'sakura', name: 'Sakura', colors: ['#fff5f8', '#db2777', '#9333ea'] },
  { id: 'sunset', name: 'Sunset', colors: ['#170d12', '#fb923c', '#f43f5e'] },
  { id: 'mono', name: 'Mono', colors: ['#101010', '#e5e5e5', '#7a7a7a'] },
] as const;
export type ThemeId = (typeof THEMES)[number]['id'];

export type TestModeSetting = 'time' | 'words' | 'quote' | 'custom';
export type FontSize = 'sm' | 'md' | 'lg' | 'xl';
export type CaretStyle = 'line' | 'block' | 'underline';

export interface Settings {
  theme: ThemeId;
  keySound: KeySound;
  errorSound: boolean;
  volume: number;
  caretStyle: CaretStyle;
  smoothCaret: boolean;
  fontSize: FontSize;
  liveWpm: boolean;
  liveAccuracy: boolean;
  showKeyboard: boolean;
  // test config
  mode: TestModeSetting;
  time: number;
  words: number;
  quoteLength: 'short' | 'medium' | 'long' | 'any';
  punctuation: boolean;
  numbers: boolean;
  customText: string;
  guestName: string;
}

interface SettingsStore extends Settings {
  set: (patch: Partial<Settings>) => void;
  reset: () => void;
}

const DEFAULTS: Settings = {
  theme: 'midnight',
  keySound: 'click',
  errorSound: true,
  volume: 0.4,
  caretStyle: 'line',
  smoothCaret: true,
  fontSize: 'lg',
  liveWpm: true,
  liveAccuracy: true,
  showKeyboard: true,
  mode: 'time',
  time: 30,
  words: 25,
  quoteLength: 'any',
  punctuation: false,
  numbers: false,
  customText: 'The quick brown fox jumps over the lazy dog. Paste or type any text you want to practise here.',
  guestName: '',
};

export const useSettings = create<SettingsStore>()(
  persist(
    (set) => ({
      ...DEFAULTS,
      set: (patch) => set(patch),
      reset: () => set(DEFAULTS),
    }),
    { name: 'mt-settings', version: 1 },
  ),
);

export const FONT_SIZES: Record<FontSize, string> = {
  sm: '1.25rem',
  md: '1.5rem',
  lg: '1.75rem',
  xl: '2.125rem',
};
