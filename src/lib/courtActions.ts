import { get, ref, runTransaction, set, update } from 'firebase/database';
import type {
  CourtId,
  CourtState,
  GroupId,
  InitialServe,
  Match,
  Pair,
  PositionOverride,
  SetData,
  Side,
  TournamentDB,
} from '../types/tournament';
import { isMatchWon, isSetWon } from './badminton';
import { clearPendingMatchDraft, savePendingMatchDraft } from './device';
import { db, isFirebaseConfigured } from './firebase';
import { createFreshSeedData } from './seed';
import {
  applyRound5Court2Promotion,
  computeCourtTransitions,
  computeMatchRefPlan,
  computeRound5Court2Plan,
  getMatchTotalPoints,
  isCurrentRound5PromotionStillValid,
  resolveMatchRules,
  revertRound5Court2PromotionOnDB,
} from './tournament';

const DEMO_STORAGE_KEY = 'fwb_demo_db_v2';
const DEMO_CHANNEL_NAME = 'fwb_demo_sync';

export type ClaimCourtResult =
  | { ok: true }
  | {
      ok: false;
      reason: 'wrong_code' | 'device_busy_other_court' | 'court_locked_by_other' | 'error';
      message: string;
    };

function normalizeSet(rawSet: Partial<SetData> | undefined): SetData {
  return {
    a: rawSet?.a ?? 0,
    b: rawSet?.b ?? 0,
    pointHistory: Array.isArray(rawSet?.pointHistory) ? rawSet.pointHistory : [],
    initialServe: rawSet?.initialServe ?? null,
    ...(rawSet?.positionOverrides ? { positionOverrides: rawSet.positionOverrides } : {}),
  };
}

export function normalizeTournamentDB(raw: Partial<TournamentDB> | null | undefined): TournamentDB {
  const fresh = createFreshSeedData();
  if (!raw || !raw.tournament || !raw.matches || !raw.courts) {
    return fresh;
  }

  // Auto-upgrade legacy 6-pair / 11-match DB or old unbalanced group schedule if no matches have started yet
  const isLegacySchema = !raw.pairs?.A4 || !raw.matches?.m15;
  const isPreFixedRefSchema = !Array.isArray(raw.tournament.refereePool);
  const isOldGroupSchedule = raw.matches.m2?.stage !== 'group_a';
  const anyStarted = Object.values(raw.matches).some((m) => m && m.status !== 'upcoming');
  if ((isLegacySchema || isPreFixedRefSchema || isOldGroupSchedule) && !anyStarted) {
    return {
      ...fresh,
      tournament: {
        ...fresh.tournament,
        startTime: raw.tournament.startTime ?? fresh.tournament.startTime,
        lateMode: raw.tournament.lateMode ?? fresh.tournament.lateMode,
      },
      courts: {
        '1': {
          ...fresh.courts['1'],
          code: raw.courts['1']?.code ?? fresh.courts['1'].code,
          activeDeviceId: raw.courts['1']?.activeDeviceId ?? null,
          activeDeviceLabel: raw.courts['1']?.activeDeviceLabel ?? null,
        },
        '2': {
          ...fresh.courts['2'],
          code: raw.courts['2']?.code ?? fresh.courts['2'].code,
          activeDeviceId: raw.courts['2']?.activeDeviceId ?? null,
          activeDeviceLabel: raw.courts['2']?.activeDeviceLabel ?? null,
        },
      },
      pairs: !isLegacySchema && raw.pairs ? raw.pairs : fresh.pairs,
    };
  }

  const normalizedMatches: Record<string, Match> = {};
  for (const [id, seedMatch] of Object.entries(fresh.matches)) {
    const m = raw.matches[id];
    if (!m) {
      normalizedMatches[id] = seedMatch;
      continue;
    }
    const sets = Array.isArray(m.sets) && m.sets.length > 0 ? m.sets.map(normalizeSet) : [normalizeSet(undefined)];
    normalizedMatches[id] = {
      ...seedMatch,
      ...m,
      bestOf: 1,
      target: 21,
      cap: null,
      switchAt: 11,
      actualMainRef: m.actualMainRef ?? null,
      actualAssistantRef: m.actualAssistantRef ?? null,
      winnerSide: m.winnerSide ?? null,
      sets,
      currentSetIndex: m.currentSetIndex ?? 0,
    };
  }

  const mapCourtName = (cid: CourtId, rawName: string | undefined): string => {
    if (!rawName) return fresh.courts[cid].name;
    if (cid === '1' && rawName === 'Sân 1') return 'Sân 7';
    if (cid === '2' && rawName === 'Sân 2') return 'Sân 8';
    return rawName;
  };

  const normalizedCourts: Record<CourtId, CourtState> = {
    '1': {
      ...fresh.courts['1'],
      ...(raw.courts['1'] ?? {}),
      name: mapCourtName('1', raw.courts['1']?.name),
      activeDeviceId: raw.courts['1']?.activeDeviceId ?? null,
      activeDeviceLabel: raw.courts['1']?.activeDeviceLabel ?? null,
      currentMatchId:
        raw.courts['1']?.currentMatchId === undefined
          ? fresh.courts['1'].currentMatchId
          : raw.courts['1'].currentMatchId,
      activeRefName: raw.courts['1']?.activeRefName ?? null,
      assistantRefName: raw.courts['1']?.assistantRefName ?? null,
      queue: Array.isArray(raw.courts['1']?.queue) ? raw.courts['1'].queue : fresh.courts['1'].queue,
    },
    '2': {
      ...fresh.courts['2'],
      ...(raw.courts['2'] ?? {}),
      name: mapCourtName('2', raw.courts['2']?.name),
      activeDeviceId: raw.courts['2']?.activeDeviceId ?? null,
      activeDeviceLabel: raw.courts['2']?.activeDeviceLabel ?? null,
      currentMatchId:
        raw.courts['2']?.currentMatchId === undefined
          ? fresh.courts['2'].currentMatchId
          : raw.courts['2'].currentMatchId,
      activeRefName: raw.courts['2']?.activeRefName ?? null,
      assistantRefName: raw.courts['2']?.assistantRefName ?? null,
      queue: Array.isArray(raw.courts['2']?.queue) ? raw.courts['2'].queue : fresh.courts['2'].queue,
    },
  };

  return {
    tournament: {
      ...fresh.tournament,
      ...raw.tournament,
      refereePool: Array.isArray(raw.tournament.refereePool)
        ? raw.tournament.refereePool
        : fresh.tournament.refereePool,
      manualGroupOrder: {
        A: raw.tournament.manualGroupOrder?.A ?? null,
        B: raw.tournament.manualGroupOrder?.B ?? null,
      },
    },
    courts: normalizedCourts,
    pairs: raw.pairs ?? fresh.pairs,
    matches: normalizedMatches,
  };
}

function broadcastDemoUpdate(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new Event('fwb-demo-update'));
  if (typeof BroadcastChannel !== 'undefined') {
    const ch = new BroadcastChannel(DEMO_CHANNEL_NAME);
    ch.postMessage('updated');
    ch.close();
  }
}

export function readDemoDB(): TournamentDB {
  if (typeof window === 'undefined') return createFreshSeedData();
  const raw = window.localStorage.getItem(DEMO_STORAGE_KEY);
  if (!raw) {
    const seed = createFreshSeedData();
    window.localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(seed));
    return seed;
  }
  try {
    return normalizeTournamentDB(JSON.parse(raw) as Partial<TournamentDB>);
  } catch {
    const seed = createFreshSeedData();
    window.localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(seed));
    return seed;
  }
}

function writeDemoDB(next: TournamentDB): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(next));
  broadcastDemoUpdate();
}

async function readCurrentDB(): Promise<TournamentDB> {
  if (!isFirebaseConfigured || !db) {
    return readDemoDB();
  }
  const snap = await get(ref(db, '/'));
  return normalizeTournamentDB(snap.val() as Partial<TournamentDB> | null);
}

export async function ensureSeeded(): Promise<void> {
  if (!isFirebaseConfigured || !db) {
    readDemoDB();
    return;
  }
  const tournamentRef = ref(db, '/');
  await runTransaction(tournamentRef, (current) => {
    if (current && current.tournament && current.matches && current.courts) {
      const isLegacySchema = !current.pairs?.A4 || !current.matches?.m15;
      const isPreFixedRefSchema = !Array.isArray(current.tournament.refereePool);
      const anyStarted = Object.values(current.matches as Record<string, Match>).some(
        (m) => m && m.status !== 'upcoming'
      );
      if ((isLegacySchema || isPreFixedRefSchema) && !anyStarted) {
        return normalizeTournamentDB(current as Partial<TournamentDB>);
      }
      return current;
    }
    return createFreshSeedData();
  });
}

export async function claimCourt(
  courtId: CourtId,
  code: string,
  deviceId: string,
  deviceLabel: string
): Promise<ClaimCourtResult> {
  const cleanCode = code.trim();
  const otherCourtId: CourtId = courtId === '1' ? '2' : '1';

  const applyClaim = (courts: Record<CourtId, CourtState>): { ok: boolean; courts?: Record<CourtId, CourtState>; fail?: ClaimCourtResult } => {
    const target = courts[courtId];
    const other = courts[otherCourtId];

    if (!target || target.code !== cleanCode) {
      return {
        ok: false,
        fail: { ok: false, reason: 'wrong_code', message: 'Mã sân không đúng. Vui lòng kiểm tra lại.' },
      };
    }

    if (other?.activeDeviceId && other.activeDeviceId === deviceId) {
      return {
        ok: false,
        fail: {
          ok: false,
          reason: 'device_busy_other_court',
          message: `Máy này đang giữ ${other.name}. Hãy bấm "Nhả quyền máy" ở ${other.name} trước.`,
        },
      };
    }

    if (target.activeDeviceId && target.activeDeviceId !== deviceId) {
      return {
        ok: false,
        fail: {
          ok: false,
          reason: 'court_locked_by_other',
          message: `${target.name} đang được giữ bởi máy khác (${target.activeDeviceLabel || 'Trọng tài'}). Bạn đang ở chế độ xem.`,
        },
      };
    }

    const updated: Record<CourtId, CourtState> = {
      ...courts,
      [courtId]: {
        ...target,
        activeDeviceId: deviceId,
        activeDeviceLabel: deviceLabel.trim() || 'Máy trọng tài',
      },
    };
    return { ok: true, courts: updated };
  };

  if (!isFirebaseConfigured || !db) {
    const current = readDemoDB();
    const res = applyClaim(current.courts);
    if (!res.ok || !res.courts) return res.fail!;
    writeDemoDB({ ...current, courts: res.courts });
    return { ok: true };
  }

  let failResult: ClaimCourtResult | null = null;
  const tx = await runTransaction(ref(db, 'courts'), (rawCourts) => {
    if (!rawCourts) return rawCourts;
    const normalized = {
      '1': rawCourts['1'],
      '2': rawCourts['2'],
    } as Record<CourtId, CourtState>;
    const res = applyClaim(normalized);
    if (!res.ok) {
      failResult = res.fail!;
      return; // abort transaction
    }
    return res.courts;
  });

  if (failResult) return failResult;
  if (!tx.committed) {
    return { ok: false, reason: 'error', message: 'Không thể kết nối giữ sân, thử lại sau.' };
  }
  return { ok: true };
}

export async function releaseCourt(courtId: CourtId, deviceId: string): Promise<void> {
  if (!isFirebaseConfigured || !db) {
    const current = readDemoDB();
    const court = current.courts[courtId];
    if (court.activeDeviceId === deviceId) {
      current.courts[courtId] = {
        ...court,
        activeDeviceId: null,
        activeDeviceLabel: null,
      };
      writeDemoDB(current);
    }
    return;
  }

  await runTransaction(ref(db, `courts/${courtId}`), (court: CourtState | null) => {
    if (!court) return court;
    if (court.activeDeviceId !== deviceId) return court;
    return {
      ...court,
      activeDeviceId: null,
      activeDeviceLabel: null,
    };
  });
}

export async function setCourtRef(courtId: CourtId, refName: string): Promise<void> {
  if (!isFirebaseConfigured || !db) {
    const current = readDemoDB();
    const c = current.courts[courtId];
    current.courts[courtId] = {
      ...c,
      activeRefName: refName,
      assistantRefName: null,
    };
    writeDemoDB(current);
    return;
  }

  await runTransaction(ref(db, `courts/${courtId}`), (court: CourtState | null) => {
    if (!court) return court;
    return {
      ...court,
      activeRefName: refName,
      assistantRefName: null,
    };
  });
}

export async function startMatch(
  courtId: CourtId,
  matchId: string,
  initialServe: InitialServe
): Promise<void> {
  const current = await readCurrentDB();
  const court = current.courts[courtId];
  const match = current.matches[matchId];
  if (!court || !match) return;

  const sets = [...match.sets];
  const firstSet = normalizeSet(sets[0]);
  sets[0] = { ...firstSet, initialServe };

  const actualMainRef = court.activeRefName ?? match.defaultMainRef ?? null;

  const updatedMatch: Match = {
    ...match,
    status: 'in_progress',
    actualMainRef,
    actualAssistantRef: null,
    sets,
    currentSetIndex: 0,
    updatedAt: Date.now(),
  };

  if (!isFirebaseConfigured || !db) {
    current.matches[matchId] = updatedMatch;
    current.courts[courtId] = {
      ...court,
      screenState: 'in_progress',
      activeRefName: actualMainRef,
      assistantRefName: null,
    };
    writeDemoDB(current);
    return;
  }

  await update(ref(db), {
    [`matches/${matchId}`]: updatedMatch,
    [`courts/${courtId}/screenState`]: 'in_progress',
    [`courts/${courtId}/activeRefName`]: actualMainRef,
    [`courts/${courtId}/assistantRefName`]: null,
  });
}

async function persistMatchUpdate(match: Match): Promise<void> {
  const stamped: Match = { ...match, updatedAt: Date.now() };
  savePendingMatchDraft(stamped);

  if (!isFirebaseConfigured || !db) {
    const current = readDemoDB();
    current.matches[match.id] = stamped;
    writeDemoDB(current);
    clearPendingMatchDraft(match.id);
    return;
  }

  try {
    await set(ref(db, `matches/${match.id}`), stamped);
    clearPendingMatchDraft(match.id);
  } catch {
    // Kept in localStorage draft until online reconnect
  }
}

export async function recordPoint(matchId: string, side: Side): Promise<void> {
  const current = await readCurrentDB();
  const match = current.matches[matchId];
  if (!match || match.status !== 'in_progress') return;

  const rules = resolveMatchRules(match, current.tournament.lateMode);
  const sets = [...match.sets];
  const idx = match.currentSetIndex ?? 0;
  const setItem = normalizeSet(sets[idx]);

  // Do not score past an already-won set
  if (isSetWon(setItem.a, setItem.b, rules.target, rules.cap)) return;

  const nextA = side === 'A' ? setItem.a + 1 : setItem.a;
  const nextB = side === 'B' ? setItem.b + 1 : setItem.b;
  const nextHistory = [...setItem.pointHistory, side];

  sets[idx] = {
    ...setItem,
    a: nextA,
    b: nextB,
    pointHistory: nextHistory,
  };

  await persistMatchUpdate({ ...match, sets });
}

export async function undoPoint(matchId: string): Promise<void> {
  const current = await readCurrentDB();
  const match = current.matches[matchId];
  if (!match || match.status !== 'in_progress') return;

  const sets = [...match.sets];
  const idx = match.currentSetIndex ?? 0;
  const setItem = normalizeSet(sets[idx]);
  if (setItem.pointHistory.length === 0) return;

  const nextHistory = [...setItem.pointHistory];
  const removed = nextHistory.pop();
  const nextA = removed === 'A' ? Math.max(0, setItem.a - 1) : setItem.a;
  const nextB = removed === 'B' ? Math.max(0, setItem.b - 1) : setItem.b;

  const nextOverrides = setItem.positionOverrides ? { ...setItem.positionOverrides } : undefined;
  if (nextOverrides) {
    delete nextOverrides[nextHistory.length + 1];
  }

  sets[idx] = {
    ...setItem,
    a: nextA,
    b: nextB,
    pointHistory: nextHistory,
    ...(nextOverrides ? { positionOverrides: nextOverrides } : {}),
  };

  await persistMatchUpdate({ ...match, sets });
}

export async function flipCourt(matchId: string): Promise<void> {
  const current = await readCurrentDB();
  const match = current.matches[matchId];
  if (!match) return;
  await persistMatchUpdate({ ...match, courtFlipped: !match.courtFlipped });
}

export async function setPositionOverride(
  matchId: string,
  override: PositionOverride
): Promise<void> {
  const current = await readCurrentDB();
  const match = current.matches[matchId];
  if (!match) return;

  const sets = [...match.sets];
  const idx = match.currentSetIndex ?? 0;
  const setItem = normalizeSet(sets[idx]);
  const rallyIdx = setItem.pointHistory.length;

  sets[idx] = {
    ...setItem,
    positionOverrides: {
      ...(setItem.positionOverrides ?? {}),
      [rallyIdx]: override,
    },
  };

  await persistMatchUpdate({ ...match, sets });
}

export async function startNextSet(matchId: string, initialServe: InitialServe): Promise<void> {
  const current = await readCurrentDB();
  const match = current.matches[matchId];
  if (!match) return;

  const nextIdx = (match.currentSetIndex ?? 0) + 1;
  const sets = [...match.sets];
  sets[nextIdx] = {
    a: 0,
    b: 0,
    pointHistory: [],
    initialServe,
  };

  await persistMatchUpdate({
    ...match,
    sets,
    currentSetIndex: nextIdx,
    courtFlipped: !match.courtFlipped,
  });
}

async function applyTransitionUpdates(nextDb: TournamentDB): Promise<Record<string, unknown>> {
  const transitions = computeCourtTransitions(nextDb);
  const updates: Record<string, unknown> = {};

  (['1', '2'] as CourtId[]).forEach((cid) => {
    const patch = transitions[cid];
    nextDb.courts[cid] = {
      ...nextDb.courts[cid],
      ...patch,
    };
    Object.entries(patch).forEach(([key, val]) => {
      updates[`courts/${cid}/${key}`] = val === undefined ? null : val;
    });
  });

  return updates;
}

function collectRound5MutationUpdates(
  current: TournamentDB,
  promoted: ReturnType<typeof applyRound5Court2Promotion>
): Record<string, unknown> {
  if (!promoted.applied) return {};
  const updates: Record<string, unknown> = {};

  for (const mId of promoted.mutatedMatchIds) {
    current.matches[mId] = promoted.db.matches[mId];
    updates[`matches/${mId}`] = promoted.db.matches[mId];
  }
  if (promoted.mutatedQueues) {
    current.courts['1'].queue = promoted.db.courts['1'].queue;
    current.courts['2'].queue = promoted.db.courts['2'].queue;
    updates['courts/1/queue'] = promoted.db.courts['1'].queue;
    updates['courts/2/queue'] = promoted.db.courts['2'].queue;
  }

  return updates;
}

function maybeApplyRound5AutoPromotion(current: TournamentDB): Record<string, unknown> {
  const plan = computeRound5Court2Plan(current);
  if (!plan.candidateMatchId) return {};
  const promoted = applyRound5Court2Promotion(current, plan.candidateMatchId);
  return collectRound5MutationUpdates(current, promoted);
}

function syncRound5Promotion(current: TournamentDB): Record<string, unknown> {
  let updates: Record<string, unknown> = {};
  if (!isCurrentRound5PromotionStillValid(current)) {
    const reverted = revertRound5Court2PromotionOnDB(current);
    updates = { ...updates, ...collectRound5MutationUpdates(current, reverted) };
  }
  const promotedUpdates = maybeApplyRound5AutoPromotion(current);
  return { ...updates, ...promotedUpdates };
}

export async function finishMatch(
  courtId: CourtId,
  matchId: string,
  winnerOverride?: Side
): Promise<void> {
  const current = await readCurrentDB();
  const match = current.matches[matchId];
  const court = current.courts[courtId];
  if (!match || !court) return;

  const rules = resolveMatchRules(match, current.tournament.lateMode);
  let winnerSide: Side | null =
    winnerOverride ?? isMatchWon(match.sets, rules.bestOf, rules.target, rules.cap);

  if (!winnerSide) {
    const lastSet = match.sets[match.currentSetIndex] ?? match.sets[0];
    if (lastSet.a > lastSet.b) winnerSide = 'A';
    else if (lastSet.b > lastSet.a) winnerSide = 'B';
    else winnerSide = 'A';
  }

  const finishedMatch: Match = {
    ...match,
    status: 'finished',
    winnerSide,
    actualMainRef: match.actualMainRef ?? court.activeRefName ?? match.defaultMainRef ?? null,
    actualAssistantRef: null,
    updatedAt: Date.now(),
  };

  current.matches[matchId] = finishedMatch;
  clearPendingMatchDraft(matchId);

  const promotionUpdates = syncRound5Promotion(current);
  const transitionUpdates = await applyTransitionUpdates(current);

  if (!isFirebaseConfigured || !db) {
    writeDemoDB(current);
    return;
  }

  await update(ref(db), {
    [`matches/${matchId}`]: finishedMatch,
    ...promotionUpdates,
    ...transitionUpdates,
  });
}

export async function updateTournamentSettings(settings: {
  startTime?: string;
  court1Code?: string;
  court2Code?: string;
  lateMode?: boolean;
}): Promise<void> {
  const current = await readCurrentDB();
  const updates: Record<string, unknown> = {};

  if (settings.startTime !== undefined) {
    current.tournament.startTime = settings.startTime;
    updates['tournament/startTime'] = settings.startTime;
  }
  if (settings.lateMode !== undefined) {
    current.tournament.lateMode = settings.lateMode;
    updates['tournament/lateMode'] = settings.lateMode;
  }
  if (settings.court1Code !== undefined) {
    current.courts['1'].code = settings.court1Code;
    updates['courts/1/code'] = settings.court1Code;
  }
  if (settings.court2Code !== undefined) {
    current.courts['2'].code = settings.court2Code;
    updates['courts/2/code'] = settings.court2Code;
  }

  if (!isFirebaseConfigured || !db) {
    writeDemoDB(current);
    return;
  }
  if (Object.keys(updates).length > 0) {
    await update(ref(db), updates);
  }
}

export async function forceUnlockCourt(courtId: CourtId): Promise<void> {
  if (!isFirebaseConfigured || !db) {
    const current = readDemoDB();
    current.courts[courtId] = {
      ...current.courts[courtId],
      activeDeviceId: null,
      activeDeviceLabel: null,
    };
    writeDemoDB(current);
    return;
  }

  await update(ref(db), {
    [`courts/${courtId}/activeDeviceId`]: null,
    [`courts/${courtId}/activeDeviceLabel`]: null,
  });
}

export async function skipCourtWaiting(courtId: CourtId): Promise<void> {
  const current = await readCurrentDB();
  const court = current.courts[courtId];
  if (!court.currentMatchId) return;

  current.courts[courtId] = {
    ...court,
    waitBypassedMatchId: court.currentMatchId,
  };
  const transitionUpdates = await applyTransitionUpdates(current);

  if (!isFirebaseConfigured || !db) {
    writeDemoDB(current);
    return;
  }

  await update(ref(db), {
    [`courts/${courtId}/waitBypassedMatchId`]: court.currentMatchId,
    ...transitionUpdates,
  });
}

export async function setManualGroupOrder(
  group: GroupId,
  order: string[] | null
): Promise<void> {
  const current = await readCurrentDB();
  current.tournament.manualGroupOrder[group] = order;
  const promotionUpdates = syncRound5Promotion(current);
  const transitionUpdates = await applyTransitionUpdates(current);

  if (!isFirebaseConfigured || !db) {
    writeDemoDB(current);
    return;
  }

  await update(ref(db), {
    [`tournament/manualGroupOrder/${group}`]: order,
    ...promotionUpdates,
    ...transitionUpdates,
  });
}

/**
 * Updates pairs for Sunday live group draw (4 pairs in A1..A4, 3 pairs in B1..B3),
 * refreshes group-stage default refs and handoff court refs without wiping match structure.
 */
export async function applyGroupDraw(nextPairs: Record<string, Pair>): Promise<void> {
  const current = await readCurrentDB();
  const requiredKeys = ['A1', 'A2', 'A3', 'A4', 'B1', 'B2', 'B3'];
  const valid = requiredKeys.every((k) => Boolean(nextPairs[k]));
  if (!valid) {
    throw new Error('Cần đủ 4 cặp Bảng A (A1–A4) và 3 cặp Bảng B (B1–B3).');
  }

  current.pairs = nextPairs;
  current.tournament.manualGroupOrder = { A: null, B: null };

  // Refresh default ref suggestions from fixed refereePool on upcoming matches
  const refPlan = computeMatchRefPlan(current);
  for (const m of Object.values(current.matches)) {
    if (m.status === 'upcoming') {
      m.defaultMainRef = refPlan[m.id] ?? null;
      m.defaultAssistantRef = null;
    }
  }

  // Force fresh ref names on courts currently in handoff
  (['1', '2'] as CourtId[]).forEach((cid) => {
    if (current.courts[cid].screenState === 'handoff') {
      current.courts[cid].activeRefName = null;
      current.courts[cid].assistantRefName = null;
    }
  });

  await applyTransitionUpdates(current);

  if (!isFirebaseConfigured || !db) {
    writeDemoDB(current);
    return;
  }

  await set(ref(db, '/'), current);
}

export async function updateRefereePool(refereePool: string[]): Promise<void> {
  const current = await readCurrentDB();
  current.tournament.refereePool = refereePool;

  (['1', '2'] as CourtId[]).forEach((cid) => {
    if (current.courts[cid].screenState === 'handoff') {
      current.courts[cid].activeRefName = null;
      current.courts[cid].assistantRefName = null;
    }
  });

  const refPlan = computeMatchRefPlan(current);
  for (const m of Object.values(current.matches)) {
    if (m.status === 'upcoming') {
      m.defaultMainRef = refPlan[m.id] ?? null;
      m.defaultAssistantRef = null;
    }
  }

  await applyTransitionUpdates(current);

  if (!isFirebaseConfigured || !db) {
    writeDemoDB(current);
    return;
  }

  await set(ref(db, '/'), current);
}

export async function adminUpdateMatch(
  matchId: string,
  patch: Partial<Match>
): Promise<void> {
  const current = await readCurrentDB();
  const existing = current.matches[matchId];
  if (!existing) return;

  const updated: Match = {
    ...existing,
    ...patch,
    updatedAt: Date.now(),
  };

  if (updated.status !== 'finished') {
    updated.winnerSide = null;
  } else if (patch.winnerSide === undefined) {
    if (patch.sets !== undefined || updated.winnerSide == null) {
      const pts = getMatchTotalPoints(updated);
      if (pts.a > pts.b) {
        updated.winnerSide = 'A';
      } else if (pts.b > pts.a) {
        updated.winnerSide = 'B';
      } else if (patch.sets !== undefined) {
        updated.winnerSide = null;
      }
    }
  }

  current.matches[matchId] = updated;
  const promotionUpdates = syncRound5Promotion(current);
  const transitionUpdates = await applyTransitionUpdates(current);

  if (!isFirebaseConfigured || !db) {
    writeDemoDB(current);
    return;
  }

  await update(ref(db), {
    [`matches/${matchId}`]: updated,
    ...promotionUpdates,
    ...transitionUpdates,
  });
}

export async function promoteMatchToRound5Court2(
  matchId: 'm12' | 'm10'
): Promise<boolean> {
  const current = await readCurrentDB();
  const promoted = applyRound5Court2Promotion(current, matchId);
  if (!promoted.applied) return false;

  const promotionUpdates = collectRound5MutationUpdates(current, promoted);
  const transitionUpdates = await applyTransitionUpdates(current);

  if (!isFirebaseConfigured || !db) {
    writeDemoDB(current);
    return true;
  }

  await update(ref(db), {
    ...promotionUpdates,
    ...transitionUpdates,
  });
  return true;
}

export async function revertRound5Court2Promotion(): Promise<boolean> {
  const current = await readCurrentDB();
  const reverted = revertRound5Court2PromotionOnDB(current);
  if (!reverted.applied) return false;

  const revertUpdates = collectRound5MutationUpdates(current, reverted);
  const transitionUpdates = await applyTransitionUpdates(current);

  if (!isFirebaseConfigured || !db) {
    writeDemoDB(current);
    return true;
  }

  await update(ref(db), {
    ...revertUpdates,
    ...transitionUpdates,
  });
  return true;
}

export async function resetTournament(): Promise<void> {
  const fresh = createFreshSeedData();
  Object.keys(fresh.matches).forEach((mId) => clearPendingMatchDraft(mId));

  if (!isFirebaseConfigured || !db) {
    writeDemoDB(fresh);
    return;
  }

  await set(ref(db, '/'), fresh);
}

export async function flushPendingDrafts(liveDb: TournamentDB): Promise<void> {
  if (!isFirebaseConfigured || !db) return;
  const { getAllPendingMatchDrafts } = await import('./device');
  const drafts = getAllPendingMatchDrafts();
  for (const draft of drafts) {
    const remote = liveDb.matches[draft.id];
    const remoteUpdated = remote?.updatedAt ?? 0;
    const draftUpdated = draft.updatedAt ?? 0;
    if (draftUpdated >= remoteUpdated && remote?.status !== 'finished') {
      await set(ref(db, `matches/${draft.id}`), draft);
    }
    clearPendingMatchDraft(draft.id);
  }
}
