import { describe, expect, it } from 'vitest';
import { createFreshSeedData, DEFAULT_REFEREE_POOL } from '../seed';
import {
  computeCourtTransitions,
  computeMatchRefPlan,
  computePodium,
  computeRefCounts,
  computeStandings,
  findPlayerPairId,
  getMatchBusyPairIds,
  resolveMatchRules,
  resolvePair,
  suggestNextRef,
  validateRefereePool,
} from '../tournament';

describe('7-pair / 15-match tournament logic, 6-referee fixed pool, lateMode & transitions', () => {
  it('assigns conflict-free referees from the fixed 6-person pool across Rounds 1-5 and excludes the other 8 players', () => {
    const db = createFreshSeedData();
    const plan = computeMatchRefPlan(db);
    const poolSet = new Set(DEFAULT_REFEREE_POOL);

    for (let r = 1; r <= 5; r += 1) {
      const roundMatches = Object.values(db.matches).filter((m) => m.round === r);
      const busyPairs = getMatchBusyPairIds(roundMatches, db);
      const usedPairs = new Set<string>();
      const usedRefsInRound = new Set<string>();

      for (const m of roundMatches) {
        expect(usedPairs.has(m.pairASource)).toBe(false);
        expect(usedPairs.has(m.pairBSource)).toBe(false);
        usedPairs.add(m.pairASource);
        usedPairs.add(m.pairBSource);

        const refName = plan[m.id];
        expect(refName).toBeTruthy();
        expect(poolSet.has(refName!)).toBe(true);
        expect(usedRefsInRound.has(refName!)).toBe(false);
        usedRefsInRound.add(refName!);

        const refPairId = findPlayerPairId(refName!, db.pairs);
        expect(refPairId).not.toBeNull();
        expect(busyPairs.has(refPairId!)).toBe(false);
      }
    }
  });

  it('validates referee pool for optimal (6 distinct pairs), warning (<6 pairs), and insufficient coverage', () => {
    const db = createFreshSeedData();
    const optimal = validateRefereePool(DEFAULT_REFEREE_POOL, db);
    expect(optimal.status).toBe('optimal');
    expect(optimal.distinctPairCount).toBe(6);
    expect(optimal.uncoveredGroupRounds).toHaveLength(0);

    // Shuffle pairs to simulate Sunday live draw and ensure 6 distinct-pair pool remains optimal
    const shuffledDb = createFreshSeedData();
    shuffledDb.pairs = {
      A1: { id: 'A1', group: 'A', players: ['Đỗ Huyền', 'Long Nguyễn'] },
      A2: { id: 'A2', group: 'A', players: ['Bình', 'Phạm Đức Lưu'] },
      A3: { id: 'A3', group: 'A', players: ['Nguyễn Thương', 'Tuấn Anh'] },
      A4: { id: 'A4', group: 'A', players: ['Trần Vân', 'Hiếu'] },
      B1: { id: 'B1', group: 'B', players: ['Oanh Lê', 'Thắng Nguyễn'] },
      B2: { id: 'B2', group: 'B', players: ['Ngânn', 'Quang Tùng'] },
      B3: { id: 'B3', group: 'B', players: ['Quế Hoài', 'Đặng Hoàng Đức'] },
    };
    const afterDraw = validateRefereePool(DEFAULT_REFEREE_POOL, shuffledDb);
    expect(afterDraw.status).toBe('optimal');
    expect(afterDraw.uncoveredGroupRounds).toHaveLength(0);

    // 5 referees covering A2, A3, B1, B2, B3 -> covers group rounds 1-5, warning for playoffs (<6 pairs)
    const warnPool = DEFAULT_REFEREE_POOL.slice(1);
    const warning = validateRefereePool(warnPool, db);
    expect(warning.status).toBe('warning');
    expect(warning.guaranteedAllPlayoffs).toBe(false);

    // Too few referees -> insufficient in group rounds
    const badPool = ['Hiếu', 'Thắng Nguyễn'];
    const insufficient = validateRefereePool(badPool, db);
    expect(insufficient.status).toBe('insufficient');
    expect(insufficient.uncoveredGroupRounds.length).toBeGreaterThan(0);
  });

  it('ranks 4-pair Group A (6 matches) and 3-pair Group B (3 matches) and detects 3-way tie', () => {
    const db = createFreshSeedData();
    const finishMatch = (id: string, winner: 'A' | 'B', aPts: number, bPts: number) => {
      db.matches[id].status = 'finished';
      db.matches[id].winnerSide = winner;
      db.matches[id].actualMainRef = db.matches[id].defaultMainRef ?? null;
      db.matches[id].sets[0] = { a: aPts, b: bPts, pointHistory: [], initialServe: null };
    };

    finishMatch('m1', 'A', 21, 15);
    finishMatch('m3', 'A', 21, 12);
    finishMatch('m5', 'A', 21, 14);
    finishMatch('m6', 'A', 21, 10);
    finishMatch('m7', 'A', 21, 11);
    finishMatch('m9', 'A', 21, 16);

    const stA = computeStandings('A', db.matches, db.pairs);
    expect(stA.isComplete).toBe(true);
    expect(stA.hasUnresolvedTie).toBe(false);
    expect(stA.rows.map((r) => r.pairId)).toEqual(['A1', 'A2', 'A3', 'A4']);

    const tieDb = createFreshSeedData();
    tieDb.matches.m2.status = 'finished';
    tieDb.matches.m2.winnerSide = 'A';
    tieDb.matches.m2.sets[0] = { a: 21, b: 19, pointHistory: [], initialServe: null };

    tieDb.matches.m4.status = 'finished';
    tieDb.matches.m4.winnerSide = 'A';
    tieDb.matches.m4.sets[0] = { a: 21, b: 19, pointHistory: [], initialServe: null };

    tieDb.matches.m8.status = 'finished';
    tieDb.matches.m8.winnerSide = 'B';
    tieDb.matches.m8.sets[0] = { a: 19, b: 21, pointHistory: [], initialServe: null };

    const tieResult = computeStandings('B', tieDb.matches, tieDb.pairs);
    expect(tieResult.hasUnresolvedTie).toBe(true);
    expect(resolvePair('rank:B:1', tieDb).pair).toBeNull();

    tieDb.tournament.manualGroupOrder.B = ['B3', 'B1', 'B2'];
    expect(resolvePair('rank:B:1', tieDb).pair?.id).toBe('B3');
  });

  it('uses unified 1-set-to-21 uncapped rules across all 15 matches regardless of lateMode', () => {
    const db = createFreshSeedData();
    for (const id of ['m1', 'm14', 'm15']) {
      expect(resolveMatchRules(db.matches[id], false)).toEqual({
        bestOf: 1,
        target: 21,
        cap: null,
        switchAt: 11,
        isLateModeApplied: false,
      });
      expect(resolveMatchRules(db.matches[id], true)).toEqual({
        bestOf: 1,
        target: 21,
        cap: null,
        switchAt: 11,
        isLateModeApplied: false,
      });
    }
  });

  it('simulates full 15-match tournament: balanced 6-referee workload, transitions & 7-rank / 14-medal Podium', () => {
    const db = createFreshSeedData();
    const poolSet = new Set(DEFAULT_REFEREE_POOL);

    const finishWithSuggestedRef = (id: string, winner: 'A' | 'B', a = 21, b = 12) => {
      const m = db.matches[id];
      const sug = suggestNextRef(m, db);
      expect(sug.mainRef).toBeTruthy();
      expect(poolSet.has(sug.mainRef!)).toBe(true);

      const busy = getMatchBusyPairIds([m], db);
      const refPid = findPlayerPairId(sug.mainRef!, db.pairs);
      expect(refPid).not.toBeNull();
      expect(busy.has(refPid!)).toBe(false);

      m.status = 'finished';
      m.winnerSide = winner;
      m.actualMainRef = sug.mainRef;
      m.actualAssistantRef = null;
      m.sets[0] = { a, b, pointHistory: [], initialServe: null };
    };

    // Finish R1-R4 (m1..m8) -> Court 2 waits for m9
    ['m1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7', 'm8'].forEach((id) => finishWithSuggestedRef(id, 'A'));
    const tAfterR4 = computeCourtTransitions(db);
    expect(tAfterR4['1'].currentMatchId).toBe('m9');
    expect(tAfterR4['1'].screenState).toBe('handoff');
    expect(tAfterR4['2'].currentMatchId).toBe('m12');
    expect(tAfterR4['2'].screenState).toBe('waiting');

    // Finish m9 -> BOTH m10 and m12 unlock to handoff with distinct referees
    finishWithSuggestedRef('m9', 'A');
    const tAfterM9 = computeCourtTransitions(db);
    expect(tAfterM9['1'].currentMatchId).toBe('m10');
    expect(tAfterM9['1'].screenState).toBe('handoff');
    expect(tAfterM9['2'].currentMatchId).toBe('m12');
    expect(tAfterM9['2'].screenState).toBe('handoff');
    expect(tAfterM9['1'].activeRefName).toBeTruthy();
    expect(tAfterM9['2'].activeRefName).toBeTruthy();
    expect(tAfterM9['1'].activeRefName).not.toBe(tAfterM9['2'].activeRefName);

    // Finish m10 before m12 -> Court 1 enters handoff for m11 immediately (not blocked by m12)
    finishWithSuggestedRef('m10', 'A');
    const tAfterM10 = computeCourtTransitions(db);
    expect(tAfterM10['1'].currentMatchId).toBe('m11');
    expect(tAfterM10['1'].screenState).toBe('handoff');

    // Finish m12 -> m13 unlocks to handoff
    finishWithSuggestedRef('m12', 'A');
    const tAfterM12 = computeCourtTransitions(db);
    expect(tAfterM12['2'].currentMatchId).toBe('m13');
    expect(tAfterM12['2'].screenState).toBe('handoff');

    // Finish m11 & m13 -> BOTH m14 and m15 unlock to handoff with distinct referees
    finishWithSuggestedRef('m11', 'A');
    finishWithSuggestedRef('m13', 'B');
    const tAfterR7 = computeCourtTransitions(db);
    expect(tAfterR7['1'].currentMatchId).toBe('m14');
    expect(tAfterR7['1'].screenState).toBe('handoff');
    expect(tAfterR7['2'].currentMatchId).toBe('m15');
    expect(tAfterR7['2'].screenState).toBe('handoff');
    expect(tAfterR7['1'].activeRefName).toBeTruthy();
    expect(tAfterR7['2'].activeRefName).toBeTruthy();
    expect(tAfterR7['1'].activeRefName).not.toBe(tAfterR7['2'].activeRefName);

    // Finish m14 & m15 -> both courts completed & 7-rank / 14-medal Podium ready
    finishWithSuggestedRef('m14', 'A', 21, 18);
    finishWithSuggestedRef('m15', 'B', 22, 24);
    const tEnd = computeCourtTransitions(db);
    expect(tEnd['1'].screenState).toBe('completed');
    expect(tEnd['2'].screenState).toBe('completed');

    // Verify workload balance across the 6 fixed referees and 0 for everyone else
    const counts = computeRefCounts(db.matches);
    const totalRefAssignments = Object.values(counts).reduce((acc, n) => acc + n, 0);
    expect(totalRefAssignments).toBe(15);
    for (const refName of DEFAULT_REFEREE_POOL) {
      expect(counts[refName]).toBeGreaterThanOrEqual(2);
      expect(counts[refName]).toBeLessThanOrEqual(3);
    }
    for (const [name, c] of Object.entries(counts)) {
      expect(poolSet.has(name)).toBe(true);
      expect(c).toBeGreaterThan(0);
    }

    const podium = computePodium(db);
    expect(podium.isFullPodiumReady).toBe(true);
    expect(podium.entries).toHaveLength(7);
    expect(podium.entries.every((e) => e.pair !== null)).toBe(true);
  });
});
