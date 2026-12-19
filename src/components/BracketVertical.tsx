import React, { useMemo, useRef, useState } from 'react';
import { Award, Trophy } from 'lucide-react';
import type { Match, Side } from '../types/tournament';
import { useTournament } from '../context/TournamentContext';
import { getScoreCallout, replaySetState } from '../lib/badminton';
import { gsap, prefersReducedMotion, useGSAP } from '../lib/motion';
import { formatMatchTimeRange } from '../lib/time';
import {
  areDependenciesMet,
  computeMatchRefPlan,
  findPlayerPairIds,
  resolveMatchRules,
  resolvePair,
} from '../lib/tournament';
import { BracketMatchCard } from './BracketMatchCard';
import { ModalSheet } from './ModalSheet';
import { ShuttleIcon } from './ShuttleIcon';

type ConnectorState = 'idle' | 'live' | 'won';

const STATE_PRIORITY: Record<ConnectorState, number> = {
  idle: 0,
  live: 1,
  won: 2,
};

function getConnectorState(match?: Match): ConnectorState {
  if (!match) return 'idle';
  if (match.status === 'finished' && match.winnerSide) return 'won';
  if (match.status === 'in_progress') return 'live';
  return 'idle';
}

function getMergeOutletState(a: ConnectorState, b: ConnectorState): ConnectorState {
  if (a === 'won' && b === 'won') return 'won';
  if (a === 'live' || b === 'live' || a === 'won' || b === 'won') return 'live';
  return 'idle';
}

function connectorStroke(state: ConnectorState): string {
  if (state === 'won') return '#d4af37';
  if (state === 'live') return '#22c55e';
  return '#cbd5e1';
}

function connectorWidth(state: ConnectorState): number {
  if (state === 'won') return 2.6;
  if (state === 'live') return 2.2;
  return 1.8;
}

interface ConnectorSeg {
  key: string;
  d: string;
  state: ConnectorState;
  dashed?: boolean;
}

const renderConnectorPaths = (segs: ConnectorSeg[]) =>
  [...segs]
    .sort((x, y) => STATE_PRIORITY[x.state] - STATE_PRIORITY[y.state])
    .map((s) => (
      <path
        key={s.key}
        d={s.d}
        fill="none"
        stroke={connectorStroke(s.state)}
        strokeWidth={connectorWidth(s.state)}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray={s.dashed ? '4 4' : undefined}
        vectorEffect="non-scaling-stroke"
        className={s.state === 'won' ? 'bracket-path-won' : undefined}
      />
    ));

export const BracketVertical: React.FC = () => {
  const { db, myPlayer } = useTournament();
  const [selectedMatchId, setSelectedMatchId] = useState<string | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  const myPairIds = useMemo(
    () => new Set(myPlayer ? findPlayerPairIds(myPlayer, db.pairs) : []),
    [db.pairs, myPlayer]
  );

  const refPlan = useMemo(() => computeMatchRefPlan(db), [db]);

  const m12 = db.matches.m12;
  const m13 = db.matches.m13;
  const m14 = db.matches.m14;
  const m15 = db.matches.m15;
  const m16 = db.matches.m16;
  const m17 = db.matches.m17;

  const wonCount = useMemo(
    () =>
      [m12, m13, m14, m15, m16, m17].filter(
        (m) => m?.status === 'finished' && m.winnerSide
      ).length,
    [m12, m13, m14, m15, m16, m17]
  );

  const prevWonCountRef = useRef<number>(wonCount);

  useGSAP(
    () => {
      const prev = prevWonCountRef.current;
      prevWonCountRef.current = wonCount;
      if (wonCount <= prev || prefersReducedMotion() || !rootRef.current) return;
      const wonPaths = rootRef.current.querySelectorAll('.bracket-path-won');
      if (wonPaths.length > 0) {
        gsap.fromTo(
          wonPaths,
          { opacity: 0.4 },
          { opacity: 1, duration: 0.5, ease: 'power2.out' }
        );
      }
    },
    { scope: rootRef, dependencies: [wonCount] }
  );

  const getServingSide = (match?: Match): Side | null => {
    if (!match || match.status !== 'in_progress') return null;
    const s = match.sets[match.currentSetIndex] ?? match.sets[0];
    if (!s?.initialServe) return null;
    return (
      replaySetState(s.initialServe, s.pointHistory, s.positionOverrides)?.servingSide ?? null
    );
  };

  const renderMatchBox = (
    match: Match | undefined,
    shortTitle: string,
    opts?: { isFinal?: boolean; compact?: boolean }
  ) => {
    if (!match) return null;
    const resA = resolvePair(match.pairASource, db);
    const resB = resolvePair(match.pairBSource, db);
    const courtName = db.courts[String(match.court) as '1' | '2']?.name ?? `Sân ${match.court}`;
    const assignedRef = match.actualMainRef ?? refPlan[match.id] ?? null;
    const isMyRef = Boolean(myPlayer) && assignedRef === myPlayer;

    return (
      <BracketMatchCard
        match={match}
        shortTitle={shortTitle}
        courtName={courtName}
        resA={resA}
        resB={resB}
        servingSide={getServingSide(match)}
        isFinal={opts?.isFinal}
        compact={opts?.compact}
        myPairIds={myPairIds}
        isMyRef={isMyRef}
        onSelect={setSelectedMatchId}
      />
    );
  };

  const s12 = getConnectorState(m12);
  const s13 = getConnectorState(m13);
  const sSemiOut = getMergeOutletState(s12, s13);
  const s16 = getConnectorState(m16);
  const s17 = getConnectorState(m17);

  const champion = resolvePair('winner:m16', db);
  const runnerUp = resolvePair('loser:m16', db);
  const thirdPlace = resolvePair('winner:m17', db);
  const fourthPlace = resolvePair('loser:m17', db);
  const fifthPlace = resolvePair('winner:m14', db);
  const sixthPlace = resolvePair('loser:m14', db);
  const seventhPlace = resolvePair('winner:m15', db);
  const eighthPlace = resolvePair('loser:m15', db);

  // Selected match details for ModalSheet
  const selectedMatch = selectedMatchId ? db.matches[selectedMatchId] : null;
  const selCourt = selectedMatch
    ? db.courts[String(selectedMatch.court) as '1' | '2']
    : null;
  const selResA = selectedMatch ? resolvePair(selectedMatch.pairASource, db) : null;
  const selResB = selectedMatch ? resolvePair(selectedMatch.pairBSource, db) : null;
  const selRules = selectedMatch
    ? resolveMatchRules(selectedMatch, db.tournament.lateMode)
    : null;
  const selSet = selectedMatch
    ? selectedMatch.sets[selectedMatch.currentSetIndex] ?? selectedMatch.sets[0]
    : null;
  const selReplayed = selSet?.initialServe
    ? replaySetState(selSet.initialServe, selSet.pointHistory, selSet.positionOverrides)
    : null;
  const selDepInfo = selectedMatch ? areDependenciesMet(selectedMatch, db) : null;
  const selRef = selectedMatch
    ? selectedMatch.actualMainRef ?? refPlan[selectedMatch.id] ?? 'Tổ trọng tài (chờ chốt cặp)'
    : null;

  return (
    <div ref={rootRef} className="flex flex-col gap-4">
      {/* SECTION 1: TOP 1-4 CHAMPIONSHIP BRACKET TREE */}
      <section className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2 px-0.5">
          <h2 className="font-display text-[22px] font-extrabold text-ink leading-none">
            Nhánh Tranh Cúp Vô Địch (Top 1–4)
          </h2>
          <span className="text-[11px] font-bold text-ink-muted shrink-0">
            Chạm trận xem chi tiết
          </span>
        </div>

        <div className="bg-surface border border-border rounded-card p-3.5 sm:p-4">
          {/* MOBILE (< 640px): Top-Down Vertical Tree */}
          <div className="sm:hidden">
            <div className="text-[10.5px] font-extrabold uppercase tracking-[0.5px] text-ink-muted mb-1.5">
              Vòng Bán kết
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {renderMatchBox(m12, 'BK1', { compact: true })}
              {renderMatchBox(m13, 'BK2', { compact: true })}
            </div>

            {/* Y-Merge SVG */}
            <svg
              viewBox="0 0 200 36"
              preserveAspectRatio="none"
              className="w-full h-8 block"
              aria-hidden="true"
            >
              {renderConnectorPaths([
                { key: 'm12', d: 'M 50 0 V 18 H 100', state: s12 },
                { key: 'm13', d: 'M 150 0 V 18 H 100', state: s13 },
                { key: 'stem', d: 'M 100 18 V 36', state: sSemiOut },
              ])}
            </svg>

            {renderMatchBox(m16, 'Chung kết · FWB Open 2026', { isFinal: true })}

            <svg
              viewBox="0 0 200 24"
              preserveAspectRatio="none"
              className="w-full h-6 block"
              aria-hidden="true"
            >
              {renderConnectorPaths([{ key: 'm16', d: 'M 100 0 V 24', state: s16 }])}
            </svg>

            {/* Mobile Champion Summary Card */}
            <div
              className={`rounded-control bg-navy-950 text-white p-3 border ${
                champion.pair ? 'border-gold shadow-sm' : 'border-navy-700'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="inline-flex items-center gap-1.5 text-[10.5px] font-extrabold uppercase tracking-[0.4px] text-gold">
                  <Trophy className="w-3.5 h-3.5" />
                  Vô Địch FWB Open 2026
                </div>
                <span className="text-[10px] font-bold text-ink-on-dark">2 HC Vàng</span>
              </div>
              <div className="font-display text-[20px] font-extrabold leading-tight mt-1 text-white truncate">
                {champion.pair ? champion.displayName : 'Chờ đội thắng Chung kết'}
              </div>
              <div className="mt-1.5 pt-1.5 border-t border-navy-700 flex items-center justify-between gap-2 text-[11px] text-ink-on-dark">
                <span className="truncate">
                  Á Quân:{' '}
                  <strong className="text-white">
                    {runnerUp.pair ? runnerUp.displayName : 'Thua Chung kết'}
                  </strong>
                </span>
                <span className="shrink-0">2 HC Bạc</span>
              </div>
            </div>

            {/* Mobile 3rd Place Sub-tree */}
            <div className="mt-4 pt-3.5 border-t border-dashed border-border">
              <div className="text-[10.5px] font-extrabold uppercase tracking-[0.5px] text-ink-muted mb-1.5">
                Tranh Hạng 3 · Thua BK1 gặp Thua BK2
              </div>
              {renderMatchBox(m17, 'Tranh Hạng 3')}
              <div className="mt-2 rounded-chip bg-surface-subtle border border-border-subtle px-3 py-2 flex items-center justify-between gap-2 text-[11px]">
                <span className="truncate text-ink">
                  Hạng 3:{' '}
                  <strong>{thirdPlace.pair ? thirdPlace.displayName : 'Thắng trận'}</strong>
                </span>
                <span className="truncate text-ink-muted">
                  Hạng 4: {fourthPlace.pair ? fourthPlace.displayName : 'Thua trận'}
                </span>
              </div>
            </div>
          </div>

          {/* DESKTOP / TABLET (>= 640px): Left-to-Right Broadcast Bracket */}
          <div className="hidden sm:block">
            <div className="grid grid-cols-[1fr_44px_1fr_36px_190px] items-center mb-2 text-[10.5px] font-extrabold uppercase tracking-[0.5px] text-ink-muted">
              <span>Bán kết</span>
              <span />
              <span>Chung kết</span>
              <span />
              <span>Cúp Vô Địch</span>
            </div>

            <div className="grid grid-cols-[1fr_44px_1fr_36px_190px] items-stretch">
              <div className="flex flex-col justify-between gap-4">
                {renderMatchBox(m12, 'BK1')}
                {renderMatchBox(m13, 'BK2')}
              </div>

              <svg
                viewBox="0 0 44 100"
                preserveAspectRatio="none"
                className="w-full h-full block"
                aria-hidden="true"
              >
                {renderConnectorPaths([
                  { key: 'm12', d: 'M 0 24 H 22 V 50', state: s12 },
                  { key: 'm13', d: 'M 0 76 H 22 V 50', state: s13 },
                  { key: 'out', d: 'M 22 50 H 44', state: sSemiOut },
                ])}
              </svg>

              <div className="flex items-center">
                {renderMatchBox(m16, 'Chung kết', { isFinal: true })}
              </div>

              <svg
                viewBox="0 0 36 100"
                preserveAspectRatio="none"
                className="w-full h-full block"
                aria-hidden="true"
              >
                {renderConnectorPaths([{ key: 'm16', d: 'M 0 50 H 36', state: s16 }])}
              </svg>

              <div className="flex items-center">
                <div
                  className={`w-full rounded-control bg-navy-950 text-white p-3 border ${
                    champion.pair ? 'border-gold shadow-sm' : 'border-navy-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 text-[10px] font-extrabold uppercase tracking-[0.4px] text-gold">
                    <span className="inline-flex items-center gap-1">
                      <Trophy className="w-3.5 h-3.5" />
                      Vô Địch
                    </span>
                    <span className="text-ink-on-dark font-bold">2 HC Vàng</span>
                  </div>
                  <div className="font-display text-[19px] font-extrabold leading-tight mt-1 text-white truncate">
                    {champion.pair ? champion.displayName : 'Chờ Chung kết'}
                  </div>

                  <div className="mt-2 pt-2 border-t border-navy-700">
                    <div className="flex items-center justify-between text-[10px] text-ink-on-dark">
                      <span className="font-bold uppercase">Á Quân</span>
                      <span>2 HC Bạc</span>
                    </div>
                    <div className="text-[12px] font-bold text-white truncate mt-0.5">
                      {runnerUp.pair ? runnerUp.displayName : 'Thua Chung kết'}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* 3rd Place Match Row */}
            <div className="mt-4 pt-4 border-t border-dashed border-border grid grid-cols-[1fr_44px_1fr_36px_190px] items-center">
              <div className="rounded-control border border-dashed border-border bg-surface-subtle px-3 py-2.5 text-[11.5px] text-ink-muted">
                <div className="font-extrabold text-ink">Nhánh Tranh Hạng 3</div>
                <div className="mt-0.5">2 cặp thua BK1 &amp; BK2 tranh HCĐ</div>
              </div>

              <svg
                viewBox="0 0 44 40"
                preserveAspectRatio="none"
                className="w-full h-10 block"
                aria-hidden="true"
              >
                {renderConnectorPaths([
                  { key: '3rd-in', d: 'M 0 20 H 44', state: sSemiOut, dashed: true },
                ])}
              </svg>

              <div>{renderMatchBox(m17, 'Tranh Hạng 3')}</div>

              <svg
                viewBox="0 0 36 40"
                preserveAspectRatio="none"
                className="w-full h-10 block"
                aria-hidden="true"
              >
                {renderConnectorPaths([{ key: 'm17', d: 'M 0 20 H 36', state: s17 }])}
              </svg>

              <div className="rounded-control bg-surface-subtle border border-border p-2.5 text-[11.5px]">
                <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-[10px] font-extrabold uppercase text-handoff-ink">
                  <span className="inline-flex items-center gap-1 whitespace-nowrap">
                    <Award className="w-3.5 h-3.5 shrink-0" />
                    Hạng 3 · Hạng 4
                  </span>
                  <span className="whitespace-nowrap shrink-0">2 HCĐ/cặp</span>
                </div>
                <div className="mt-1 font-bold text-ink truncate">
                  3. {thirdPlace.pair ? thirdPlace.displayName : 'Thắng Tranh Hạng 3'}
                </div>
                <div className="text-ink-muted truncate">
                  4. {fourthPlace.pair ? fourthPlace.displayName : 'Thua Tranh Hạng 3'}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 2: PLACEMENT 5-8 PARALLEL MATCHES */}
      <section className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2 px-0.5">
          <h2 className="font-display text-[22px] font-extrabold text-ink leading-none">
            Nhánh Phân Hạng (Hạng 5–8)
          </h2>
          <span className="text-[11px] font-bold text-ink-muted shrink-0">
            Đều nhận Huy chương Đồng
          </span>
        </div>

        <div className="bg-surface border border-border rounded-card p-3.5 sm:p-4 flex flex-col gap-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              {renderMatchBox(m14, 'Tranh Hạng 5–6 (3 A vs 3 B)')}
              <div className="rounded-chip bg-surface-subtle border border-border-subtle px-2.5 py-1.5 text-[11px] text-ink-muted flex items-center justify-between gap-2">
                <span className="truncate">
                  <strong className="text-ink">5.</strong>{' '}
                  {fifthPlace.pair ? fifthPlace.displayName : 'Thắng trận'}
                </span>
                <span className="truncate">
                  <strong className="text-ink">6.</strong>{' '}
                  {sixthPlace.pair ? sixthPlace.displayName : 'Thua trận'}
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              {renderMatchBox(m15, 'Tranh Hạng 7–8 (4 A vs 4 B)')}
              <div className="rounded-chip bg-surface-subtle border border-border-subtle px-2.5 py-1.5 text-[11px] text-ink-muted flex items-center justify-between gap-2">
                <span className="truncate">
                  <strong className="text-ink">7.</strong>{' '}
                  {seventhPlace.pair ? seventhPlace.displayName : 'Thắng trận'}
                </span>
                <span className="truncate">
                  <strong className="text-ink">8.</strong>{' '}
                  {eighthPlace.pair ? eighthPlace.displayName : 'Thua trận'}
                </span>
              </div>
            </div>
          </div>

          <div className="rounded-chip bg-handoff-bg/45 border border-handoff/25 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-handoff-ink font-semibold">
            <span className="inline-flex items-center gap-1.5">
              <Award className="w-3.5 h-3.5 shrink-0" />
              Lưu ý: nếu 2 cặp của Lưu cùng đứng hạng 3 &amp; 4 Bảng B, Sân 8 tự động chờ Sân 7 xong trận 5–6.
            </span>
          </div>
        </div>
      </section>

      {/* MATCH DETAIL MODAL */}
      {selectedMatch && selCourt && selResA && selResB && selRules && selSet && (
        <ModalSheet
          open={Boolean(selectedMatchId)}
          onClose={() => setSelectedMatchId(null)}
          dark
          eyebrow={`${selCourt.name} · Lượt 0${selectedMatch.round} · ${formatMatchTimeRange(
            db.tournament.startTime,
            selectedMatch.offsetStartMin,
            selectedMatch.offsetEndMin
          )}`}
          title={selectedMatch.label}
        >
          <div className="flex items-center justify-between gap-2 mb-3">
            {selectedMatch.status === 'in_progress' ? (
              <span className="inline-flex items-center gap-1.5 bg-live-dark-bg text-live-dark-ink px-2.5 py-1 rounded-chip text-[11px] font-extrabold">
                <span className="size-2 rounded-full bg-live animate-live-dot" />
                Đang đấu trực tiếp
              </span>
            ) : selectedMatch.status === 'finished' ? (
              <span className="inline-flex items-center gap-1.5 bg-live-dark-bg text-gold px-2.5 py-1 rounded-chip text-[11px] font-extrabold">
                Đã kết thúc
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 bg-navy-700 text-ink-on-dark px-2.5 py-1 rounded-chip text-[11px] font-extrabold">
                Chưa bắt đầu
              </span>
            )}
            <span className="text-[11px] text-ink-on-dark font-semibold">
              1 ván chạm {selRules.target} · Cách 2
            </span>
          </div>

          {selectedMatch.status === 'upcoming' && selDepInfo && !selDepInfo.ready && (
            <div className="mb-3 rounded-control bg-navy-800 border border-navy-600 p-3 text-[12px] text-ink-on-dark">
              Đang chờ hoàn thành:{' '}
              {selDepInfo.blockingMatchIds
                .map((id) => db.matches[id]?.label ?? id)
                .join(', ')}
              .
            </div>
          )}

          {selectedMatch.status === 'in_progress' && selReplayed && (
            <div className="mb-3 rounded-control bg-live-mint text-live-ink px-3 py-2 flex items-center justify-between text-[12px] font-extrabold">
              <span className="inline-flex items-center gap-1.5 truncate">
                <ShuttleIcon className="w-3.5 h-3.5 shrink-0" />
                Giao:{' '}
                {(selReplayed.servingSide === 'A' ? selResA.pair : selResB.pair)?.players[
                  selReplayed.serverPlayerIdx
                ]}{' '}
                · {selReplayed.serverBox === 'right' ? 'Ô Phải' : 'Ô Trái'}
              </span>
              <span className="text-[11px] bg-surface px-2 py-0.5 rounded-chip shrink-0">
                Hô: {getScoreCallout(selSet.a, selSet.b, selReplayed.servingSide)}
              </span>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2.5">
            <div
              className={`rounded-control p-3.5 bg-navy-900 border ${
                selectedMatch.winnerSide === 'A'
                  ? 'border-gold'
                  : selReplayed?.servingSide === 'A'
                  ? 'border-live'
                  : 'border-navy-600'
              }`}
            >
              <div className="text-[11px] font-bold text-live-dark-ink uppercase">
                {selResA.pair?.id ?? 'Đội A'}
              </div>
              <div className="text-[13.5px] font-bold mt-0.5 leading-snug">
                {selResA.displayName}
              </div>
              <div className="font-display text-[48px] font-extrabold tabular-nums text-center my-2 leading-none">
                {String(selSet.a).padStart(2, '0')}
              </div>
            </div>

            <div
              className={`rounded-control p-3.5 bg-navy-900 border ${
                selectedMatch.winnerSide === 'B'
                  ? 'border-gold'
                  : selReplayed?.servingSide === 'B'
                  ? 'border-live'
                  : 'border-navy-600'
              }`}
            >
              <div className="text-[11px] font-bold text-ink-on-dark uppercase">
                {selResB.pair?.id ?? 'Đội B'}
              </div>
              <div className="text-[13.5px] font-bold mt-0.5 leading-snug">
                {selResB.displayName}
              </div>
              <div className="font-display text-[48px] font-extrabold tabular-nums text-center my-2 leading-none">
                {String(selSet.b).padStart(2, '0')}
              </div>
            </div>
          </div>

          <div className="mt-3 pt-3 border-t border-navy-700 flex items-center justify-between text-[12px] text-ink-on-dark">
            <span>
              Trọng tài: <strong className="text-white">{selRef}</strong>
            </span>
            <span>{selCourt.name}</span>
          </div>
        </ModalSheet>
      )}
    </div>
  );
};
