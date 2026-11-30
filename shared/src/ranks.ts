export interface RankTier {
  id: string;
  name: string;
  /** minimum skill rating (≈ average WPM of recent tests) */
  min: number;
  color: string;
  gradient: [string, string];
}

export const RANK_TIERS: RankTier[] = [
  { id: 'bronze', name: 'Bronze', min: 0, color: '#c08457', gradient: ['#8a5a36', '#e0a57a'] },
  { id: 'silver', name: 'Silver', min: 25, color: '#b8c4d6', gradient: ['#7d8aa0', '#e3e9f2'] },
  { id: 'gold', name: 'Gold', min: 40, color: '#f5c542', gradient: ['#c8901a', '#ffe17a'] },
  { id: 'platinum', name: 'Platinum', min: 55, color: '#4fd1c5', gradient: ['#1f9a8f', '#8ff0e6'] },
  { id: 'diamond', name: 'Diamond', min: 70, color: '#60a5fa', gradient: ['#2563eb', '#a5d8ff'] },
  { id: 'master', name: 'Master', min: 90, color: '#c084fc', gradient: ['#7e22ce', '#e9b8ff'] },
  { id: 'grandmaster', name: 'Grandmaster', min: 110, color: '#fb7185', gradient: ['#be123c', '#fecdd3'] },
  { id: 'legend', name: 'Legend', min: 135, color: '#fbbf24', gradient: ['#f97316', '#fde047'] },
];

export const MIN_TESTS_FOR_RANK = 3;

export interface RankInfo {
  ranked: boolean;
  tier: RankTier | null;
  division: 'III' | 'II' | 'I' | null;
  label: string;
  rating: number;
  /** 0..1 progress toward the next division / tier */
  progress: number;
  next: { label: string; rating: number } | null;
  testsUntilRanked: number;
}

export function computeRating(recentWpm: number[]): number {
  if (recentWpm.length === 0) return 0;
  const sum = recentWpm.reduce((a, b) => a + b, 0);
  return Math.round((sum / recentWpm.length) * 10) / 10;
}

const DIVISIONS = ['III', 'II', 'I'] as const;

export function rankFromRating(rating: number, rankedTests: number): RankInfo {
  if (rankedTests < MIN_TESTS_FOR_RANK) {
    return {
      ranked: false,
      tier: null,
      division: null,
      label: 'Unranked',
      rating,
      progress: rankedTests / MIN_TESTS_FOR_RANK,
      next: { label: 'Placement', rating: 0 },
      testsUntilRanked: MIN_TESTS_FOR_RANK - rankedTests,
    };
  }
  let idx = 0;
  for (let i = 0; i < RANK_TIERS.length; i++) if (rating >= RANK_TIERS[i].min) idx = i;
  const tier = RANK_TIERS[idx];
  const nextTier = RANK_TIERS[idx + 1];
  if (!nextTier) {
    return { ranked: true, tier, division: null, label: tier.name, rating, progress: 1, next: null, testsUntilRanked: 0 };
  }
  const span = (nextTier.min - tier.min) / 3;
  const divIdx = Math.min(2, Math.floor((rating - tier.min) / span));
  const division = DIVISIONS[divIdx];
  const divStart = tier.min + span * divIdx;
  const progress = Math.max(0, Math.min(1, (rating - divStart) / span));
  const next =
    divIdx < 2
      ? { label: `${tier.name} ${DIVISIONS[divIdx + 1]}`, rating: Math.round((divStart + span) * 10) / 10 }
      : { label: `${nextTier.name} III`, rating: nextTier.min };
  return { ranked: true, tier, division, label: `${tier.name} ${division}`, rating, progress, next, testsUntilRanked: 0 };
}

export function tierIndex(id: string | null | undefined): number {
  return RANK_TIERS.findIndex((t) => t.id === id);
}
