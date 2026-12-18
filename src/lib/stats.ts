import type { Side, TournamentDB } from '../types/tournament';
import { formatPairPlayers, resolvePair } from './tournament';

export interface FunStats {
  mostThrillingMatch: {
    matchId: string;
    label: string;
    pairNames: string;
    tieCount: number;
    margin: number;
    scoreText: string;
  } | null;
  longestStreak: {
    pairName: string;
    streak: number;
    matchLabel: string;
  } | null;
  topScoringPair: {
    pairId: string;
    pairName: string;
    totalPoints: number;
    matchesPlayed: number;
  } | null;
}

export function computeFunStats(db: TournamentDB): FunStats {
  const matches = Object.values(db.matches);
  const finishedOrActive = matches.filter(
    (m) => m.status === 'finished' || (m.sets ?? []).some((s) => (s.pointHistory?.length ?? 0) > 0)
  );

  let mostThrillingMatch: FunStats['mostThrillingMatch'] = null;
  let longestStreak: FunStats['longestStreak'] = null;
  const pairPoints = new Map<string, { totalPoints: number; matchesPlayed: number }>();

  for (const m of finishedOrActive) {
    const resA = resolvePair(m.pairASource, db);
    const resB = resolvePair(m.pairBSource, db);
    const nameA = resA.displayName;
    const nameB = resB.displayName;

    let matchTieCount = 0;
    let totalA = 0;
    let totalB = 0;
    const setScores: string[] = [];

    for (const s of m.sets ?? []) {
      const history = s.pointHistory ?? [];
      let ra = 0;
      let rb = 0;
      let currentRunSide: Side | null = null;
      let currentRun = 0;

      if (history.length > 0) {
        for (const winner of history) {
          if (winner === 'A') ra += 1;
          else rb += 1;
          if (ra === rb && ra > 0) {
            matchTieCount += 1;
          }

          if (winner === currentRunSide) {
            currentRun += 1;
          } else {
            currentRunSide = winner;
            currentRun = 1;
          }

          const runPairName = currentRunSide === 'A' ? nameA : nameB;
          if (!longestStreak || currentRun > longestStreak.streak) {
            longestStreak = {
              pairName: runPairName,
              streak: currentRun,
              matchLabel: m.label,
            };
          }
        }
      }

      const finalA = s.a ?? ra;
      const finalB = s.b ?? rb;
      totalA += finalA;
      totalB += finalB;
      if (finalA > 0 || finalB > 0) {
        setScores.push(`${finalA}–${finalB}`);
      }
    }

    if (m.status === 'finished') {
      if (resA.pair) {
        const prev = pairPoints.get(resA.pair.id) ?? { totalPoints: 0, matchesPlayed: 0 };
        pairPoints.set(resA.pair.id, {
          totalPoints: prev.totalPoints + totalA,
          matchesPlayed: prev.matchesPlayed + 1,
        });
      }
      if (resB.pair) {
        const prev = pairPoints.get(resB.pair.id) ?? { totalPoints: 0, matchesPlayed: 0 };
        pairPoints.set(resB.pair.id, {
          totalPoints: prev.totalPoints + totalB,
          matchesPlayed: prev.matchesPlayed + 1,
        });
      }

      const margin = Math.abs(totalA - totalB);
      if (
        !mostThrillingMatch ||
        matchTieCount > mostThrillingMatch.tieCount ||
        (matchTieCount === mostThrillingMatch.tieCount && margin < mostThrillingMatch.margin)
      ) {
        mostThrillingMatch = {
          matchId: m.id,
          label: m.label,
          pairNames: `${nameA} vs ${nameB}`,
          tieCount: matchTieCount,
          margin,
          scoreText: setScores.join(', '),
        };
      }
    }
  }

  let topScoringPair: FunStats['topScoringPair'] = null;
  for (const [pairId, info] of pairPoints.entries()) {
    const pair = db.pairs[pairId];
    if (!pair) continue;
    if (!topScoringPair || info.totalPoints > topScoringPair.totalPoints) {
      topScoringPair = {
        pairId,
        pairName: formatPairPlayers(pair),
        totalPoints: info.totalPoints,
        matchesPlayed: info.matchesPlayed,
      };
    }
  }

  return {
    mostThrillingMatch,
    longestStreak,
    topScoringPair,
  };
}
