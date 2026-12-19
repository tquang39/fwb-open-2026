import { describe, expect, it } from 'vitest';
import { createFreshSeedData, DEFAULT_REFEREE_POOL, getPlayersFromPairs } from '../seed';
import {
  areDependenciesMet,
  computeCourtTransitions,
  computeMatchRefPlan,
  computePodium,
  computeStandings,
  doPairsSharePlayer,
  findPlayerPairIds,
  getMatchBusyPairIds,
  resolveMatchRules,
  resolvePair,
  validateRefereePool,
} from '../tournament';

function maxConsecutive(flags: boolean[]): number {
  let best = 0;
  let cur = 0;
  for (const f of flags) {
    cur = f ? cur + 1 : 0;
    if (cur > best) best = cur;
  }
  return best;
}

describe('8-pair / 17-match tournament logic (Lưu plays B2 & B4)', () => {
  it('deduplicates dual-pair players in player directory and reports all pairIds', () => {
    const db = createFreshSeedData();
    const players = getPlayersFromPairs(db.pairs);
    expect(players).toHaveLength(15);

    const luuEntries = players.filter((p) => p.name === 'Lưu');
    expect(luuEntries).toHaveLength(1);
    expect(luuEntries[0].pairIds).toEqual(['B2', 'B4']);
    expect(luuEntries[0].partners).toEqual(['Bình', 'Ny Lưu']);
    expect(findPlayerPairIds('Lưu', db.pairs)).toEqual(['B2', 'B4']);
  });

  it('schedules 11 group matches across Rounds 1–6 with no pair or Lưu playing 3 in a row and skips B2 vs B4', () => {
    const db = createFreshSeedData();
    const groupMatches = Object.values(db.matches).filter(
      (m) => m.stage === 'group_a' || m.stage === 'group_b'
    );
    expect(groupMatches).toHaveLength(11);

    // No match pairs B2 against B4 (or any two pairs sharing a player)
    for (const m of groupMatches) {
      const pA = db.pairs[m.pairASource];
      const pB = db.pairs[m.pairBSource];
      expect(doPairsSharePlayer(pA, pB)).toBe(false);
    }

    // No player or pair plays twice in the same round
    for (let r = 1; r <= 6; r += 1) {
      const ms = groupMatches.filter((m) => m.round === r);
      const seenPlayers = new Set<string>();
      for (const m of ms) {
        const pA = db.pairs[m.pairASource];
        const pB = db.pairs[m.pairBSource];
        for (const name of [...pA.players, ...pB.players]) {
          expect(seenPlayers.has(name)).toBe(false);
          seenPlayers.add(name);
        }
      }
    }

    // Every pair plays <= 2 consecutive rounds
    for (const pair of Object.values(db.pairs)) {
      const flags = [1, 2, 3, 4, 5, 6].map((r) =>
        groupMatches.some(
          (m) => m.round === r && (m.pairASource === pair.id || m.pairBSource === pair.id)
        )
      );
      expect(maxConsecutive(flags)).toBeLessThanOrEqual(2);
    }

    // Lưu personally (across B2 + B4) plays 4 matches and max 2 consecutive
    const luuFlags = [1, 2, 3, 4, 5, 6].map((r) =>
      groupMatches.some(
        (m) =>
          m.round === r &&
          (['B2', 'B4'].includes(m.pairASource) || ['B2', 'B4'].includes(m.pairBSource))
      )
    );
    expect(luuFlags.filter(Boolean)).toHaveLength(4);
    expect(maxConsecutive(luuFlags)).toBeLessThanOrEqual(2);
  });

  it('assigns conflict-free referees from DEFAULT_REFEREE_POOL across Rounds 1–6 and never assigns a busy dual-pair player', () => {
    const db = createFreshSeedData();
    const plan = computeMatchRefPlan(db);
    const poolSet = new Set(DEFAULT_REFEREE_POOL);

    for (let r = 1; r <= 6; r += 1) {
      const roundMatches = Object.values(db.matches).filter((m) => m.round === r);
      const busyPairs = getMatchBusyPairIds(roundMatches, db);
      const usedRefs = new Set<string>();

      for (const m of roundMatches) {
        const refName = plan[m.id];
        expect(refName).toBeTruthy();
        expect(poolSet.has(refName!)).toBe(true);
        expect(usedRefs.has(refName!)).toBe(false);
        usedRefs.add(refName!);

        const refPairIds = findPlayerPairIds(refName!, db.pairs);
        expect(refPairIds.some((pid) => busyPairs.has(pid))).toBe(false);
      }
    }

    const validation = validateRefereePool(DEFAULT_REFEREE_POOL, db);
    expect(validation.status).toBe('optimal');
    expect(validation.distinctPairCount).toBe(6);
    expect(validation.uncoveredGroupRounds).toHaveLength(0);
  });

  it('ranks Group B by winRate -> avgPointDiff -> avgPointsFor (2-0 beats 2-1)', () => {
    const db = createFreshSeedData();
    const finish = (id: string, winner: 'A' | 'B', aPts: number, bPts: number) => {
      db.matches[id].status = 'finished';
      db.matches[id].winnerSide = winner;
      db.matches[id].sets[0] = { a: aPts, b: bPts, pointHistory: [], initialServe: null };
    };

    // m4: B1 vs B2 -> B2 wins (21-15)
    finish('m4', 'B', 15, 21);
    // m6: B3 vs B4 -> B3 wins (21-19)
    finish('m6', 'A', 21, 19);
    // m8: B1 vs B3 -> B1 wins (21-17)
    finish('m8', 'A', 21, 17);
    // m10: B1 vs B4 -> B1 wins (21-18)
    finish('m10', 'A', 21, 18);
    // m11: B3 vs B2 -> B2 wins (21-16)
    finish('m11', 'B', 16, 21);

    // Records: B2 = 2-0 (100%), B1 = 2-1 (66.7%), B3 = 1-2 (33.3%), B4 = 0-2 (0%)
    const stB = computeStandings('B', db.matches, db.pairs);
    expect(stB.isComplete).toBe(true);
    expect(stB.usesRateRanking).toBe(true);
    expect(stB.sharedPlayerAdjustment).toBeNull();
    expect(stB.rows.map((r) => r.pairId)).toEqual(['B2', 'B1', 'B3', 'B4']);
    expect(stB.rows[0].winRate).toBe(1);
    expect(stB.rows[1].winRate).toBeCloseTo(2 / 3, 6);
  });

  it('applies Top-2 shared-player priority rule: keeps #1 of Lưu, promotes #3 to Nhì B, demotes #2 of Lưu to Hạng 3 B', () => {
    const db = createFreshSeedData();
    const finish = (id: string, winner: 'A' | 'B', aPts: number, bPts: number) => {
      db.matches[id].status = 'finished';
      db.matches[id].winnerSide = winner;
      db.matches[id].sets[0] = { a: aPts, b: bPts, pointHistory: [], initialServe: null };
    };

    // B2 beats B1 (21-10) & B3 (21-15) -> 2-0, avgDiff = +8.5
    // B4 beats B3 (21-16) & B1 (21-18) -> 2-0, avgDiff = +4.0
    // B1 beats B3 (21-19) -> 1-2
    // B3 -> 0-3
    finish('m4', 'B', 10, 21); // B2 wins
    finish('m6', 'B', 16, 21); // B4 wins
    finish('m8', 'A', 21, 19); // B1 wins
    finish('m10', 'B', 18, 21); // B4 wins
    finish('m11', 'B', 15, 21); // B2 wins

    const stB = computeStandings('B', db.matches, db.pairs);
    expect(stB.isComplete).toBe(true);
    expect(stB.sharedPlayerAdjustment).toEqual({
      keptPairId: 'B2',
      demotedPairId: 'B4',
      promotedPairId: 'B1',
      sharedPlayer: 'Lưu',
    });
    expect(stB.rows.map((r) => r.pairId)).toEqual(['B2', 'B1', 'B4', 'B3']);
    expect(resolvePair('rank:B:1', db).pair?.id).toBe('B2');
    expect(resolvePair('rank:B:2', db).pair?.id).toBe('B1');
    expect(resolvePair('rank:B:3', db).pair?.id).toBe('B4');
    expect(resolvePair('rank:B:4', db).pair?.id).toBe('B3');
  });

  it('guards m15 to wait for m14 when both B2 and B4 finish in Bottom 2 (no concurrent Lưu)', () => {
    const db = createFreshSeedData();
    const finish = (id: string, winner: 'A' | 'B', aPts: number, bPts: number) => {
      db.matches[id].status = 'finished';
      db.matches[id].winnerSide = winner;
      db.matches[id].sets[0] = { a: aPts, b: bPts, pointHistory: [], initialServe: null };
    };

    // Finish Group A (A1 > A2 > A3 > A4)
    finish('m1', 'A', 21, 15);
    finish('m2', 'A', 21, 15);
    finish('m3', 'A', 21, 15);
    finish('m5', 'A', 21, 15);
    finish('m7', 'A', 21, 15);
    finish('m9', 'A', 21, 15);

    // Finish Group B so B1 & B3 are Top 2, and B2 & B4 are Bottom 2 (0-2)
    finish('m4', 'A', 21, 12); // B1 > B2
    finish('m6', 'A', 21, 14); // B3 > B4
    finish('m8', 'A', 21, 18); // B1 > B3
    finish('m10', 'A', 21, 16); // B1 > B4
    finish('m11', 'A', 21, 15); // B3 > B2

    // Finish semis m12, m13 so Court 1 -> m14, Court 2 -> m15
    finish('m12', 'A', 21, 15);
    finish('m13', 'A', 21, 15);

    const dep15 = areDependenciesMet(db.matches.m15, db);
    expect(dep15.ready).toBe(false);
    expect(dep15.blockingMatchIds).toContain('m14');

    const transitions = computeCourtTransitions(db);
    expect(transitions['1'].currentMatchId).toBe('m14');
    expect(transitions['1'].screenState).toBe('handoff');
    expect(transitions['2'].currentMatchId).toBe('m15');
    expect(transitions['2'].screenState).toBe('waiting');
  });

  it('computes full 8-rank podium once m14–m17 finish and preserves 1-set-21 rules', () => {
    const db = createFreshSeedData();
    const finish = (id: string, winner: 'A' | 'B', aPts: number, bPts: number) => {
      db.matches[id].status = 'finished';
      db.matches[id].winnerSide = winner;
      db.matches[id].sets[0] = { a: aPts, b: bPts, pointHistory: [], initialServe: null };
    };

    for (const id of ['m1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7', 'm8', 'm9', 'm10', 'm11']) {
      finish(id, 'A', 21, 15);
    }
    finish('m12', 'A', 21, 15);
    finish('m13', 'B', 15, 21);
    finish('m14', 'A', 21, 16);
    finish('m15', 'B', 18, 21);
    finish('m16', 'A', 21, 17);
    finish('m17', 'B', 19, 21);

    expect(resolveMatchRules(db.matches.m16, true)).toEqual({
      bestOf: 1,
      target: 21,
      cap: null,
      switchAt: 11,
      isLateModeApplied: false,
    });

    const podium = computePodium(db);
    expect(podium.isFullPodiumReady).toBe(true);
    expect(podium.entries).toHaveLength(8);
    expect(podium.entries.map((e) => e.tier.rank)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  });
});
