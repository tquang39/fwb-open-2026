import type {
  CourtId,
  CourtState,
  GroupId,
  Match,
  MatchRules,
  Pair,
  Side,
  TournamentDB,
} from '../types/tournament';
import { DEFAULT_REFEREE_POOL, MEDAL_STRUCTURE, type MedalTier } from './seed';

const EPS = 1e-9;

export interface StandingRow {
  pairId: string;
  pair: Pair;
  played: number;
  wins: number;
  losses: number;
  pointsFor: number;
  pointsAgainst: number;
  pointDiff: number;
  winRate: number;
  avgPointDiff: number;
  avgPointsFor: number;
  isDemotedBySharedPlayer?: boolean;
  isPromotedBySharedPlayer?: boolean;
}

export interface SharedPlayerAdjustment {
  keptPairId: string;
  demotedPairId: string;
  promotedPairId: string;
  sharedPlayer: string;
}

export interface GroupStandingsResult {
  group: GroupId;
  rows: StandingRow[];
  isComplete: boolean;
  hasUnresolvedTie: boolean;
  isManualOrder: boolean;
  usesRateRanking: boolean;
  sharedPlayerAdjustment: SharedPlayerAdjustment | null;
  hasBottomSharedPlayerConflict: boolean;
}

export interface ResolvedPairResult {
  pair: Pair | null;
  placeholder: string;
  displayName: string;
}

export function resolveMatchRules(_match?: Match, _lateMode?: boolean): MatchRules {
  return {
    bestOf: 1,
    target: 21,
    cap: null,
    switchAt: 11,
    isLateModeApplied: false,
  };
}

export function getMatchTotalPoints(match: Match): { a: number; b: number } {
  let a = 0;
  let b = 0;
  for (const s of match.sets ?? []) {
    a += s.a ?? 0;
    b += s.b ?? 0;
  }
  return { a, b };
}

export function findPlayerPairIds(
  playerName: string,
  pairs: Record<string, Pair>
): string[] {
  return Object.values(pairs)
    .sort((a, b) => a.id.localeCompare(b.id))
    .filter((pair) => pair.players.includes(playerName))
    .map((pair) => pair.id);
}

export function findPlayerPairId(
  playerName: string,
  pairs: Record<string, Pair>
): string | null {
  return findPlayerPairIds(playerName, pairs)[0] ?? null;
}

export function getSharedPlayerName(p1: Pair, p2: Pair): string | null {
  for (const name of p1.players) {
    if (p2.players.includes(name)) return name;
  }
  return null;
}

export function doPairsSharePlayer(p1: Pair, p2: Pair): boolean {
  return getSharedPlayerName(p1, p2) !== null;
}

function isPlayerBusyInPairs(
  playerName: string,
  pairs: Record<string, Pair>,
  busyPairIds: Set<string>
): boolean {
  const pids = findPlayerPairIds(playerName, pairs);
  if (pids.length === 0) return true;
  return pids.some((pid) => busyPairIds.has(pid));
}

export function computeStandings(
  group: GroupId,
  matches: Record<string, Match>,
  pairs: Record<string, Pair>,
  manualOrder: string[] | null = null
): GroupStandingsResult {
  const groupPairs = Object.values(pairs)
    .filter((p) => p.group === group)
    .sort((a, b) => a.id.localeCompare(b.id));
  const statsMap = new Map<string, StandingRow>();

  for (const pair of groupPairs) {
    statsMap.set(pair.id, {
      pairId: pair.id,
      pair,
      played: 0,
      wins: 0,
      losses: 0,
      pointsFor: 0,
      pointsAgainst: 0,
      pointDiff: 0,
      winRate: 0,
      avgPointDiff: 0,
      avgPointsFor: 0,
    });
  }

  let expectedMatches = 0;
  let hasSharedPlayerInGroup = false;
  for (let i = 0; i < groupPairs.length; i += 1) {
    for (let j = i + 1; j < groupPairs.length; j += 1) {
      if (doPairsSharePlayer(groupPairs[i], groupPairs[j])) {
        hasSharedPlayerInGroup = true;
      } else {
        expectedMatches += 1;
      }
    }
  }
  const usesRateRanking = hasSharedPlayerInGroup;

  const stageKey = group === 'A' ? 'group_a' : 'group_b';
  const groupMatches = Object.values(matches).filter((m) => m.stage === stageKey);
  const finishedMatches = groupMatches.filter((m) => m.status === 'finished');
  const isComplete =
    expectedMatches > 0 &&
    groupMatches.length === expectedMatches &&
    finishedMatches.length === expectedMatches;

  for (const m of finishedMatches) {
    const rowA = statsMap.get(m.pairASource);
    const rowB = statsMap.get(m.pairBSource);
    const pts = getMatchTotalPoints(m);

    if (rowA) {
      rowA.played += 1;
      rowA.pointsFor += pts.a;
      rowA.pointsAgainst += pts.b;
      rowA.pointDiff = rowA.pointsFor - rowA.pointsAgainst;
      if (m.winnerSide === 'A') rowA.wins += 1;
      else if (m.winnerSide === 'B') rowA.losses += 1;
      rowA.winRate = rowA.played > 0 ? rowA.wins / rowA.played : 0;
      rowA.avgPointDiff = rowA.played > 0 ? rowA.pointDiff / rowA.played : 0;
      rowA.avgPointsFor = rowA.played > 0 ? rowA.pointsFor / rowA.played : 0;
    }

    if (rowB) {
      rowB.played += 1;
      rowB.pointsFor += pts.b;
      rowB.pointsAgainst += pts.a;
      rowB.pointDiff = rowB.pointsFor - rowB.pointsAgainst;
      if (m.winnerSide === 'B') rowB.wins += 1;
      else if (m.winnerSide === 'A') rowB.losses += 1;
      rowB.winRate = rowB.played > 0 ? rowB.wins / rowB.played : 0;
      rowB.avgPointDiff = rowB.played > 0 ? rowB.pointDiff / rowB.played : 0;
      rowB.avgPointsFor = rowB.played > 0 ? rowB.pointsFor / rowB.played : 0;
    }
  }

  const rows = Array.from(statsMap.values());

  // Check manual override first
  const validManual =
    manualOrder &&
    manualOrder.length === groupPairs.length &&
    groupPairs.every((p) => manualOrder.includes(p.id));

  if (validManual && manualOrder) {
    rows.sort((x, y) => manualOrder.indexOf(x.pairId) - manualOrder.indexOf(y.pairId));
    const hasBottomSharedPlayerConflict =
      rows.length >= 4 && doPairsSharePlayer(rows[2].pair, rows[3].pair);
    return {
      group,
      rows,
      isComplete,
      hasUnresolvedTie: false,
      isManualOrder: true,
      usesRateRanking,
      sharedPlayerAdjustment: null,
      hasBottomSharedPlayerConflict,
    };
  }

  const findHeadToHeadWinner = (id1: string, id2: string): string | null => {
    const h2h = finishedMatches.find(
      (m) =>
        (m.pairASource === id1 && m.pairBSource === id2) ||
        (m.pairASource === id2 && m.pairBSource === id1)
    );
    if (!h2h || !h2h.winnerSide) return null;
    return h2h.winnerSide === 'A' ? h2h.pairASource : h2h.pairBSource;
  };

  rows.sort((a, b) => {
    if (usesRateRanking) {
      if (Math.abs(b.winRate - a.winRate) > EPS) return b.winRate - a.winRate;
      if (Math.abs(b.avgPointDiff - a.avgPointDiff) > EPS) {
        return b.avgPointDiff - a.avgPointDiff;
      }
      if (Math.abs(b.avgPointsFor - a.avgPointsFor) > EPS) {
        return b.avgPointsFor - a.avgPointsFor;
      }
    } else {
      if (b.wins !== a.wins) return b.wins - a.wins;
      if (b.pointDiff !== a.pointDiff) return b.pointDiff - a.pointDiff;
      if (b.pointsFor !== a.pointsFor) return b.pointsFor - a.pointsFor;
    }
    const h2hWinner = findHeadToHeadWinner(a.pairId, b.pairId);
    if (h2hWinner === a.pairId) return -1;
    if (h2hWinner === b.pairId) return 1;
    return a.pairId.localeCompare(b.pairId);
  });

  // Detect 3-way (or more) tie on all numeric criteria when group is complete
  let hasUnresolvedTie = false;
  if (isComplete && rows.length >= 3) {
    for (let i = 0; i <= rows.length - 3; i += 1) {
      const r0 = rows[i];
      const r1 = rows[i + 1];
      const r2 = rows[i + 2];
      const tied = usesRateRanking
        ? Math.abs(r0.winRate - r1.winRate) <= EPS &&
          Math.abs(r1.winRate - r2.winRate) <= EPS &&
          Math.abs(r0.avgPointDiff - r1.avgPointDiff) <= EPS &&
          Math.abs(r1.avgPointDiff - r2.avgPointDiff) <= EPS &&
          Math.abs(r0.avgPointsFor - r1.avgPointsFor) <= EPS &&
          Math.abs(r1.avgPointsFor - r2.avgPointsFor) <= EPS
        : r0.wins === r1.wins &&
          r1.wins === r2.wins &&
          r0.pointDiff === r1.pointDiff &&
          r1.pointDiff === r2.pointDiff &&
          r0.pointsFor === r1.pointsFor &&
          r1.pointsFor === r2.pointsFor;
      if (tied) {
        hasUnresolvedTie = true;
        break;
      }
    }
  }

  // Top-2 Shared Player Priority Rule:
  // If both pairs sharing a player finish Top 2, keep #1 in Top 2, promote #3 to #2,
  // and demote the lower-ranked shared-player pair to #3.
  let sharedPlayerAdjustment: SharedPlayerAdjustment | null = null;
  if (rows.length >= 3 && doPairsSharePlayer(rows[0].pair, rows[1].pair)) {
    const sharedPlayer = getSharedPlayerName(rows[0].pair, rows[1].pair)!;
    const promoteIdx = rows.findIndex(
      (r, idx) => idx >= 2 && !doPairsSharePlayer(rows[0].pair, r.pair)
    );
    if (promoteIdx >= 2) {
      const demoted = rows[1];
      const promoted = rows[promoteIdx];
      rows.splice(promoteIdx, 1);
      rows.splice(1, 0, promoted);
      demoted.isDemotedBySharedPlayer = true;
      promoted.isPromotedBySharedPlayer = true;
      sharedPlayerAdjustment = {
        keptPairId: rows[0].pairId,
        demotedPairId: demoted.pairId,
        promotedPairId: promoted.pairId,
        sharedPlayer,
      };
    }
  }

  const hasBottomSharedPlayerConflict =
    rows.length >= 4 && doPairsSharePlayer(rows[2].pair, rows[3].pair);

  return {
    group,
    rows,
    isComplete,
    hasUnresolvedTie,
    isManualOrder: false,
    usesRateRanking,
    sharedPlayerAdjustment,
    hasBottomSharedPlayerConflict,
  };
}

export function formatPairPlayers(pair: Pair): string {
  return `${pair.players[0]} – ${pair.players[1]}`;
}

export function getSourcePlaceholder(source: string): string {
  if (source.startsWith('rank:')) {
    const [, group, rankStr] = source.split(':');
    const rankNum = Number.parseInt(rankStr ?? '1', 10);
    if (rankNum === 1) return `Nhất Bảng ${group}`;
    if (rankNum === 2) return `Nhì Bảng ${group}`;
    return `Hạng ${rankNum} Bảng ${group}`;
  }
  if (source.startsWith('winner:')) {
    const id = source.split(':')[1];
    if (id === 'm12') return 'Thắng BK1';
    if (id === 'm13') return 'Thắng BK2';
    if (id === 'm14') return 'Thắng Tranh Hạng 5–6';
    if (id === 'm15') return 'Thắng Tranh Hạng 7–8';
    if (id === 'm16') return 'Thắng Chung kết';
    if (id === 'm17') return 'Thắng Tranh Hạng 3';
    return `Thắng ${id}`;
  }
  if (source.startsWith('loser:')) {
    const id = source.split(':')[1];
    if (id === 'm12') return 'Thua BK1';
    if (id === 'm13') return 'Thua BK2';
    if (id === 'm14') return 'Thua Tranh Hạng 5–6';
    if (id === 'm15') return 'Thua Tranh Hạng 7–8';
    if (id === 'm16') return 'Thua Chung kết';
    if (id === 'm17') return 'Thua Tranh Hạng 3';
    return `Thua ${id}`;
  }
  return source;
}

export function resolvePair(source: string, db: TournamentDB): ResolvedPairResult {
  const placeholder = getSourcePlaceholder(source);

  if (db.pairs[source]) {
    const pair = db.pairs[source];
    return { pair, placeholder: pair.id, displayName: formatPairPlayers(pair) };
  }

  if (source.startsWith('rank:')) {
    const [, groupRaw, rankStr] = source.split(':');
    const group = (groupRaw === 'B' ? 'B' : 'A') as GroupId;
    const rank = Number.parseInt(rankStr ?? '1', 10);
    const standing = computeStandings(
      group,
      db.matches,
      db.pairs,
      db.tournament.manualGroupOrder?.[group] ?? null
    );
    if (standing.isComplete && !standing.hasUnresolvedTie) {
      const targetRow = standing.rows[rank - 1];
      if (targetRow) {
        return {
          pair: targetRow.pair,
          placeholder,
          displayName: formatPairPlayers(targetRow.pair),
        };
      }
    }
    return { pair: null, placeholder, displayName: placeholder };
  }

  if (source.startsWith('winner:') || source.startsWith('loser:')) {
    const [kind, matchId] = source.split(':');
    const refMatch = db.matches[matchId];
    if (refMatch && refMatch.status === 'finished' && refMatch.winnerSide) {
      const targetSide: Side =
        kind === 'winner' ? refMatch.winnerSide : refMatch.winnerSide === 'A' ? 'B' : 'A';
      const targetSource = targetSide === 'A' ? refMatch.pairASource : refMatch.pairBSource;
      const resolved = resolvePair(targetSource, db);
      return {
        pair: resolved.pair,
        placeholder,
        displayName: resolved.pair ? formatPairPlayers(resolved.pair) : placeholder,
      };
    }
    return { pair: null, placeholder, displayName: placeholder };
  }

  return { pair: null, placeholder, displayName: placeholder };
}

export function getMatchBusyPairIds(matches: Match[], db: TournamentDB): Set<string> {
  const busy = new Set<string>();
  for (const m of matches) {
    const resA = resolvePair(m.pairASource, db);
    const resB = resolvePair(m.pairBSource, db);
    if (resA.pair) busy.add(resA.pair.id);
    if (resB.pair) busy.add(resB.pair.id);
  }
  return busy;
}

export function getAvailableRefCandidates(
  match: Match,
  db: TournamentDB,
  excludeRefNames: string[] = []
): { poolFree: string[]; backupFree: string[] } {
  const pool =
    db.tournament.refereePool && db.tournament.refereePool.length > 0
      ? db.tournament.refereePool
      : DEFAULT_REFEREE_POOL;

  const roundMatches = Object.values(db.matches).filter((m) => m.round === match.round);
  const busyPairIds = getMatchBusyPairIds(roundMatches, db);

  const cid = String(match.court) as CourtId;
  const otherCid: CourtId = cid === '1' ? '2' : '1';
  const otherCourt = db.courts[otherCid];
  const otherMatch = otherCourt?.currentMatchId ? db.matches[otherCourt.currentMatchId] : null;

  const excluded = new Set(excludeRefNames);
  if (match.id === db.courts[cid]?.currentMatchId) {
    if (
      otherMatch &&
      otherMatch.id !== match.id &&
      (otherCourt.screenState === 'in_progress' || otherCourt.screenState === 'handoff')
    ) {
      for (const pid of getMatchBusyPairIds([otherMatch], db)) {
        busyPairIds.add(pid);
      }
    }
    if (
      (otherCourt?.screenState === 'in_progress' || otherCourt?.screenState === 'handoff') &&
      otherCourt.activeRefName
    ) {
      excluded.add(otherCourt.activeRefName);
    }
  }

  const poolSet = new Set(pool);
  const poolFree = pool.filter((name) => {
    if (excluded.has(name)) return false;
    return !isPlayerBusyInPairs(name, db.pairs, busyPairIds);
  });

  const allUniquePlayers = Array.from(
    new Set(
      Object.values(db.pairs)
        .sort((a, b) => a.id.localeCompare(b.id))
        .flatMap((p) => p.players)
    )
  );

  const backupFree = allUniquePlayers.filter((name) => {
    if (poolSet.has(name) || excluded.has(name)) return false;
    return !isPlayerBusyInPairs(name, db.pairs, busyPairIds);
  });

  return { poolFree, backupFree };
}

export function computeMatchRefPlan(db: TournamentDB): Record<string, string | null> {
  const pool =
    db.tournament.refereePool && db.tournament.refereePool.length > 0
      ? db.tournament.refereePool
      : DEFAULT_REFEREE_POOL;

  const allUniquePlayers = Array.from(
    new Set(
      Object.values(db.pairs)
        .sort((a, b) => a.id.localeCompare(b.id))
        .flatMap((p) => p.players)
    )
  );

  const plan: Record<string, string | null> = {};
  const projectedCounts: Record<string, number> = {};
  const lastRefByCourt: Record<CourtId, { name: string; round: number } | null> = {
    '1': null,
    '2': null,
  };

  for (let r = 1; r <= 9; r += 1) {
    const roundMatches = Object.values(db.matches)
      .filter((m) => m.round === r)
      .sort((a, b) => a.court - b.court);

    const usedInRound = new Set<string>();

    // Pass 1: Lock in matches already in progress or finished with actualMainRef
    for (const m of roundMatches) {
      if ((m.status === 'finished' || m.status === 'in_progress') && m.actualMainRef) {
        const cid = String(m.court) as CourtId;
        plan[m.id] = m.actualMainRef;
        usedInRound.add(m.actualMainRef);
        projectedCounts[m.actualMainRef] = (projectedCounts[m.actualMainRef] ?? 0) + 1;
        lastRefByCourt[cid] = { name: m.actualMainRef, round: r };
      }
    }

    // Pass 2: Assign remaining matches in round r
    for (const m of roundMatches) {
      if (m.id in plan) continue;

      const resA = resolvePair(m.pairASource, db);
      const resB = resolvePair(m.pairBSource, db);
      if (!resA.pair || !resB.pair) {
        plan[m.id] = null;
        continue;
      }

      const cid = String(m.court) as CourtId;
      const otherCid: CourtId = cid === '1' ? '2' : '1';
      const busyPairIds = getMatchBusyPairIds(roundMatches, db);
      const excluded = new Set(usedInRound);

      if (m.id === db.courts[cid]?.currentMatchId) {
        const otherCourt = db.courts[otherCid];
        const otherMatch = otherCourt?.currentMatchId
          ? db.matches[otherCourt.currentMatchId]
          : null;
        if (
          otherMatch &&
          otherMatch.id !== m.id &&
          (otherCourt.screenState === 'in_progress' || otherCourt.screenState === 'handoff')
        ) {
          for (const pid of getMatchBusyPairIds([otherMatch], db)) {
            busyPairIds.add(pid);
          }
        }
        if (otherCourt?.screenState === 'in_progress' && otherCourt.activeRefName) {
          excluded.add(otherCourt.activeRefName);
        }
      }

      const isCandidateFree = (name: string) => {
        if (excluded.has(name)) return false;
        return !isPlayerBusyInPairs(name, db.pairs, busyPairIds);
      };

      let candidates = pool.filter(isCandidateFree);
      const usingPool = candidates.length > 0;
      if (!usingPool) {
        candidates = allUniquePlayers.filter(isCandidateFree);
      }

      const orderSource = usingPool ? pool : allUniquePlayers;
      const prevOnCourt = lastRefByCourt[cid];
      const stickyRef = prevOnCourt && prevOnCourt.round === r - 1 ? prevOnCourt.name : null;
      candidates.sort((a, b) => {
        const diff = (projectedCounts[a] ?? 0) - (projectedCounts[b] ?? 0);
        if (diff !== 0) return diff;
        if (stickyRef) {
          if (a === stickyRef && b !== stickyRef) return -1;
          if (b === stickyRef && a !== stickyRef) return 1;
        }
        return orderSource.indexOf(a) - orderSource.indexOf(b);
      });

      const chosen = candidates[0] ?? null;
      plan[m.id] = chosen;
      if (chosen) {
        usedInRound.add(chosen);
        projectedCounts[chosen] = (projectedCounts[chosen] ?? 0) + 1;
        lastRefByCourt[cid] = { name: chosen, round: r };
      }
    }
  }

  return plan;
}

export interface RefereePoolValidation {
  poolSize: number;
  distinctPairCount: number;
  duplicatePairIds: string[];
  uncoveredGroupRounds: number[];
  guaranteedAllPlayoffs: boolean;
  status: 'optimal' | 'warning' | 'insufficient';
  message: string;
}

export function validateRefereePool(
  pool: string[],
  db: TournamentDB
): RefereePoolValidation {
  const uniquePool = Array.from(new Set(pool));
  const totalPairCount = Object.keys(db.pairs).length;
  const pairCounts = new Map<string, number>();

  for (const name of uniquePool) {
    const pids = findPlayerPairIds(name, db.pairs);
    for (const pid of pids) {
      pairCounts.set(pid, (pairCounts.get(pid) ?? 0) + 1);
    }
  }

  const distinctPairCount = pairCounts.size;
  const duplicatePairIds = Array.from(pairCounts.entries())
    .filter(([, count]) => count > 1)
    .map(([pid]) => pid);

  const uncoveredGroupRounds: number[] = [];
  for (let r = 1; r <= 6; r += 1) {
    const roundMatches = Object.values(db.matches).filter((m) => m.round === r);
    const busyPairIds = getMatchBusyPairIds(roundMatches, db);
    const freeCount = uniquePool.filter(
      (name) => !isPlayerBusyInPairs(name, db.pairs, busyPairIds)
    ).length;
    if (freeCount < roundMatches.length) {
      uncoveredGroupRounds.push(r);
    }
  }

  const guaranteedAllPlayoffs = distinctPairCount >= 6;
  const status: 'optimal' | 'warning' | 'insufficient' =
    uncoveredGroupRounds.length > 0
      ? 'insufficient'
      : distinctPairCount >= 6
      ? 'optimal'
      : 'warning';

  let message = '';
  if (status === 'optimal') {
    message = `Tối ưu (${distinctPairCount}/${totalPairCount} cặp): đủ trọng tài rảnh cho mọi lượt vòng bảng & vòng Knock-out.`;
    if (duplicatePairIds.length > 0) {
      message += ` Lưu ý: cặp ${duplicatePairIds.join(', ')} đang chọn cả 2 người.`;
    }
  } else if (status === 'warning') {
    message = `Đủ vòng bảng, nhưng chỉ phủ ${distinctPairCount}/${totalPairCount} cặp nên vòng Knock-out có thể thiếu người nếu 4 cặp này cùng đánh.`;
  } else {
    message = `Thiếu trọng tài ở Lượt ${uncoveredGroupRounds.join(', ')} vòng bảng — cần thêm VĐV ở cặp đang nghỉ lượt đó.`;
  }

  return {
    poolSize: uniquePool.length,
    distinctPairCount,
    duplicatePairIds,
    uncoveredGroupRounds,
    guaranteedAllPlayoffs,
    status,
    message,
  };
}

export function computeRefCounts(matches: Record<string, Match>): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const m of Object.values(matches)) {
    if (m.status === 'finished' && m.actualMainRef) {
      counts[m.actualMainRef] = (counts[m.actualMainRef] ?? 0) + 1;
    }
  }
  return counts;
}

export function suggestNextRef(
  match: Match,
  db: TournamentDB
): { mainRef: string | null; assistantRef: string | null } {
  const plan = computeMatchRefPlan(db);
  return {
    mainRef: plan[match.id] ?? null,
    assistantRef: null,
  };
}

export function areDependenciesMet(
  match: Match,
  db: TournamentDB
): { ready: boolean; blockingMatchIds: string[]; unresolvedTieGroups: GroupId[] } {
  const blockingMatchIds = (match.dependsOn ?? []).filter(
    (depId) => db.matches[depId]?.status !== 'finished'
  );

  // Concurrent shared-player guard: if m15 and m14 share a player (e.g. both B2 & B4
  // finish in Bottom 2 of Group B), Court 2 waits until m14 finishes before calling m15.
  if (
    match.id === 'm15' &&
    db.matches.m14 &&
    db.matches.m14.status !== 'finished' &&
    !blockingMatchIds.includes('m14')
  ) {
    const m14Pairs = [
      resolvePair(db.matches.m14.pairASource, db).pair,
      resolvePair(db.matches.m14.pairBSource, db).pair,
    ].filter((p): p is Pair => Boolean(p));
    const m15Pairs = [
      resolvePair(match.pairASource, db).pair,
      resolvePair(match.pairBSource, db).pair,
    ].filter((p): p is Pair => Boolean(p));
    const sharesPlayer = m14Pairs.some((p1) =>
      m15Pairs.some((p2) => doPairsSharePlayer(p1, p2))
    );
    if (sharesPlayer) {
      blockingMatchIds.push('m14');
    }
  }

  const unresolvedTieGroups: GroupId[] = [];
  for (const src of [match.pairASource, match.pairBSource]) {
    if (src.startsWith('rank:')) {
      const grp = (src.split(':')[1] === 'B' ? 'B' : 'A') as GroupId;
      const standing = computeStandings(
        grp,
        db.matches,
        db.pairs,
        db.tournament.manualGroupOrder?.[grp] ?? null
      );
      if (standing.isComplete && standing.hasUnresolvedTie && !unresolvedTieGroups.includes(grp)) {
        unresolvedTieGroups.push(grp);
      }
    }
  }

  return {
    ready: blockingMatchIds.length === 0 && unresolvedTieGroups.length === 0,
    blockingMatchIds,
    unresolvedTieGroups,
  };
}

/**
 * Computes next state for BOTH Court 1 and Court 2 simultaneously from db.matches.
 */
export function computeCourtTransitions(db: TournamentDB): Record<CourtId, Partial<CourtState>> {
  const result: Record<CourtId, Partial<CourtState>> = {
    '1': {},
    '2': {},
  };

  const refPlan = computeMatchRefPlan(db);
  const assignedHandoffRefByCourt: Record<CourtId, string | null> = { '1': null, '2': null };

  (['1', '2'] as CourtId[]).forEach((courtId) => {
    const court = db.courts[courtId];
    const otherCid: CourtId = courtId === '1' ? '2' : '1';
    const nextMatchId = court.queue.find((mId) => db.matches[mId]?.status !== 'finished') ?? null;

    if (!nextMatchId) {
      result[courtId] = {
        currentMatchId: null,
        screenState: 'completed',
        activeRefName: null,
        assistantRefName: null,
        waitBypassedMatchId: null,
      };
      return;
    }

    const nextMatch = db.matches[nextMatchId];

    if (nextMatch.status === 'in_progress') {
      result[courtId] = {
        currentMatchId: nextMatchId,
        screenState: 'in_progress',
        activeRefName:
          nextMatch.actualMainRef ?? court.activeRefName ?? refPlan[nextMatchId] ?? null,
        assistantRefName: null,
      };
      return;
    }

    const depCheck = areDependenciesMet(nextMatch, db);
    const isBypassed = court.waitBypassedMatchId === nextMatchId;

    if (depCheck.ready || isBypassed) {
      const otherActive =
        assignedHandoffRefByCourt[otherCid] ??
        (db.courts[otherCid].screenState === 'in_progress'
          ? db.courts[otherCid].activeRefName
          : null);

      const busyInMatch = getMatchBusyPairIds([nextMatch], db);
      const isPlayingThisMatch = court.activeRefName
        ? findPlayerPairIds(court.activeRefName, db.pairs).some((pid) => busyInMatch.has(pid))
        : false;
      const duplicatesOther = Boolean(otherActive && court.activeRefName === otherActive);

      const alreadyOnSameHandoff =
        court.currentMatchId === nextMatchId &&
        court.screenState === 'handoff' &&
        Boolean(court.activeRefName) &&
        !isPlayingThisMatch &&
        !duplicatesOther;

      if (alreadyOnSameHandoff) {
        assignedHandoffRefByCourt[courtId] = court.activeRefName;
        result[courtId] = {
          currentMatchId: nextMatchId,
          screenState: 'handoff',
          activeRefName: court.activeRefName,
          assistantRefName: null,
        };
      } else {
        let chosen = refPlan[nextMatchId] ?? null;
        if (!chosen || (otherActive && chosen === otherActive)) {
          const candidates = getAvailableRefCandidates(
            nextMatch,
            db,
            otherActive ? [otherActive] : []
          );
          chosen = candidates.poolFree[0] ?? candidates.backupFree[0] ?? chosen;
        }
        assignedHandoffRefByCourt[courtId] = chosen;
        result[courtId] = {
          currentMatchId: nextMatchId,
          screenState: 'handoff',
          activeRefName: chosen,
          assistantRefName: null,
        };
      }
    } else {
      result[courtId] = {
        currentMatchId: nextMatchId,
        screenState: 'waiting',
        activeRefName: null,
        assistantRefName: null,
      };
    }
  });

  return result;
}

export interface PodiumEntry {
  tier: MedalTier;
  pair: Pair | null;
  displayName: string;
}

export function computePodium(db: TournamentDB): {
  isFullPodiumReady: boolean;
  entries: PodiumEntry[];
} {
  const m14 = db.matches.m14;
  const m15 = db.matches.m15;
  const m16 = db.matches.m16;
  const m17 = db.matches.m17;
  const isFullPodiumReady =
    m14?.status === 'finished' &&
    m15?.status === 'finished' &&
    m16?.status === 'finished' &&
    m17?.status === 'finished';

  const sources: Record<1 | 2 | 3 | 4 | 5 | 6 | 7 | 8, string> = {
    1: 'winner:m16',
    2: 'loser:m16',
    3: 'winner:m17',
    4: 'loser:m17',
    5: 'winner:m14',
    6: 'loser:m14',
    7: 'winner:m15',
    8: 'loser:m15',
  };

  const getSidePair = (match: Match | undefined, kind: 'winner' | 'loser'): ResolvedPairResult => {
    if (!match || match.status !== 'finished' || !match.winnerSide) {
      return {
        pair: null,
        placeholder: getSourcePlaceholder(`${kind}:${match?.id ?? ''}`),
        displayName: 'Chưa xác định',
      };
    }
    const side: Side =
      kind === 'winner' ? match.winnerSide : match.winnerSide === 'A' ? 'B' : 'A';
    const src = side === 'A' ? match.pairASource : match.pairBSource;
    return resolvePair(src, db);
  };

  const mapByRank: Record<1 | 2 | 3 | 4 | 5 | 6 | 7 | 8, ResolvedPairResult> = {
    1: getSidePair(m16, 'winner'),
    2: getSidePair(m16, 'loser'),
    3: getSidePair(m17, 'winner'),
    4: getSidePair(m17, 'loser'),
    5: getSidePair(m14, 'winner'),
    6: getSidePair(m14, 'loser'),
    7: getSidePair(m15, 'winner'),
    8: getSidePair(m15, 'loser'),
  };

  const entries: PodiumEntry[] = MEDAL_STRUCTURE.map((tier) => {
    const res = mapByRank[tier.rank];
    return {
      tier,
      pair: res.pair,
      displayName: res.pair ? formatPairPlayers(res.pair) : sources[tier.rank],
    };
  });

  return { isFullPodiumReady, entries };
}
