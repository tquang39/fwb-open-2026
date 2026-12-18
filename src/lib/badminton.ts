import type {
  InitialServe,
  Match,
  MatchRules,
  PositionOverride,
  SetData,
  Side,
} from '../types/tournament';

export type CourtBox = 'right' | 'left';

export interface ReplayedSetState {
  score: { A: number; B: number };
  servingSide: Side;
  receivingSide: Side;
  serverBox: CourtBox;
  serverPlayerIdx: 0 | 1;
  receiverPlayerIdx: 0 | 1;
  /** [rightPlayerIdx, leftPlayerIdx] */
  positions: {
    A: [0 | 1, 0 | 1];
    B: [0 | 1, 0 | 1];
  };
  justChangedServe: boolean;
}

export interface MatchAlerts {
  shouldSwitchSides: boolean;
  switchReason: string | null;
  isDeuce: boolean;
  isCapPoint: boolean;
  setPointSide: Side | null;
  matchPointSide: Side | null;
  setWinner: Side | null;
  matchWinner: Side | null;
}

export function isSetWon(
  a: number,
  b: number,
  target: number,
  cap: number | null = null
): Side | null {
  if (cap !== null && cap > 0) {
    if (a >= cap && a > b) return 'A';
    if (b >= cap && b > a) return 'B';
  }
  if (a >= target && a - b >= 2) return 'A';
  if (b >= target && b - a >= 2) return 'B';
  return null;
}

export function countSetsWon(
  sets: SetData[],
  target: number,
  cap: number | null = null
): { a: number; b: number } {
  let a = 0;
  let b = 0;
  for (const s of sets) {
    const w = isSetWon(s.a, s.b, target, cap);
    if (w === 'A') a += 1;
    if (w === 'B') b += 1;
  }
  return { a, b };
}

export function isMatchWon(
  sets: SetData[],
  bestOf: 1 | 3,
  target: number,
  cap: number | null = null
): Side | null {
  const needed = Math.ceil(bestOf / 2);
  const won = countSetsWon(sets, target, cap);
  if (won.a >= needed) return 'A';
  if (won.b >= needed) return 'B';
  return null;
}

/**
 * Replays a badminton doubles set from initialServe + pointHistory (+ optional manual overrides).
 * BWF rules:
 * - At 0-0: initial server stands in Right (even) box; initial receiver stands in Right (even) box.
 * - If serving side wins rally: +1 point, serving side retains serve and its 2 players swap Right/Left.
 * - If receiving side wins rally: +1 point, receiving side gains serve, NO players swap boxes;
 *   new server is whoever stands in Right (even score) or Left (odd score).
 */
export function replaySetState(
  initialServe: InitialServe | null | undefined,
  pointHistory: Side[] = [],
  positionOverrides?: Record<number, PositionOverride>
): ReplayedSetState | null {
  if (!initialServe) return null;

  const score = { A: 0, B: 0 };
  let servingSide: Side = initialServe.firstServerTeam;
  let justChangedServe = false;

  const serverTeamPositions: [0 | 1, 0 | 1] = [
    initialServe.firstServerIdx,
    initialServe.firstServerIdx === 0 ? 1 : 0,
  ];
  const receiverTeamPositions: [0 | 1, 0 | 1] = [
    initialServe.firstReceiverIdx,
    initialServe.firstReceiverIdx === 0 ? 1 : 0,
  ];

  const positions: { A: [0 | 1, 0 | 1]; B: [0 | 1, 0 | 1] } =
    initialServe.firstServerTeam === 'A'
      ? { A: [...serverTeamPositions] as [0 | 1, 0 | 1], B: [...receiverTeamPositions] as [0 | 1, 0 | 1] }
      : { A: [...receiverTeamPositions] as [0 | 1, 0 | 1], B: [...serverTeamPositions] as [0 | 1, 0 | 1] };

  if (positionOverrides?.[0]) {
    const ov = positionOverrides[0];
    positions.A = [...ov.A] as [0 | 1, 0 | 1];
    positions.B = [...ov.B] as [0 | 1, 0 | 1];
    if (ov.servingSide) servingSide = ov.servingSide;
  }

  for (let i = 0; i < pointHistory.length; i += 1) {
    const rallyWinner = pointHistory[i];
    score[rallyWinner] += 1;

    if (rallyWinner === servingSide) {
      const [r, l] = positions[servingSide];
      positions[servingSide] = [l, r];
      justChangedServe = false;
    } else {
      servingSide = rallyWinner;
      justChangedServe = true;
    }

    const ov = positionOverrides?.[i + 1];
    if (ov) {
      positions.A = [...ov.A] as [0 | 1, 0 | 1];
      positions.B = [...ov.B] as [0 | 1, 0 | 1];
      if (ov.servingSide) servingSide = ov.servingSide;
    }
  }

  const receivingSide: Side = servingSide === 'A' ? 'B' : 'A';
  const serverBox: CourtBox = score[servingSide] % 2 === 0 ? 'right' : 'left';
  const boxIndex = serverBox === 'right' ? 0 : 1;

  return {
    score,
    servingSide,
    receivingSide,
    serverBox,
    serverPlayerIdx: positions[servingSide][boxIndex],
    receiverPlayerIdx: positions[receivingSide][boxIndex],
    positions,
    justChangedServe,
  };
}

export function checkAlerts(match: Match, rules: MatchRules): MatchAlerts {
  const sets = match.sets ?? [];
  const currentSet = sets[match.currentSetIndex] ?? { a: 0, b: 0, pointHistory: [], initialServe: null };
  const a = currentSet.a ?? 0;
  const b = currentSet.b ?? 0;
  const history = currentSet.pointHistory ?? [];

  const setWinner = isSetWon(a, b, rules.target, rules.cap);
  const matchWinner = isMatchWon(sets, rules.bestOf, rules.target, rules.cap);

  let shouldSwitchSides = false;
  let switchReason: string | null = null;

  const isSwitchEligibleSet =
    rules.bestOf === 1 || (rules.bestOf === 3 && match.currentSetIndex === 2);
  if (isSwitchEligibleSet && !setWinner && history.length > 0) {
    const lastWinner = history[history.length - 1];
    const prevA = lastWinner === 'A' ? a - 1 : a;
    const prevB = lastWinner === 'B' ? b - 1 : b;
    const currMax = Math.max(a, b);
    const prevMax = Math.max(prevA, prevB);
    if (currMax === rules.switchAt && prevMax < rules.switchAt) {
      shouldSwitchSides = true;
      switchReason =
        rules.bestOf === 3
          ? `Ván 3 chạm ${rules.switchAt} điểm — Đổi bên sân!`
          : `Chạm ${rules.switchAt} điểm — Đổi bên sân!`;
    }
  }

  const hasCap = rules.cap !== null && rules.cap > 0;
  const isDeuce =
    !setWinner && a === b && a >= rules.target - 1 && (!hasCap || a < rules.cap! - 1);
  const isCapPoint =
    hasCap && !setWinner && a === rules.cap! - 1 && b === rules.cap! - 1;

  let setPointSide: Side | null = null;
  let matchPointSide: Side | null = null;

  if (!setWinner) {
    const wouldWinSetA = isSetWon(a + 1, b, rules.target, rules.cap) === 'A';
    const wouldWinSetB = isSetWon(a, b + 1, rules.target, rules.cap) === 'B';

    const setsWonBefore = countSetsWon(
      sets.filter((_, idx) => idx !== match.currentSetIndex),
      rules.target,
      rules.cap
    );
    const needed = Math.ceil(rules.bestOf / 2);

    if (wouldWinSetA) {
      setPointSide = 'A';
      if (setsWonBefore.a + 1 >= needed) matchPointSide = 'A';
    } else if (wouldWinSetB) {
      setPointSide = 'B';
      if (setsWonBefore.b + 1 >= needed) matchPointSide = 'B';
    }
  }

  return {
    shouldSwitchSides,
    switchReason,
    isDeuce,
    isCapPoint,
    setPointSide,
    matchPointSide,
    setWinner,
    matchWinner,
  };
}

/**
 * Badminton score callout always reads serving team's score first.
 */
export function getScoreCallout(a: number, b: number, servingSide: Side | null): string {
  const first = servingSide === 'B' ? b : a;
  const second = servingSide === 'B' ? a : b;
  if (first === second) {
    return `${first} đều (${first}–${second})`;
  }
  return `${first} – ${second}`;
}

/**
 * Returns the current consecutive point streak from pointHistory.
 */
export function getActiveStreak(
  pointHistory: Side[] = []
): { side: Side; count: number } | null {
  if (!pointHistory.length) return null;
  const last = pointHistory[pointHistory.length - 1];
  let count = 0;
  for (let i = pointHistory.length - 1; i >= 0; i -= 1) {
    if (pointHistory[i] === last) count += 1;
    else break;
  }
  return { side: last, count };
}
