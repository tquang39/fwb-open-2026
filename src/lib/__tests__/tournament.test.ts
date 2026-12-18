import { describe, expect, it } from 'vitest';
import { createFreshSeedData, DEFAULT_REFEREE_POOL } from '../seed';
import {
  applyRound5Court2Promotion,
  computeCourtTransitions,
  computeMatchRefPlan,
  computePodium,
  computeRefCounts,
  computeRound5Court2Plan,
  computeStandings,
  findPlayerPairId,
  getEarlyLockedGroupARanks,
  getMatchBusyPairIds,
  isCurrentRound5PromotionStillValid,
  resolveMatchRules,
  resolvePair,
  revertRound5Court2PromotionOnDB,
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
      A1: { id: 'A1', group: 'A', players: ['Huyền', 'Long'] },
      A2: { id: 'A2', group: 'A', players: ['Bình', 'Lưu'] },
      A3: { id: 'A3', group: 'A', players: ['Thương', 'Tuấn Anh'] },
      A4: { id: 'A4', group: 'A', players: ['Vân', 'Hiếu'] },
      B1: { id: 'B1', group: 'B', players: ['Oanh', 'Thắng'] },
      B2: { id: 'B2', group: 'B', players: ['Ngân', 'Tùng'] },
      B3: { id: 'B3', group: 'B', players: ['Hoài', 'Đức'] },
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
    const badPool = ['Hiếu', 'Thắng'];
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
    finishMatch('m2', 'A', 21, 12);
    finishMatch('m3', 'A', 21, 14);
    finishMatch('m5', 'A', 21, 10);
    finishMatch('m7', 'A', 21, 11);
    finishMatch('m9', 'A', 21, 16);

    const stA = computeStandings('A', db.matches, db.pairs);
    expect(stA.isComplete).toBe(true);
    expect(stA.hasUnresolvedTie).toBe(false);
    expect(stA.rows.map((r) => r.pairId)).toEqual(['A1', 'A2', 'A3', 'A4']);

    const tieDb = createFreshSeedData();
    tieDb.matches.m4.status = 'finished';
    tieDb.matches.m4.winnerSide = 'A';
    tieDb.matches.m4.sets[0] = { a: 21, b: 19, pointHistory: [], initialServe: null };

    tieDb.matches.m6.status = 'finished';
    tieDb.matches.m6.winnerSide = 'A';
    tieDb.matches.m6.sets[0] = { a: 21, b: 19, pointHistory: [], initialServe: null };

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

describe('Round 5 Court 2 smart schedule (Solution 3: early promotion + open-play fallback)', () => {
  const finishMatch = (
    db: ReturnType<typeof createFreshSeedData>,
    id: string,
    winner: 'A' | 'B',
    a = 21,
    b = 14
  ) => {
    db.matches[id].status = 'finished';
    db.matches[id].winnerSide = winner;
    db.matches[id].actualMainRef = db.matches[id].defaultMainRef ?? 'Hiếu';
    db.matches[id].sets[0] = { a, b, pointHistory: [], initialServe: null };
  };

  it('promotes m12 (Phân Hạng) to Round 5 Court 2 when A4 is locked 0-3 after R4', () => {
    const db = createFreshSeedData();
    // Group A pre-m9: m1(A1>A2), m2(A3>A4), m3(A1>A3), m5(A2>A4), m7(A1>A4) -> A4 is 0-3
    finishMatch(db, 'm1', 'A');
    finishMatch(db, 'm2', 'A');
    finishMatch(db, 'm3', 'A');
    finishMatch(db, 'm5', 'A');
    finishMatch(db, 'm7', 'A');
    // Group B finished: m4(B1>B2), m6(B2>B3), m8(B1>B3) -> B1 2-0, B2 1-1, B3 0-2
    finishMatch(db, 'm4', 'A');
    finishMatch(db, 'm6', 'A');
    finishMatch(db, 'm8', 'A');

    const early = getEarlyLockedGroupARanks(db);
    expect(early.groupAExceptM9Done).toBe(true);
    expect(early.lockedRank1?.id).toBe('A1');
    expect(early.lockedRank4?.id).toBe('A4');

    const planBefore = computeRound5Court2Plan(db);
    expect(planBefore.mode).toBe('ready_promote_m12');
    expect(planBefore.candidateMatchId).toBe('m12');
    expect(planBefore.pairA?.pair?.id).toBe('A4');
    expect(planBefore.pairB?.pair?.id).toBe('B3');

    const promoted = applyRound5Court2Promotion(db, 'm12');
    expect(promoted.applied).toBe(true);
    expect(promoted.db.matches.m12.round).toBe(5);
    expect(promoted.db.matches.m12.court).toBe(2);
    expect(promoted.db.matches.m13.round).toBe(6);

    const transitions = computeCourtTransitions(promoted.db);
    expect(transitions['1'].currentMatchId).toBe('m9');
    expect(transitions['1'].screenState).toBe('handoff');
    expect(transitions['2'].currentMatchId).toBe('m12');
    expect(transitions['2'].screenState).toBe('handoff');
    expect(transitions['1'].activeRefName).toBeTruthy();
    expect(transitions['2'].activeRefName).toBeTruthy();
    expect(transitions['1'].activeRefName).not.toBe(transitions['2'].activeRefName);

    const reverted = revertRound5Court2PromotionOnDB(promoted.db);
    expect(reverted.applied).toBe(true);
    expect(reverted.db.matches.m12.round).toBe(6);
    expect(reverted.db.matches.m13.round).toBe(7);
  });

  it('promotes m10 (BK1) to Round 5 Court 2 when only A1 is locked 3-0 and A4 is 1-2', () => {
    const db = createFreshSeedData();
    // m1(A1>A2), m2(A4>A3), m3(A1>A3), m5(A2>A4), m7(A1>A4) -> A1 is 3-0, A4 is 1-2, A2 1-1, A3 0-2
    finishMatch(db, 'm1', 'A');
    finishMatch(db, 'm2', 'B');
    finishMatch(db, 'm3', 'A');
    finishMatch(db, 'm5', 'A');
    finishMatch(db, 'm7', 'A');
    // Group B finished
    finishMatch(db, 'm4', 'A');
    finishMatch(db, 'm6', 'A');
    finishMatch(db, 'm8', 'A');

    const early = getEarlyLockedGroupARanks(db);
    expect(early.lockedRank1?.id).toBe('A1');
    expect(early.lockedRank4).toBeNull();

    const plan = computeRound5Court2Plan(db);
    expect(plan.mode).toBe('ready_promote_m10');
    expect(plan.candidateMatchId).toBe('m10');
    expect(plan.pairA?.pair?.id).toBe('A1');
    expect(plan.pairB?.pair?.id).toBe('B2');

    const promoted = applyRound5Court2Promotion(db, 'm10');
    expect(promoted.applied).toBe(true);
    expect(promoted.db.matches.m10.round).toBe(5);
    expect(promoted.db.matches.m10.court).toBe(2);
    expect(promoted.db.matches.m11.round).toBe(6);
    expect(promoted.db.courts['1'].queue).not.toContain('m10');
    expect(promoted.db.courts['2'].queue[4]).toBe('m10');

    const transitions = computeCourtTransitions(promoted.db);
    expect(transitions['2'].currentMatchId).toBe('m10');
    expect(transitions['2'].screenState).toBe('handoff');
    expect(transitions['2'].activeRefName).toBeTruthy();
    expect(transitions['2'].activeRefName).not.toBe(transitions['1'].activeRefName);
  });

  it('falls back to open-play with idle pairs when Group A is contested before m9', () => {
    const db = createFreshSeedData();
    // m1(A1>A2), m2(A4>A3), m3(A3>A1), m5(A2>A4), m7(A1>A4) -> A1 2-1, A4 1-2, A2 1-1, A3 1-1
    finishMatch(db, 'm1', 'A');
    finishMatch(db, 'm2', 'B');
    finishMatch(db, 'm3', 'B');
    finishMatch(db, 'm5', 'A');
    finishMatch(db, 'm7', 'A');
    finishMatch(db, 'm4', 'A');
    finishMatch(db, 'm6', 'A');
    finishMatch(db, 'm8', 'A');

    const early = getEarlyLockedGroupARanks(db);
    expect(early.lockedRank1).toBeNull();
    expect(early.lockedRank4).toBeNull();

    const plan = computeRound5Court2Plan(db);
    expect(plan.mode).toBe('open_play_locked');
    expect(plan.candidateMatchId).toBeNull();
    expect(plan.suggestedOpenPlayPairs).toHaveLength(2);
    const suggestedIds = plan.suggestedOpenPlayPairs.map((p) => p.id);
    expect(suggestedIds).not.toContain('A2');
    expect(suggestedIds).not.toContain('A3');
    // B2 rested in Round 4 so should be prioritized first
    expect(suggestedIds[0]).toBe('B2');
  });

  it('never mistakes 1st place for 4th place when finished matches have null winnerSide (0-0 T-B)', () => {
    const db = createFreshSeedData();
    // Simulate finished status with missing winnerSide (e.g. score edited without winner)
    ['m1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7', 'm8'].forEach((id) => {
      db.matches[id].status = 'finished';
      db.matches[id].winnerSide = null;
      db.matches[id].sets[0] = { a: 21, b: 14, pointHistory: [], initialServe: null };
    });

    const early = getEarlyLockedGroupARanks(db);
    expect(early.groupAExceptM9Done).toBe(false);
    expect(early.lockedRank1).toBeNull();
    expect(early.lockedRank4).toBeNull();

    // Even rank:A:4 must remain unresolved (never resolve to A1!)
    expect(resolvePair('rank:A:4', db).pair).toBeNull();
    expect(resolvePair('rank:A:1', db).pair).toBeNull();

    const plan = computeRound5Court2Plan(db);
    expect(plan.mode).toBe('pending_preview');
    expect(plan.candidateMatchId).toBeNull();
  });

  it('excludes A2 and A3 (playing m9) from early Round 5 promotion even under manualGroupOrder', () => {
    const db = createFreshSeedData();
    ['m1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7', 'm8'].forEach((id) => finishMatch(db, id, 'A'));
    // Admin places A2 1st and A3 4th manually before m9 finishes
    db.tournament.manualGroupOrder.A = ['A2', 'A1', 'A4', 'A3'];

    const early = getEarlyLockedGroupARanks(db);
    expect(early.groupAExceptM9Done).toBe(true);
    expect(early.lockedRank1).toBeNull();
    expect(early.lockedRank4).toBeNull();

    const plan = computeRound5Court2Plan(db);
    expect(plan.mode).toBe('open_play_locked');
    expect(plan.candidateMatchId).toBeNull();
  });

  it('invalidates promoted m12 if Group A result changes so A4 is no longer locked 4th', () => {
    const db = createFreshSeedData();
    ['m1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7', 'm8'].forEach((id) => finishMatch(db, id, 'A'));

    const promoted = applyRound5Court2Promotion(db, 'm12');
    expect(promoted.applied).toBe(true);
    expect(isCurrentRound5PromotionStillValid(promoted.db)).toBe(true);

    // Now edit m5 (A2 vs A4) so A4 beats A2 (A4 becomes 1-2, no longer guaranteed 4th)
    promoted.db.matches.m5.winnerSide = 'B';
    promoted.db.matches.m5.sets[0] = { a: 14, b: 21, pointHistory: [], initialServe: null };

    expect(isCurrentRound5PromotionStillValid(promoted.db)).toBe(false);
    const reverted = revertRound5Court2PromotionOnDB(promoted.db);
    expect(reverted.applied).toBe(true);
    expect(reverted.db.matches.m12.round).toBe(6);
    expect(reverted.db.matches.m13.round).toBe(7);
  });

  it('ensures balanced Round 1-5 spacing: no pair plays 3 rounds in a row and no Group B pair rests 3 rounds in a row', () => {
    const db = createFreshSeedData();
    const maxConsecutive = (flags: boolean[]): number => {
      let best = 0;
      let cur = 0;
      for (const f of flags) {
        cur = f ? cur + 1 : 0;
        if (cur > best) best = cur;
      }
      return best;
    };

    for (const pair of Object.values(db.pairs)) {
      const playedFlags = [1, 2, 3, 4, 5].map((r) =>
        Object.values(db.matches).some(
          (m) => m.round === r && (m.pairASource === pair.id || m.pairBSource === pair.id)
        )
      );
      expect(maxConsecutive(playedFlags)).toBeLessThanOrEqual(2);

      if (pair.group === 'B') {
        const restFlags = playedFlags.map((p) => !p);
        expect(maxConsecutive(restFlags)).toBeLessThanOrEqual(2);
      }
    }
  });
});
