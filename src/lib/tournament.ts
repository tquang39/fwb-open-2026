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
import { MEDAL_STRUCTURE, type MedalTier } from './seed';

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

export function resolveMatchRules(match: Match, lateMode: boolean): MatchRules {
  if (
    lateMode &&
    (match.id === 'm10' || match.id === 'm11') &&
    match.status !== 'finished' &&
    match.currentSetIndex === 0
  ) {
    return {
      bestOf: 1,
      target: 21,
      cap: 25,
      switchAt: 11,
      isLateModeApplied: true,
    };
  }
  return {
    bestOf: match.bestOf,
    target: match.target,
    cap: match.cap,
    switchAt: match.switchAt,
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
  const isComplete = groupMatches.length === 3 && finishedMatches.length === 3;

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

  // Detect 3-way tie on all numeric criteria when group is complete
  const hasUnresolvedTie =
    isComplete &&
    rows.length === 3 &&
    rows[0].wins === rows[1].wins &&
    rows[1].wins === rows[2].wins &&
    rows[0].pointDiff === rows[1].pointDiff &&
    rows[1].pointDiff === rows[2].pointDiff &&
    rows[0].pointsFor === rows[1].pointsFor &&
    rows[1].pointsFor === rows[2].pointsFor;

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
    if (id === 'm7') return 'Thắng BK1';
    if (id === 'm8') return 'Thắng BK2';
    if (id === 'm9') return 'Thắng Tranh 5–6';
    return `Thắng ${id}`;
  }
  if (source.startsWith('loser:')) {
    const id = source.split(':')[1];
    if (id === 'm7') return 'Thua BK1';
    if (id === 'm8') return 'Thua BK2';
    if (id === 'm9') return 'Thua Tranh 5–6';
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
  const resolved = resolvePair(match.refPairSource, db);
  if (!resolved.pair) {
    return {
      mainRef: match.defaultMainRef ?? null,
      assistantRef: match.defaultAssistantRef ?? null,
    };
  }

  const [p0, p1] = resolved.pair.players;
  const counts = computeRefCounts(db.matches);
  const c0 = counts[p0] ?? 0;
  const c1 = counts[p1] ?? 0;

  if (c0 < c1) return { mainRef: p0, assistantRef: p1 };
  if (c1 < c0) return { mainRef: p1, assistantRef: p0 };

  // When tied, honor defaultMainRef if applicable
  if (match.defaultMainRef === p1) {
    return { mainRef: p1, assistantRef: p0 };
  }
  return { mainRef: p0, assistantRef: p1 };
}

export function areDependenciesMet(
  match: Match,
  db: TournamentDB
): { ready: boolean; blockingMatchIds: string[]; unresolvedTieGroups: GroupId[] } {
  const blockingMatchIds = (match.dependsOn ?? []).filter(
    (depId) => db.matches[depId]?.status !== 'finished'
  );

  const unresolvedTieGroups: GroupId[] = [];
  for (const src of [match.pairASource, match.pairBSource, match.refPairSource]) {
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

  (['1', '2'] as CourtId[]).forEach((courtId) => {
    const court = db.courts[courtId];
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
          nextMatch.actualMainRef ?? court.activeRefName ?? nextMatch.defaultMainRef ?? null,
        assistantRefName:
          nextMatch.actualAssistantRef ??
          court.assistantRefName ??
          nextMatch.defaultAssistantRef ??
          null,
      };
      return;
    }

    const depCheck = areDependenciesMet(nextMatch, db);
    const isBypassed = court.waitBypassedMatchId === nextMatchId;

    if (depCheck.ready || isBypassed) {
      const refPair = resolvePair(nextMatch.refPairSource, db).pair;
      const alreadyOnSameHandoff =
        court.currentMatchId === nextMatchId &&
        court.screenState === 'handoff' &&
        court.activeRefName &&
        court.assistantRefName &&
        (!refPair ||
          (refPair.players.includes(court.activeRefName) &&
            refPair.players.includes(court.assistantRefName)));

      if (alreadyOnSameHandoff) {
        result[courtId] = {
          currentMatchId: nextMatchId,
          screenState: 'handoff',
          activeRefName: court.activeRefName,
          assistantRefName: court.assistantRefName,
        };
      } else {
        const suggested = suggestNextRef(nextMatch, db);
        result[courtId] = {
          currentMatchId: nextMatchId,
          screenState: 'handoff',
          activeRefName: suggested.mainRef,
          assistantRefName: suggested.assistantRef,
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
  const m9 = db.matches.m9;
  const m10 = db.matches.m10;
  const m11 = db.matches.m11;
  const isFullPodiumReady = m10?.status === 'finished' && m11?.status === 'finished';

  const sources: Record<1 | 2 | 3 | 4 | 5 | 6, string> = {
    1: 'winner:m10',
    2: 'loser:m10',
    3: 'winner:m11',
    4: 'loser:m11',
    5: 'winner:m9',
    6: 'loser:m9',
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

  const mapByRank: Record<1 | 2 | 3 | 4 | 5 | 6, ResolvedPairResult> = {
    1: getSidePair(m10, 'winner'),
    2: getSidePair(m10, 'loser'),
    3: getSidePair(m11, 'winner'),
    4: getSidePair(m11, 'loser'),
    5: getSidePair(m9, 'winner'),
    6: getSidePair(m9, 'loser'),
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
