import type {
  CourtId,
  Match,
  MatchStatus,
  Pair,
  TournamentDB,
} from '../types/tournament';
import { getMatchTotalPoints, resolvePair } from './tournament';

export type CelebrationIntensity = 'normal' | 'major' | 'championship';

export interface CelebrationMeta {
  badgeText: string;
  intensity: CelebrationIntensity;
}

export interface CelebrationPayload {
  id: string;
  courtName: string;
  matchLabel: string;
  badgeText: string;
  intensity: CelebrationIntensity;
  winnerPair: Pair | null;
  winnerName: string;
  loserName: string;
  winnerScore: number;
  loserScore: number;
  isUserWinner: boolean;
  myPlayerName: string | null;
}

export function getMatchCelebrationMeta(stage: string): CelebrationMeta {
  switch (stage) {
    case 'final':
      return { badgeText: 'VÔ ĐỊCH FWB OPEN 2026', intensity: 'championship' };
    case 'placement_34':
      return { badgeText: 'GIÀNH HẠNG BA · HCĐ', intensity: 'major' };
    case 'placement_56':
      return { badgeText: 'VÔ ĐỊCH CÚP PHONG CÁCH', intensity: 'major' };
    case 'semi_1':
    case 'semi_2':
      return { badgeText: 'VÀO CHUNG KẾT', intensity: 'major' };
    case 'play_in_567':
      return { badgeText: 'VÀO TRANH HẠNG 5', intensity: 'normal' };
    default:
      return { badgeText: 'CHIẾN THẮNG', intensity: 'normal' };
  }
}

export function buildCelebrationPayload(
  match: Match,
  db: TournamentDB,
  myPlayer: string | null
): CelebrationPayload | null {
  if (!match.winnerSide) return null;

  const resolvedA = resolvePair(match.pairASource, db);
  const resolvedB = resolvePair(match.pairBSource, db);
  const winnerResolved = match.winnerSide === 'A' ? resolvedA : resolvedB;
  const loserResolved = match.winnerSide === 'A' ? resolvedB : resolvedA;

  const pts = getMatchTotalPoints(match);
  const winnerScore = match.winnerSide === 'A' ? pts.a : pts.b;
  const loserScore = match.winnerSide === 'A' ? pts.b : pts.a;

  const courtId = String(match.court) as CourtId;
  const courtName = db.courts[courtId]?.name ?? `Sân ${match.court}`;
  const meta = getMatchCelebrationMeta(match.stage);
  const isUserWinner = Boolean(
    myPlayer && winnerResolved.pair?.players.includes(myPlayer)
  );

  return {
    id: match.id,
    courtName,
    matchLabel: match.label,
    badgeText: meta.badgeText,
    intensity: meta.intensity,
    winnerPair: winnerResolved.pair,
    winnerName: winnerResolved.displayName,
    loserName: loserResolved.displayName,
    winnerScore,
    loserScore,
    isUserWinner,
    myPlayerName: isUserWinner ? myPlayer : null,
  };
}

export function diffFinishedMatches(
  matches: Record<string, Match>,
  prevStatuses: Record<string, MatchStatus>,
  seenFinished: Set<string>
): {
  newlyFinished: Match[];
  nextStatuses: Record<string, MatchStatus>;
  nextSeenFinished: Set<string>;
} {
  const nextStatuses: Record<string, MatchStatus> = {};
  const nextSeenFinished = new Set(seenFinished);

  const matchList = Object.values(matches);
  for (const m of matchList) {
    nextStatuses[m.id] = m.status;
  }

  for (const id of Array.from(nextSeenFinished)) {
    const current = matches[id];
    if (!current || current.status !== 'finished') {
      nextSeenFinished.delete(id);
    }
  }

  const newlyFinished = matchList
    .filter(
      (m) =>
        m.status === 'finished' &&
        m.winnerSide !== null &&
        prevStatuses[m.id] !== 'finished' &&
        !nextSeenFinished.has(m.id)
    )
    .sort(
      (a, b) =>
        (a.updatedAt ?? 0) - (b.updatedAt ?? 0) ||
        a.round - b.round ||
        a.court - b.court ||
        a.id.localeCompare(b.id)
    );

  for (const m of matchList) {
    if (m.status === 'finished') {
      nextSeenFinished.add(m.id);
    }
  }

  return { newlyFinished, nextStatuses, nextSeenFinished };
}

export function buildTestCelebrationPayload(
  db: TournamentDB,
  mode: 'normal' | 'championship',
  myPlayer: string | null
): CelebrationPayload {
  const allPairs = Object.values(db.pairs).sort((a, b) =>
    a.id.localeCompare(b.id)
  );
  const pairA1 = db.pairs['A1'] ?? allPairs[0] ?? null;
  const pairA2 = db.pairs['A2'] ?? allPairs[1] ?? null;
  const pairB1 = db.pairs['B1'] ?? allPairs[2] ?? pairA1;
  const pairB3 = db.pairs['B3'] ?? allPairs[3] ?? pairA2;

  const formatNames = (pair: Pair | null, fallback: string) =>
    pair ? `${pair.players[0]} – ${pair.players[1]}` : fallback;

  if (mode === 'championship') {
    const winnerPair = pairB1;
    const loserPair = pairB3;
    const isUserWinner = Boolean(
      myPlayer && winnerPair?.players.includes(myPlayer)
    );
    return {
      id: `test-final-${Date.now()}`,
      courtName: db.courts['1']?.name ?? 'Sân 7',
      matchLabel: 'Chung kết FWB Open 2026 (Thử)',
      badgeText: 'VÔ ĐỊCH FWB OPEN 2026',
      intensity: 'championship',
      winnerPair,
      winnerName: formatNames(winnerPair, 'Cặp B1'),
      loserName: formatNames(loserPair, 'Cặp B3'),
      winnerScore: 21,
      loserScore: 19,
      isUserWinner,
      myPlayerName: isUserWinner ? myPlayer : null,
    };
  }

  const winnerPair = pairA1;
  const loserPair = pairA2;
  const isUserWinner = Boolean(
    myPlayer && winnerPair?.players.includes(myPlayer)
  );
  return {
    id: `test-normal-${Date.now()}`,
    courtName: db.courts['1']?.name ?? 'Sân 7',
    matchLabel: 'Bảng A · Trận thử nghiệm',
    badgeText: 'CHIẾN THẮNG',
    intensity: 'normal',
    winnerPair,
    winnerName: formatNames(winnerPair, 'Cặp A1'),
    loserName: formatNames(loserPair, 'Cặp A2'),
    winnerScore: 21,
    loserScore: 17,
    isUserWinner,
    myPlayerName: isUserWinner ? myPlayer : null,
  };
}
