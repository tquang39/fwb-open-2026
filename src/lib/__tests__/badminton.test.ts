import { describe, expect, it } from 'vitest';
import {
  checkAlerts,
  getActiveStreak,
  getScoreCallout,
  isMatchWon,
  isSetWon,
  replaySetState,
} from '../badminton';
import { createFreshSeedData } from '../seed';

describe('badminton BWF doubles engine', () => {
  it('replays BWF doubles serve & box rotation accurately', () => {
    // At 0-0: A serves (player 0 in Right box), B receives (player 0 in Right box)
    const initial = {
      firstServerTeam: 'A' as const,
      firstServerIdx: 0 as const,
      firstReceiverIdx: 0 as const,
    };

    const s0 = replaySetState(initial, []);
    expect(s0?.servingSide).toBe('A');
    expect(s0?.serverBox).toBe('right');
    expect(s0?.serverPlayerIdx).toBe(0);
    expect(s0?.positions.A).toEqual([0, 1]);
    expect(s0?.positions.B).toEqual([0, 1]);

    // Rally 1: A wins -> 1-0 A. A keeps serve, A swaps Right/Left -> player 0 now in Left (odd) box!
    const s1 = replaySetState(initial, ['A']);
    expect(s1?.score).toEqual({ A: 1, B: 0 });
    expect(s1?.servingSide).toBe('A');
    expect(s1?.serverBox).toBe('left');
    expect(s1?.serverPlayerIdx).toBe(0);
    expect(s1?.positions.A).toEqual([1, 0]);
    expect(s1?.positions.B).toEqual([0, 1]); // Receiver did NOT swap

    // Rally 2: B wins -> 1-1. B gains serve, NO ONE swaps!
    // B score is 1 (odd -> Left box). Who is in B's Left box? player 1!
    const s2 = replaySetState(initial, ['A', 'B']);
    expect(s2?.score).toEqual({ A: 1, B: 1 });
    expect(s2?.servingSide).toBe('B');
    expect(s2?.serverBox).toBe('left');
    expect(s2?.serverPlayerIdx).toBe(1);
    expect(s2?.positions.A).toEqual([1, 0]);
    expect(s2?.positions.B).toEqual([0, 1]);

    // Rally 3: B wins -> 1-2 B. B keeps serve, B swaps -> [1, 0], score 2 (even -> Right box) -> player 1 still serves!
    const s3 = replaySetState(initial, ['A', 'B', 'B']);
    expect(s3?.score).toEqual({ A: 1, B: 2 });
    expect(s3?.servingSide).toBe('B');
    expect(s3?.serverBox).toBe('right');
    expect(s3?.serverPlayerIdx).toBe(1);
    expect(s3?.positions.B).toEqual([1, 0]);

    // Rally 4: A wins -> 2-2. A gains serve, NO ONE swaps! A score 2 (even -> Right box) -> A's Right is player 1!
    const s4 = replaySetState(initial, ['A', 'B', 'B', 'A']);
    expect(s4?.servingSide).toBe('A');
    expect(s4?.serverBox).toBe('right');
    expect(s4?.serverPlayerIdx).toBe(1);
  });

  it('applies manual position override and reverts cleanly on undo', () => {
    const initial = {
      firstServerTeam: 'A' as const,
      firstServerIdx: 0 as const,
      firstReceiverIdx: 0 as const,
    };
    const overrides = {
      1: {
        A: [0, 1] as [0 | 1, 0 | 1],
        B: [1, 0] as [0 | 1, 0 | 1],
        servingSide: 'B' as const,
      },
    };
    const withOverride = replaySetState(initial, ['A'], overrides);
    expect(withOverride?.servingSide).toBe('B');
    expect(withOverride?.positions.B).toEqual([1, 0]);

    // Undo back to 0 rallies (override at index 1 no longer applies)
    const afterUndo = replaySetState(initial, [], overrides);
    expect(afterUndo?.servingSide).toBe('A');
    expect(afterUndo?.positions.B).toEqual([0, 1]);
  });

  it('handles uncapped 21 win-by-2 conditions across all scores', () => {
    expect(isSetWon(21, 19, 21, null)).toBe('A');
    expect(isSetWon(21, 20, 21, null)).toBeNull();
    expect(isSetWon(22, 20, 21, null)).toBe('A');
    expect(isSetWon(23, 22, 21, null)).toBeNull();
    expect(isSetWon(25, 24, 21, null)).toBeNull();
    expect(isSetWon(26, 24, 21, null)).toBe('A');
    expect(isSetWon(30, 29, 21, null)).toBeNull();
    expect(isSetWon(31, 29, 21, null)).toBe('A');

    expect(
      isMatchWon(
        [{ a: 26, b: 24, pointHistory: [], initialServe: null }],
        1,
        21,
        null
      )
    ).toBe('A');
  });

  it('detects switch sides at 11, uncapped deuce, match point & callouts', () => {
    const db = createFreshSeedData();
    const m1 = structuredClone(db.matches.m1);
    m1.sets[0] = {
      a: 11,
      b: 9,
      pointHistory: ['A', 'A', 'A', 'A', 'A', 'A', 'A', 'A', 'A', 'A', 'A'],
      initialServe: null,
    };
    const alerts11 = checkAlerts(m1, {
      bestOf: 1,
      target: 21,
      cap: null,
      switchAt: 11,
      isLateModeApplied: false,
    });
    expect(alerts11.shouldSwitchSides).toBe(true);

    // Match point check at 20-19 and extended deuce 25-24
    m1.sets[0] = { a: 20, b: 19, pointHistory: ['A'], initialServe: null };
    const alertsMP = checkAlerts(m1, {
      bestOf: 1,
      target: 21,
      cap: null,
      switchAt: 11,
      isLateModeApplied: false,
    });
    expect(alertsMP.setPointSide).toBe('A');
    expect(alertsMP.matchPointSide).toBe('A');

    m1.sets[0] = { a: 25, b: 25, pointHistory: ['A'], initialServe: null };
    const alertsDeuce25 = checkAlerts(m1, {
      bestOf: 1,
      target: 21,
      cap: null,
      switchAt: 11,
      isLateModeApplied: false,
    });
    expect(alertsDeuce25.isDeuce).toBe(true);
    expect(alertsDeuce25.isCapPoint).toBe(false);

    m1.sets[0] = { a: 25, b: 24, pointHistory: ['A'], initialServe: null };
    const alertsMP25 = checkAlerts(m1, {
      bestOf: 1,
      target: 21,
      cap: null,
      switchAt: 11,
      isLateModeApplied: false,
    });
    expect(alertsMP25.matchPointSide).toBe('A');

    // Callout reads serving team score first
    expect(getScoreCallout(15, 14, 'B')).toBe('14 – 15');
    expect(getScoreCallout(15, 14, 'A')).toBe('15 – 14');
    expect(getScoreCallout(14, 14, 'B')).toBe('14 đều (14–14)');
  });

  it('computes active consecutive point streak from pointHistory', () => {
    expect(getActiveStreak([])).toBeNull();
    expect(getActiveStreak(['B', 'A', 'A', 'A'])).toEqual({ side: 'A', count: 3 });
    expect(getActiveStreak(['A', 'B'])).toEqual({ side: 'B', count: 1 });
  });
});
