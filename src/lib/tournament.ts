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

export interface StandingRow {
  pairId: string;
  pair: Pair;
  played: number;
  wins: number;
  losses: number;
  pointsFor: number;
  pointsAgainst: number;
  pointDiff: number;
}

export interface GroupStandingsResult {
  group: GroupId;
  rows: StandingRow[];
  isComplete: boolean;
  hasUnresolvedTie: boolean;
  isManualOrder: boolean;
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

export function computeStandings(
  group: GroupId,
  matches: Record<string, Match>,
  pairs: Record<string, Pair>,
  manualOrder: string[] | null = null
): GroupStandingsResult {
  const groupPairs = Object.values(pairs).filter((p) => p.group === group);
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
    });
  }

  const stageKey = group === 'A' ? 'group_a' : 'group_b';
  const groupMatches = Object.values(matches).filter((m) => m.stage === stageKey);
  const finishedMatches = groupMatches.filter((m) => m.status === 'finished');
  const expectedMatches = (groupPairs.length * (groupPairs.length - 1)) / 2;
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
    }

    if (rowB) {
      rowB.played += 1;
      rowB.pointsFor += pts.b;
      rowB.pointsAgainst += pts.a;
      rowB.pointDiff = rowB.pointsFor - rowB.pointsAgainst;
      if (m.winnerSide === 'B') rowB.wins += 1;
      else if (m.winnerSide === 'A') rowB.losses += 1;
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
    return {
      group,
      rows,
      isComplete,
      hasUnresolvedTie: false,
      isManualOrder: true,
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
    if (b.wins !== a.wins) return b.wins - a.wins;
    if (b.pointDiff !== a.pointDiff) return b.pointDiff - a.pointDiff;
    if (b.pointsFor !== a.pointsFor) return b.pointsFor - a.pointsFor;
    const h2hWinner = findHeadToHeadWinner(a.pairId, b.pairId);
    if (h2hWinner === a.pairId) return -1;
    if (h2hWinner === b.pairId) return 1;
    return a.pairId.localeCompare(b.pairId);
  });

  // Detect 3-way (or more) tie on all numeric criteria when group is complete
  let hasUnresolvedTie = false;
  if (isComplete && rows.length >= 3) {
    for (let i = 0; i <= rows.length - 3; i += 1) {
      if (
        rows[i].wins === rows[i + 1].wins &&
        rows[i + 1].wins === rows[i + 2].wins &&
        rows[i].pointDiff === rows[i + 1].pointDiff &&
        rows[i + 1].pointDiff === rows[i + 2].pointDiff &&
        rows[i].pointsFor === rows[i + 1].pointsFor &&
        rows[i + 1].pointsFor === rows[i + 2].pointsFor
      ) {
        hasUnresolvedTie = true;
        break;
      }
    }
  }

  return {
    group,
    rows,
    isComplete,
    hasUnresolvedTie,
    isManualOrder: false,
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
    if (id === 'm10') return 'Thắng BK1';
    if (id === 'm11') return 'Thắng BK2';
    if (id === 'm12') return 'Thắng Phân Hạng';
    if (id === 'm13') return 'Thắng Tranh Hạng 5';
    return `Thắng ${id}`;
  }
  if (source.startsWith('loser:')) {
    const id = source.split(':')[1];
    if (id === 'm10') return 'Thua BK1';
    if (id === 'm11') return 'Thua BK2';
    if (id === 'm12') return 'Thua Phân Hạng';
    if (id === 'm13') return 'Thua Tranh Hạng 5';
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
    if (!standing.isComplete && group === 'A') {
      const early = getEarlyLockedGroupARanks(db);
      const lockedPair =
        rank === 1 ? early.lockedRank1 : rank === 4 ? early.lockedRank4 : null;
      if (lockedPair) {
        return {
          pair: lockedPair,
          placeholder,
          displayName: formatPairPlayers(lockedPair),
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

export function findPlayerPairId(
  playerName: string,
  pairs: Record<string, Pair>
): string | null {
  for (const pair of Object.values(pairs)) {
    if (pair.players.includes(playerName)) {
      return pair.id;
    }
  }
  return null;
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
    const pid = findPlayerPairId(name, db.pairs);
    return pid !== null && !busyPairIds.has(pid);
  });

  const allPlayers = Object.values(db.pairs)
    .sort((a, b) => a.id.localeCompare(b.id))
    .flatMap((p) => p.players);

  const backupFree = allPlayers.filter((name) => {
    if (poolSet.has(name) || excluded.has(name)) return false;
    const pid = findPlayerPairId(name, db.pairs);
    return pid !== null && !busyPairIds.has(pid);
  });

  return { poolFree, backupFree };
}

export function computeMatchRefPlan(db: TournamentDB): Record<string, string | null> {
  const pool =
    db.tournament.refereePool && db.tournament.refereePool.length > 0
      ? db.tournament.refereePool
      : DEFAULT_REFEREE_POOL;

  const allPlayers = Object.values(db.pairs)
    .sort((a, b) => a.id.localeCompare(b.id))
    .flatMap((p) => p.players);

  const plan: Record<string, string | null> = {};
  const projectedCounts: Record<string, number> = {};
  const lastRefByCourt: Record<CourtId, { name: string; round: number } | null> = {
    '1': null,
    '2': null,
  };

  for (let r = 1; r <= 8; r += 1) {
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
        const pid = findPlayerPairId(name, db.pairs);
        return pid !== null && !busyPairIds.has(pid);
      };

      let candidates = pool.filter(isCandidateFree);
      const usingPool = candidates.length > 0;
      if (!usingPool) {
        candidates = allPlayers.filter(isCandidateFree);
      }

      const orderSource = usingPool ? pool : allPlayers;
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
  const pairCounts = new Map<string, number>();

  for (const name of uniquePool) {
    const pid = findPlayerPairId(name, db.pairs);
    if (pid) {
      pairCounts.set(pid, (pairCounts.get(pid) ?? 0) + 1);
    }
  }

  const distinctPairCount = pairCounts.size;
  const duplicatePairIds = Array.from(pairCounts.entries())
    .filter(([, count]) => count > 1)
    .map(([pid]) => pid);

  const uncoveredGroupRounds: number[] = [];
  for (let r = 1; r <= 5; r += 1) {
    const roundMatches = Object.values(db.matches).filter((m) => m.round === r);
    const busyPairIds = getMatchBusyPairIds(roundMatches, db);
    const freeCount = uniquePool.filter((name) => {
      const pid = findPlayerPairId(name, db.pairs);
      return pid !== null && !busyPairIds.has(pid);
    }).length;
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
    message = `Tối ưu (${distinctPairCount}/7 cặp): đủ trọng tài rảnh cho mọi lượt vòng bảng & vòng Knock-out.`;
    if (duplicatePairIds.length > 0) {
      message += ` Lưu ý: cặp ${duplicatePairIds.join(', ')} đang chọn cả 2 người.`;
    }
  } else if (status === 'warning') {
    message = `Đủ vòng bảng, nhưng chỉ phủ ${distinctPairCount}/7 cặp nên vòng Knock-out có thể thiếu người nếu 4 cặp này cùng đánh.`;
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
      const currentRefPairId = court.activeRefName
        ? findPlayerPairId(court.activeRefName, db.pairs)
        : null;
      const isPlayingThisMatch = currentRefPairId !== null && busyInMatch.has(currentRefPairId);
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
  const m12 = db.matches.m12;
  const m13 = db.matches.m13;
  const m14 = db.matches.m14;
  const m15 = db.matches.m15;
  const isFullPodiumReady =
    m12?.status === 'finished' &&
    m13?.status === 'finished' &&
    m14?.status === 'finished' &&
    m15?.status === 'finished';

  const sources: Record<1 | 2 | 3 | 4 | 5 | 6 | 7, string> = {
    1: 'winner:m14',
    2: 'loser:m14',
    3: 'winner:m15',
    4: 'loser:m15',
    5: 'winner:m13',
    6: 'loser:m13',
    7: 'loser:m12',
  };

  // Handle direct lookup from match winner/loser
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

  const mapByRank: Record<1 | 2 | 3 | 4 | 5 | 6 | 7, ResolvedPairResult> = {
    1: getSidePair(m14, 'winner'),
    2: getSidePair(m14, 'loser'),
    3: getSidePair(m15, 'winner'),
    4: getSidePair(m15, 'loser'),
    5: getSidePair(m13, 'winner'),
    6: getSidePair(m13, 'loser'),
    7: getSidePair(m12, 'loser'),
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

export interface EarlyLockedGroupARanks {
  groupAExceptM9Done: boolean;
  lockedRank1: Pair | null;
  lockedRank4: Pair | null;
}

/**
 * Checks whether Group A rank 1 (3-0) or rank 4 (0-3) is already mathematically
 * locked after the first 5 Group A matches finish, before the final Group A match m9.
 */
export function getEarlyLockedGroupARanks(db: TournamentDB): EarlyLockedGroupARanks {
  const preM9GroupAMatches = Object.values(db.matches).filter(
    (m) => m.stage === 'group_a' && m.id !== 'm9'
  );
  const groupAExceptM9Done =
    preM9GroupAMatches.length === 5 &&
    preM9GroupAMatches.every(
      (m) => m.status === 'finished' && (m.winnerSide === 'A' || m.winnerSide === 'B')
    );
  if (!groupAExceptM9Done || db.matches.m9?.status === 'finished') {
    return {
      groupAExceptM9Done,
      lockedRank1: null,
      lockedRank4: null,
    };
  }

  const m9BusyPairIds = getMatchBusyPairIds(
    db.matches.m9 ? [db.matches.m9] : [],
    db
  );

  const standing = computeStandings(
    'A',
    db.matches,
    db.pairs,
    db.tournament.manualGroupOrder?.A ?? null
  );

  if (standing.isManualOrder) {
    const rank1Pair = standing.rows[0]?.pair ?? null;
    const rank4Pair = standing.rows[3]?.pair ?? null;
    return {
      groupAExceptM9Done: true,
      lockedRank1: rank1Pair && !m9BusyPairIds.has(rank1Pair.id) ? rank1Pair : null,
      lockedRank4: rank4Pair && !m9BusyPairIds.has(rank4Pair.id) ? rank4Pair : null,
    };
  }

  const lockedRank1 =
    standing.rows.find(
      (r) =>
        r.played === 3 &&
        r.wins === 3 &&
        r.losses === 0 &&
        !m9BusyPairIds.has(r.pairId)
    )?.pair ?? null;
  const lockedRank4 =
    standing.rows.find(
      (r) =>
        r.played === 3 &&
        r.wins === 0 &&
        r.losses === 3 &&
        !m9BusyPairIds.has(r.pairId)
    )?.pair ?? null;

  return {
    groupAExceptM9Done: true,
    lockedRank1,
    lockedRank4,
  };
}

export type Round5Court2Mode =
  | 'promoted_m12'
  | 'promoted_m10'
  | 'ready_promote_m12'
  | 'ready_promote_m10'
  | 'open_play_locked'
  | 'pending_preview'
  | 'round5_done';

export interface Round5Court2Plan {
  mode: Round5Court2Mode;
  candidateMatchId: 'm12' | 'm10' | null;
  promotedMatchId: 'm12' | 'm10' | null;
  pairA: ResolvedPairResult | null;
  pairB: ResolvedPairResult | null;
  idlePairs: Pair[];
  suggestedOpenPlayPairs: Pair[];
  headline: string;
  reason: string;
}

export function computeRound5Court2Plan(db: TournamentDB): Round5Court2Plan {
  const court2Name = db.courts['2']?.name ?? 'Sân 8';
  const round5Matches = Object.values(db.matches).filter((m) => m.round === 5);
  const busyRound5PairIds = getMatchBusyPairIds(round5Matches, db);

  const round4Matches = Object.values(db.matches).filter((m) => m.round === 4);
  const busyRound4PairIds = getMatchBusyPairIds(round4Matches, db);

  // Order idle pairs so pairs who already rested in Round 4 (e.g. B2) appear first
  const idlePairs = Object.values(db.pairs)
    .filter((p) => !busyRound5PairIds.has(p.id))
    .sort((a, b) => {
      const aRestedR4 = busyRound4PairIds.has(a.id) ? 1 : 0;
      const bRestedR4 = busyRound4PairIds.has(b.id) ? 1 : 0;
      if (aRestedR4 !== bRestedR4) return aRestedR4 - bRestedR4;
      return a.id.localeCompare(b.id);
    });

  const suggestedOpenPlayPairs = idlePairs.slice(0, 2);
  const m12 = db.matches.m12;
  const m10 = db.matches.m10;
  const m9 = db.matches.m9;

  if (m12?.round === 5 && m12?.court === 2) {
    const pairA = resolvePair(m12.pairASource, db);
    const pairB = resolvePair(m12.pairBSource, db);
    return {
      mode: 'promoted_m12',
      candidateMatchId: null,
      promotedMatchId: 'm12',
      pairA,
      pairB,
      idlePairs,
      suggestedOpenPlayPairs,
      headline: `${court2Name} đã đẩy sớm Trận Phân Hạng lên Lượt 5`,
      reason: `Hạng 4 Bảng A đã chốt sớm trước Trận 9 nên ${court2Name} đánh ngay ${pairA.displayName} gặp ${pairB.displayName} — không bỏ trống sân.`,
    };
  }

  if (m10?.round === 5 && m10?.court === 2) {
    const pairA = resolvePair(m10.pairASource, db);
    const pairB = resolvePair(m10.pairBSource, db);
    return {
      mode: 'promoted_m10',
      candidateMatchId: null,
      promotedMatchId: 'm10',
      pairA,
      pairB,
      idlePairs,
      suggestedOpenPlayPairs,
      headline: `${court2Name} đã đẩy sớm Bán kết 1 lên Lượt 5`,
      reason: `Nhất Bảng A đã chốt sớm trước Trận 9 nên ${court2Name} đánh ngay ${pairA.displayName} gặp ${pairB.displayName} — không bỏ trống sân.`,
    };
  }

  if (m9?.status === 'finished') {
    return {
      mode: 'round5_done',
      candidateMatchId: null,
      promotedMatchId: null,
      pairA: null,
      pairB: null,
      idlePairs,
      suggestedOpenPlayPairs,
      headline: `${court2Name} đã sẵn sàng vào vòng sau`,
      reason: 'Vòng bảng đã hoàn tất.',
    };
  }

  const stB = computeStandings(
    'B',
    db.matches,
    db.pairs,
    db.tournament.manualGroupOrder?.B ?? null
  );
  const earlyA = getEarlyLockedGroupARanks(db);

  if (stB.isComplete && !stB.hasUnresolvedTie && earlyA.groupAExceptM9Done) {
    if (earlyA.lockedRank4 && m12?.status === 'upcoming') {
      const pairA = resolvePair(m12.pairASource, db);
      const pairB = resolvePair(m12.pairBSource, db);
      return {
        mode: 'ready_promote_m12',
        candidateMatchId: 'm12',
        promotedMatchId: null,
        pairA,
        pairB,
        idlePairs,
        suggestedOpenPlayPairs,
        headline: `Có thể đẩy sớm Trận Phân Hạng lên ${court2Name} Lượt 5`,
        reason: `${formatPairPlayers(earlyA.lockedRank4)} chắc chắn Hạng 4 Bảng A (0–3) và Bảng B đã chốt Hạng 3. Có thể đánh ngay ${pairA.displayName} gặp ${pairB.displayName}.`,
      };
    }

    if (earlyA.lockedRank1 && m10?.status === 'upcoming') {
      const pairA = resolvePair(m10.pairASource, db);
      const pairB = resolvePair(m10.pairBSource, db);
      return {
        mode: 'ready_promote_m10',
        candidateMatchId: 'm10',
        promotedMatchId: null,
        pairA,
        pairB,
        idlePairs,
        suggestedOpenPlayPairs,
        headline: `Có thể đẩy sớm Bán kết 1 lên ${court2Name} Lượt 5`,
        reason: `${formatPairPlayers(earlyA.lockedRank1)} chắc chắn Nhất Bảng A (3–0) và Bảng B đã chốt Nhì B. Có thể đánh ngay ${pairA.displayName} gặp ${pairB.displayName}.`,
      };
    }

    return {
      mode: 'open_play_locked',
      candidateMatchId: null,
      promotedMatchId: null,
      pairA: null,
      pairB: null,
      idlePairs,
      suggestedOpenPlayPairs,
      headline: `${court2Name} mở giao lưu 12 phút (Lượt 5 · không tính điểm)`,
      reason:
        'Bảng A vẫn cần kết quả Trận 9 để chốt thứ hạng Nhất và Hạng 4 (chưa thể đẩy sớm trận chính thức). Mở sân giao lưu cho các cặp đang nghỉ giữ nhịp.',
    };
  }

  return {
    mode: 'pending_preview',
    candidateMatchId: null,
    promotedMatchId: null,
    pairA: null,
    pairB: null,
    idlePairs,
    suggestedOpenPlayPairs,
    headline: `${court2Name} Lượt 5 · Điều phối thông minh`,
    reason:
      'Sau Lượt 4, nếu Nhất A hoặc Hạng 4 A đã chốt chắc chắn trước Trận 9, hệ thống tự đẩy sớm Phân Hạng / BK1 lên sân này. Nếu Bảng A vẫn giằng co, mở sân giao lưu 12 phút cho các cặp rảnh.',
  };
}

export interface Round5PromotionResult {
  applied: boolean;
  db: TournamentDB;
  mutatedMatchIds: string[];
  mutatedQueues: boolean;
}

/**
 * Promotes `m12` (Phân Hạng) or `m10` (BK1) into Round 5 Court 2 when its teams
 * are mathematically locked before m9, cascading m13 or m11 up to Round 6.
 */
export function applyRound5Court2Promotion(
  db: TournamentDB,
  matchId: 'm12' | 'm10'
): Round5PromotionResult {
  if (db.matches.m9?.status === 'finished') {
    return { applied: false, db, mutatedMatchIds: [], mutatedQueues: false };
  }

  const plan = computeRound5Court2Plan(db);
  if (plan.candidateMatchId !== matchId) {
    return { applied: false, db, mutatedMatchIds: [], mutatedQueues: false };
  }

  const m9BusyPairIds = getMatchBusyPairIds(
    db.matches.m9 ? [db.matches.m9] : [],
    db
  );
  const pA = plan.pairA?.pair;
  const pB = plan.pairB?.pair;
  if (
    !pA ||
    !pB ||
    pA.id === pB.id ||
    m9BusyPairIds.has(pA.id) ||
    m9BusyPairIds.has(pB.id)
  ) {
    return { applied: false, db, mutatedMatchIds: [], mutatedQueues: false };
  }

  const targetMatch = db.matches[matchId];
  if (!targetMatch || targetMatch.status !== 'upcoming') {
    return { applied: false, db, mutatedMatchIds: [], mutatedQueues: false };
  }

  const nextMatches: Record<string, Match> = { ...db.matches };
  const nextCourts: Record<CourtId, CourtState> = {
    '1': { ...db.courts['1'], queue: [...db.courts['1'].queue] },
    '2': { ...db.courts['2'], queue: [...db.courts['2'].queue] },
  };
  const mutatedMatchIds: string[] = [];
  let mutatedQueues = false;

  if (matchId === 'm12') {
    nextMatches.m12 = {
      ...targetMatch,
      round: 5,
      court: 2,
      offsetStartMin: 54,
      offsetEndMin: 66,
      dependsOn: ['m1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7', 'm8'],
    };
    mutatedMatchIds.push('m12');

    if (nextMatches.m13 && nextMatches.m13.status === 'upcoming') {
      nextMatches.m13 = {
        ...nextMatches.m13,
        round: 6,
        offsetStartMin: 66,
        offsetEndMin: 79,
      };
      mutatedMatchIds.push('m13');
    }
  } else {
    nextMatches.m10 = {
      ...targetMatch,
      round: 5,
      court: 2,
      offsetStartMin: 54,
      offsetEndMin: 66,
      dependsOn: ['m1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7', 'm8'],
    };
    mutatedMatchIds.push('m10');

    if (nextMatches.m11 && nextMatches.m11.status === 'upcoming') {
      nextMatches.m11 = {
        ...nextMatches.m11,
        round: 6,
        offsetStartMin: 66,
        offsetEndMin: 79,
      };
      mutatedMatchIds.push('m11');
    }

    nextCourts['1'].queue = nextCourts['1'].queue.filter((id) => id !== 'm10');
    if (!nextCourts['2'].queue.includes('m10')) {
      const m12Idx = nextCourts['2'].queue.indexOf('m12');
      if (m12Idx >= 0) {
        nextCourts['2'].queue.splice(m12Idx, 0, 'm10');
      } else {
        nextCourts['2'].queue.push('m10');
      }
    }
    mutatedQueues = true;
  }

  return {
    applied: true,
    db: {
      ...db,
      matches: nextMatches,
      courts: nextCourts,
    },
    mutatedMatchIds,
    mutatedQueues,
  };
}

/**
 * Reverts an unstarted Round 5 Court 2 promotion back to the default Round 6/7 schedule.
 */
export function revertRound5Court2PromotionOnDB(db: TournamentDB): Round5PromotionResult {
  const nextMatches: Record<string, Match> = { ...db.matches };
  const nextCourts: Record<CourtId, CourtState> = {
    '1': { ...db.courts['1'], queue: [...db.courts['1'].queue] },
    '2': { ...db.courts['2'], queue: [...db.courts['2'].queue] },
  };
  const mutatedMatchIds: string[] = [];
  let mutatedQueues = false;

  const groupDeps = ['m1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7', 'm8', 'm9'];

  if (nextMatches.m12?.round === 5 && nextMatches.m12.status === 'upcoming') {
    nextMatches.m12 = {
      ...nextMatches.m12,
      round: 6,
      court: 2,
      offsetStartMin: 66,
      offsetEndMin: 79,
      dependsOn: [...groupDeps],
    };
    mutatedMatchIds.push('m12');

    if (nextMatches.m13?.round === 6 && nextMatches.m13.status === 'upcoming') {
      nextMatches.m13 = {
        ...nextMatches.m13,
        round: 7,
        offsetStartMin: 79,
        offsetEndMin: 92,
      };
      mutatedMatchIds.push('m13');
    }
  }

  if (nextMatches.m10?.round === 5 && nextMatches.m10.status === 'upcoming') {
    nextMatches.m10 = {
      ...nextMatches.m10,
      round: 6,
      court: 1,
      offsetStartMin: 66,
      offsetEndMin: 79,
      dependsOn: [...groupDeps],
    };
    mutatedMatchIds.push('m10');

    if (nextMatches.m11?.round === 6 && nextMatches.m11.status === 'upcoming') {
      nextMatches.m11 = {
        ...nextMatches.m11,
        round: 7,
        offsetStartMin: 79,
        offsetEndMin: 92,
      };
      mutatedMatchIds.push('m11');
    }

    nextCourts['2'].queue = nextCourts['2'].queue.filter((id) => id !== 'm10');
    if (!nextCourts['1'].queue.includes('m10')) {
      const m11Idx = nextCourts['1'].queue.indexOf('m11');
      if (m11Idx >= 0) {
        nextCourts['1'].queue.splice(m11Idx, 0, 'm10');
      } else {
        nextCourts['1'].queue.push('m10');
      }
    }
    mutatedQueues = true;
  }

  if (mutatedMatchIds.length === 0) {
    return { applied: false, db, mutatedMatchIds: [], mutatedQueues: false };
  }

  return {
    applied: true,
    db: {
      ...db,
      matches: nextMatches,
      courts: nextCourts,
    },
    mutatedMatchIds,
    mutatedQueues,
  };
}

/**
 * Verifies whether an unstarted promoted match (m12 or m10 in Round 5 Court 2)
 * is still mathematically valid after admin edits or manual order changes.
 */
export function isCurrentRound5PromotionStillValid(db: TournamentDB): boolean {
  const m12 = db.matches.m12;
  const m10 = db.matches.m10;
  const m9Finished = db.matches.m9?.status === 'finished';
  const m9BusyPairIds = getMatchBusyPairIds(
    db.matches.m9 ? [db.matches.m9] : [],
    db
  );

  const stB = computeStandings(
    'B',
    db.matches,
    db.pairs,
    db.tournament.manualGroupOrder?.B ?? null
  );
  const earlyA = getEarlyLockedGroupARanks(db);

  if (m12?.round === 5 && m12.court === 2 && m12.status === 'upcoming') {
    if (!stB.isComplete || stB.hasUnresolvedTie) return false;
    if (!m9Finished && (!earlyA.groupAExceptM9Done || !earlyA.lockedRank4)) {
      return false;
    }
    const pA = resolvePair(m12.pairASource, db).pair;
    const pB = resolvePair(m12.pairBSource, db).pair;
    if (!pA || !pB || pA.id === pB.id) return false;
    if (!m9Finished && (m9BusyPairIds.has(pA.id) || m9BusyPairIds.has(pB.id))) {
      return false;
    }
  }

  if (m10?.round === 5 && m10.court === 2 && m10.status === 'upcoming') {
    if (!stB.isComplete || stB.hasUnresolvedTie) return false;
    if (!m9Finished && (!earlyA.groupAExceptM9Done || !earlyA.lockedRank1)) {
      return false;
    }
    const pA = resolvePair(m10.pairASource, db).pair;
    const pB = resolvePair(m10.pairBSource, db).pair;
    if (!pA || !pB || pA.id === pB.id) return false;
    if (!m9Finished && (m9BusyPairIds.has(pA.id) || m9BusyPairIds.has(pB.id))) {
      return false;
    }
  }

  return true;
}
