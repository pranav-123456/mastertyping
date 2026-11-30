import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  createEmptyStats,
  levelFromXp,
  processEvent,
  rankFromRating,
  totalXpForLevel,
  validateTestResult,
  type TestResultInput,
} from '../src/shared';

function result(over: Partial<TestResultInput> = {}): TestResultInput {
  const durationSec = over.durationSec ?? 30;
  const wpm = over.wpm ?? 60;
  return {
    mode: 'time',
    modeValue: 30,
    wpm,
    rawWpm: wpm + 4,
    accuracy: 97,
    consistency: 80,
    correctChars: Math.round((wpm * 5 * durationSec) / 60),
    incorrectChars: 4,
    extraChars: 0,
    missedChars: 0,
    durationSec,
    punctuation: false,
    numbers: false,
    localDate: '2026-03-10',
    localHour: 14,
    ...over,
  };
}

describe('levels', () => {
  it('starts at level 1 and grows with XP', () => {
    assert.equal(levelFromXp(0).level, 1);
    assert.equal(levelFromXp(99).level, 1);
    assert.equal(levelFromXp(100).level, 2);
    assert.equal(levelFromXp(totalXpForLevel(10)).level, 10);
  });
});

describe('ranks', () => {
  it('requires placement tests', () => {
    assert.equal(rankFromRating(80, 2).label, 'Unranked');
  });
  it('maps rating to tiers and divisions', () => {
    assert.equal(rankFromRating(5, 5).label, 'Bronze III');
    assert.equal(rankFromRating(10, 5).label, 'Bronze II');
    assert.equal(rankFromRating(42, 5).label, 'Gold III');
    assert.equal(rankFromRating(54, 5).label, 'Gold I');
    assert.equal(rankFromRating(150, 5).label, 'Legend');
  });
});

describe('result validation', () => {
  it('accepts a consistent result', () => {
    assert.equal(validateTestResult(result()).ok, true);
  });
  it('rejects inhuman speed', () => {
    assert.equal(validateTestResult(result({ wpm: 500, rawWpm: 500 })).ok, false);
  });
  it('rejects WPM that does not match typed characters', () => {
    assert.equal(validateTestResult({ ...result(), wpm: 120 }).ok, false);
  });
  it('rejects time-mode durations that do not match', () => {
    assert.equal(validateTestResult(result({ durationSec: 10 })).ok, false);
  });
});

describe('processEvent', () => {
  it('awards XP, achievements and tracks bests', () => {
    const now = new Date('2026-03-10T14:00:00Z');
    const out = processEvent(createEmptyStats(), [], { type: 'test', data: result() }, { now });
    assert.equal(out.counted, true);
    assert.ok(out.xpGained > 0);
    assert.ok(out.newAchievements.includes('first-test'));
    assert.ok(out.newAchievements.includes('wpm-50'));
    assert.equal(out.stats.bestByMode['time:30'], 60);
    assert.equal(out.stats.currentStreak, 1);
  });

  it('builds a streak across consecutive days', () => {
    let stats = createEmptyStats();
    const unlocked = new Set<string>();
    for (const day of ['2026-03-10', '2026-03-11', '2026-03-12']) {
      const out = processEvent(stats, unlocked, { type: 'test', data: result({ localDate: day }) }, { now: new Date(`${day}T12:00:00Z`) });
      out.newAchievements.forEach((a) => unlocked.add(a));
      stats = out.stats;
    }
    assert.equal(stats.currentStreak, 3);
    assert.ok(unlocked.has('streak-3'));
  });

  it('ignores junk tests', () => {
    const out = processEvent(createEmptyStats(), [], { type: 'test', data: result({ accuracy: 20 }) });
    assert.equal(out.counted, false);
    assert.equal(out.xpGained, 0);
  });

  it('records lesson stars and race wins', () => {
    const lesson = processEvent(createEmptyStats(), [], {
      type: 'lesson',
      data: { lessonId: 'home-1', wpm: 20, accuracy: 99, stars: 3, durationSec: 40 },
    });
    assert.equal(lesson.stats.lessons['home-1'].stars, 3);
    assert.ok(lesson.newAchievements.includes('lesson-1'));

    const race = processEvent(lesson.stats, lesson.newAchievements, {
      type: 'game',
      data: { game: 'nitro-race', score: 900, wpm: 55, accuracy: 96, level: 1, durationSec: 40, placement: 1 },
    });
    assert.equal(race.stats.racesWon, 1);
    assert.ok(race.newAchievements.includes('race-win'));
  });
});
