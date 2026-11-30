import type { GameId } from '@shared';

export interface GameMeta {
  id: GameId;
  name: string;
  tagline: string;
  description: string;
  emoji: string;
  gradient: [string, string];
  skills: string[];
  scoreLabel: string;
  levelLabel: string;
  path: string;
}

export const GAMES: GameMeta[] = [
  {
    id: 'nitro-race',
    name: 'Nitro Race',
    tagline: 'Type to drive. Beat the rival cars.',
    description: 'Every correct word pushes your car toward the finish line. Chain clean words to light up the nitro and leave the bots in your dust.',
    emoji: '🏎️',
    gradient: ['#f97316', '#ef4444'],
    skills: ['Speed', 'Sentences'],
    scoreLabel: 'Score',
    levelLabel: 'Place',
    path: '/games/nitro-race',
  },
  {
    id: 'word-rain',
    name: 'Word Rain',
    tagline: 'Catch every word before it lands.',
    description: 'Words fall from the sky, faster with every level. Type them before they hit the ground — grab golden words for freeze and bomb power-ups.',
    emoji: '🌧️',
    gradient: ['#3b82f6', '#06b6d4'],
    skills: ['Reaction', 'Focus'],
    scoreLabel: 'Score',
    levelLabel: 'Level',
    path: '/games/word-rain',
  },
  {
    id: 'space-blaster',
    name: 'Space Blaster',
    tagline: 'Every keystroke fires a laser.',
    description: 'Asteroids carrying words close in on your ship. Lock on by typing the first letter and blast them apart before your shields fail.',
    emoji: '🚀',
    gradient: ['#8b5cf6', '#ec4899'],
    skills: ['Accuracy', 'Pressure'],
    scoreLabel: 'Score',
    levelLabel: 'Wave',
    path: '/games/space-blaster',
  },
  {
    id: 'balloon-pop',
    name: 'Balloon Pop',
    tagline: 'A relaxing 60-second pop-fest.',
    description: 'Colourful balloons float up with letters and words. Pop as many as you can in 60 seconds and build huge combos. Perfect for beginners and kids.',
    emoji: '🎈',
    gradient: ['#ec4899', '#f59e0b'],
    skills: ['Beginner', 'Letters'],
    scoreLabel: 'Score',
    levelLabel: 'Popped',
    path: '/games/balloon-pop',
  },
  {
    id: 'bomb-defuse',
    name: 'Bomb Defuse',
    tagline: 'Type the code. Don’t panic.',
    description: 'Each bomb shows a disarm code and a ticking timer. Type it perfectly before it blows — every defuse makes the next one harder.',
    emoji: '💣',
    gradient: ['#ef4444', '#eab308'],
    skills: ['Precision', 'Nerves'],
    scoreLabel: 'Score',
    levelLabel: 'Defused',
    path: '/games/bomb-defuse',
  },
  {
    id: 'live-race',
    name: 'Live Race',
    tagline: 'Race real people in real time.',
    description: 'Jump into a quick match or create a private room and share the code with friends. Bots join if the track is empty.',
    emoji: '🌐',
    gradient: ['#22c55e', '#06b6d4'],
    skills: ['Multiplayer', 'Speed'],
    scoreLabel: 'Score',
    levelLabel: 'Place',
    path: '/race',
  },
];

export const GAME_MAP = new Map(GAMES.map((g) => [g.id, g]));

export type Difficulty = 'easy' | 'medium' | 'hard' | 'insane';
export const DIFFICULTIES: { id: Difficulty; label: string; hint: string }[] = [
  { id: 'easy', label: 'Easy', hint: 'Short words, gentle pace' },
  { id: 'medium', label: 'Medium', hint: 'Everyday words' },
  { id: 'hard', label: 'Hard', hint: 'Longer words, faster' },
  { id: 'insane', label: 'Insane', hint: 'For speed demons' },
];
