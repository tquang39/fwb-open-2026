import { describe, expect, it } from 'vitest';
import { createFreshSeedData } from '../seed';
import { computeFunStats } from '../stats';

describe('fun stats computation', () => {
  it('computes mostThrillingMatch, longestStreak, and topScoringPair from pointHistory', () => {
    const db = createFreshSeedData();
    db.matches.m1.status = 'finished';
    db.matches.m1.winnerSide = 'A';
    db.matches.m1.sets[0] = {
      a: 5,
      b: 3,
      // Ties at 1-1, 2-2, 3-3 -> 3 ties; streak of 3 for A at the end
      pointHistory: ['A', 'B', 'A', 'B', 'B', 'A', 'A', 'A'],
      initialServe: null,
    };

    const stats = computeFunStats(db);
    expect(stats.mostThrillingMatch?.matchId).toBe('m1');
    expect(stats.mostThrillingMatch?.tieCount).toBe(3);
    expect(stats.longestStreak?.streak).toBe(3);
    expect(stats.longestStreak?.pairName).toContain('Trần Vân');
    expect(stats.topScoringPair?.pairId).toBe('A1');
    expect(stats.topScoringPair?.totalPoints).toBe(5);
  });
});
