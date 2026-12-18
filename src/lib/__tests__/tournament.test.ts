import { describe, expect, it } from 'vitest';
import { createFreshSeedData } from '../seed';
import {
  computeCourtTransitions,
  computePodium,
  computeRefCounts,
  computeStandings,
  resolveMatchRules,
  resolvePair,
  suggestNextRef,
} from '../tournament';

describe('tournament standings, lateMode, refs, and cross-court transitions', () => {
  it('ranks group standings by Wins -> Diff -> Points For -> H2H and detects 3-way exact tie', () => {
    const db = createFreshSeedData();
    // Group A normal resolution: A1 beats A2 (21-15), A2 beats A3 (21-10), A1 beats A3 (21-18)
    db.matches.m1.status = 'finished';
    db.matches.m1.winnerSide = 'A';
    db.matches.m1.sets[0].a = 21;
    db.matches.m1.sets[0].b = 15;

    db.matches.m3.status = 'finished';
    db.matches.m3.winnerSide = 'A';
    db.matches.m3.sets[0].a = 21;
    db.matches.m3.sets[0].b = 10;

    db.matches.m5.status = 'finished';
    db.matches.m5.winnerSide = 'A';
    db.matches.m5.sets[0].a = 21;
    db.matches.m5.sets[0].b = 18;

    const stA = computeStandings('A', db.matches, db.pairs);
    expect(stA.isComplete).toBe(true);
    expect(stA.hasUnresolvedTie).toBe(false);
    expect(stA.rows.map((r) => r.pairId)).toEqual(['A1', 'A2', 'A3']);

    // 3-way exact tie: A1 beats A2 21-19, A2 beats A3 21-19, A3 beats A1 21-19
    const tieDb = createFreshSeedData();
    tieDb.matches.m1.status = 'finished';
    tieDb.matches.m1.winnerSide = 'A';
    tieDb.matches.m1.sets[0] = { a: 21, b: 19, pointHistory: [], initialServe: null };

    tieDb.matches.m3.status = 'finished';
    tieDb.matches.m3.winnerSide = 'A';
    tieDb.matches.m3.sets[0] = { a: 21, b: 19, pointHistory: [], initialServe: null };

    tieDb.matches.m5.status = 'finished';
    tieDb.matches.m5.winnerSide = 'B';
    tieDb.matches.m5.sets[0] = { a: 19, b: 21, pointHistory: [], initialServe: null };

    const tieResult = computeStandings('A', tieDb.matches, tieDb.pairs);
    expect(tieResult.hasUnresolvedTie).toBe(true);

    // Resolving rank:A:1 stays unresolved until manualGroupOrder is set
    expect(resolvePair('rank:A:1', tieDb).pair).toBeNull();
    tieDb.tournament.manualGroupOrder.A = ['A3', 'A1', 'A2'];
    expect(resolvePair('rank:A:1', tieDb).pair?.id).toBe('A3');
  });

  it('applies lateMode to m10 & m11 only when not finished and on Set 1', () => {
    const db = createFreshSeedData();
    const m10 = db.matches.m10;
    expect(resolveMatchRules(m10, false)).toMatchObject({ bestOf: 3, target: 15, cap: 17 });
    expect(resolveMatchRules(m10, true)).toMatchObject({
      bestOf: 1,
      target: 21,
      cap: 25,
      isLateModeApplied: true,
    });

    m10.currentSetIndex = 1;
    expect(resolveMatchRules(m10, true)).toMatchObject({
      bestOf: 3,
      target: 15,
      isLateModeApplied: false,
    });
  });

  it('tracks mainRefCount and auto-swaps to lesser-used referee in Playoff', () => {
    const db = createFreshSeedData();
    // Finish Group A with A3 at rank 3; Quang Tùng was mainRef in m1
    db.matches.m1.status = 'finished';
    db.matches.m1.winnerSide = 'A';
    db.matches.m1.actualMainRef = 'Quang Tùng';
    db.matches.m1.sets[0] = { a: 21, b: 10, pointHistory: [], initialServe: null };

    db.matches.m3.status = 'finished';
    db.matches.m3.winnerSide = 'A';
    db.matches.m3.actualMainRef = 'Hiếu';
    db.matches.m3.sets[0] = { a: 21, b: 10, pointHistory: [], initialServe: null };

    db.matches.m5.status = 'finished';
    db.matches.m5.winnerSide = 'A';
    db.matches.m5.actualMainRef = 'Thắng Nguyễn';
    db.matches.m5.sets[0] = { a: 21, b: 12, pointHistory: [], initialServe: null };

    const counts = computeRefCounts(db.matches);
    expect(counts['Quang Tùng']).toBe(1);
    expect(counts['Ngânn'] ?? 0).toBe(0);

    // m7 uses rank:A:3 (A3 = Ngânn & Quang Tùng) -> should suggest Ngânn as mainRef!
    const sug = suggestNextRef(db.matches.m7, db);
    expect(sug.mainRef).toBe('Ngânn');
    expect(sug.assistantRef).toBe('Quang Tùng');
  });

  it('simulates full 11-match cross-court transitions accurately', () => {
    const db = createFreshSeedData();

    // Finish Group A (m1, m3, m5) BEFORE m6 finishes -> Court 1 enters WAITING for m7!
    (['m1', 'm3', 'm5'] as const).forEach((id) => {
      db.matches[id].status = 'finished';
      db.matches[id].winnerSide = 'A';
      db.matches[id].actualMainRef = db.matches[id].defaultMainRef ?? null;
      db.matches[id].sets[0] = { a: 21, b: 12, pointHistory: [], initialServe: null };
    });
    (['m2', 'm4'] as const).forEach((id) => {
      db.matches[id].status = 'finished';
      db.matches[id].winnerSide = 'A';
      db.matches[id].actualMainRef = db.matches[id].defaultMainRef ?? null;
      db.matches[id].sets[0] = { a: 21, b: 12, pointHistory: [], initialServe: null };
    });

    const tAfterM5 = computeCourtTransitions(db);
    expect(tAfterM5['1'].currentMatchId).toBe('m7');
    expect(tAfterM5['1'].screenState).toBe('waiting');
    expect(tAfterM5['2'].currentMatchId).toBe('m6');
    expect(tAfterM5['2'].screenState).toBe('handoff');

    // Now finish m6 -> BOTH Court 1 (m7) and Court 2 (m8) unlock to handoff!
    db.matches.m6.status = 'finished';
    db.matches.m6.winnerSide = 'A';
    db.matches.m6.actualMainRef = 'Phạm Đức Lưu';
    db.matches.m6.sets[0] = { a: 21, b: 12, pointHistory: [], initialServe: null };

    const tAfterM6 = computeCourtTransitions(db);
    expect(tAfterM6['1'].screenState).toBe('handoff');
    expect(tAfterM6['1'].activeRefName).toBe('Ngânn'); // A3 member who didn't ref m1
    expect(tAfterM6['2'].screenState).toBe('handoff');
    expect(tAfterM6['2'].activeRefName).toBe('Đỗ Huyền'); // B3 member who didn't ref m2

    // Finish m7 BEFORE m8 -> Court 1 enters WAITING for m9; Court 2 still on m8
    db.matches.m7.status = 'finished';
    db.matches.m7.winnerSide = 'A';
    db.matches.m7.sets[0] = { a: 21, b: 14, pointHistory: [], initialServe: null };
    const tAfterM7 = computeCourtTransitions(db);
    expect(tAfterM7['1'].currentMatchId).toBe('m9');
    expect(tAfterM7['1'].screenState).toBe('waiting');

    // Finish m8 -> Court 1 wakes up m9 (handoff), Court 2 enters WAITING for m11 (rest round 5!)
    db.matches.m8.status = 'finished';
    db.matches.m8.winnerSide = 'A';
    db.matches.m8.sets[0] = { a: 21, b: 15, pointHistory: [], initialServe: null };
    const tAfterM8 = computeCourtTransitions(db);
    expect(tAfterM8['1'].currentMatchId).toBe('m9');
    expect(tAfterM8['1'].screenState).toBe('handoff');
    expect(tAfterM8['2'].currentMatchId).toBe('m11');
    expect(tAfterM8['2'].screenState).toBe('waiting');

    // Finish m9 -> BOTH m10 (Court 1) and m11 (Court 2) unlock to handoff simultaneously!
    db.matches.m9.status = 'finished';
    db.matches.m9.winnerSide = 'A';
    db.matches.m9.sets[0] = { a: 21, b: 18, pointHistory: [], initialServe: null };
    const tAfterM9 = computeCourtTransitions(db);
    expect(tAfterM9['1'].currentMatchId).toBe('m10');
    expect(tAfterM9['1'].screenState).toBe('handoff');
    expect(tAfterM9['2'].currentMatchId).toBe('m11');
    expect(tAfterM9['2'].screenState).toBe('handoff');

    // Finish m10 & m11 -> both completed & full podium ready
    db.matches.m10.status = 'finished';
    db.matches.m10.winnerSide = 'A';
    db.matches.m11.status = 'finished';
    db.matches.m11.winnerSide = 'B';
    const tEnd = computeCourtTransitions(db);
    expect(tEnd['1'].screenState).toBe('completed');
    expect(tEnd['2'].screenState).toBe('completed');

    const podium = computePodium(db);
    expect(podium.isFullPodiumReady).toBe(true);
    expect(podium.entries).toHaveLength(6);
  });
});
