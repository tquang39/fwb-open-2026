export type GroupId = 'A' | 'B';
export type Side = 'A' | 'B';
export type CourtId = '1' | '2';
export type CourtScreenState = 'handoff' | 'in_progress' | 'waiting' | 'completed';
export type MatchStatus = 'upcoming' | 'in_progress' | 'finished';

export interface Pair {
  id: string;
  group: GroupId;
  players: [string, string];
}

export interface InitialServe {
  firstServerTeam: Side;
  firstServerIdx: 0 | 1;
  firstReceiverIdx: 0 | 1;
}

/**
 * Tuple [rightPlayerIdx, leftPlayerIdx] for each side at a specific rally index.
 */
export interface PositionOverride {
  A: [0 | 1, 0 | 1];
  B: [0 | 1, 0 | 1];
  servingSide?: Side;
}

export interface SetData {
  a: number;
  b: number;
  pointHistory: Side[];
  initialServe: InitialServe | null;
  positionOverrides?: Record<number, PositionOverride>;
}

export interface Match {
  id: string;
  round: number;
  court: 1 | 2;
  stage: string;
  label: string;
  offsetStartMin: number;
  offsetEndMin: number;
  pairASource: string;
  pairBSource: string;
  refPairSource: string;
  dependsOn?: string[];
  defaultMainRef?: string | null;
  defaultAssistantRef?: string | null;
  actualMainRef: string | null;
  actualAssistantRef: string | null;
  bestOf: 1 | 3;
  target: number;
  cap: number | null;
  switchAt: number;
  status: MatchStatus;
  courtFlipped: boolean;
  sets: SetData[];
  currentSetIndex: number;
  winnerSide: Side | null;
  updatedAt?: number;
}

export interface CourtState {
  name: string;
  code: string;
  activeDeviceId: string | null;
  activeDeviceLabel: string | null;
  currentMatchId: string | null;
  screenState: CourtScreenState;
  activeRefName: string | null;
  assistantRefName: string | null;
  queue: string[];
  waitBypassedMatchId?: string | null;
}

export interface TournamentConfig {
  title: string;
  subtitle: string;
  slogan: string;
  date: string;
  startTime: string;
  lateMode: boolean;
  refereePool: string[];
  manualGroupOrder: {
    A: string[] | null;
    B: string[] | null;
  };
}

export interface TournamentDB {
  tournament: TournamentConfig;
  courts: Record<CourtId, CourtState>;
  pairs: Record<string, Pair>;
  matches: Record<string, Match>;
}

export interface MatchRules {
  bestOf: 1 | 3;
  target: number;
  cap: number | null;
  switchAt: number;
  isLateModeApplied: boolean;
}
