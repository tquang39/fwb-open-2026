import React, { useMemo, useRef, useState } from 'react';
import { Award, Trophy } from 'lucide-react';
import type { Match, Side } from '../types/tournament';
import { useTournament } from '../context/TournamentContext';
import { getScoreCallout, replaySetState } from '../lib/badminton';
import { gsap, prefersReducedMotion, useGSAP } from '../lib/motion';
import { getPlayersFromPairs } from '../lib/seed';
import { formatMatchTimeRange } from '../lib/time';
import {
  areDependenciesMet,
  computeMatchRefPlan,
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

  const myPairId = useMemo(
    () =>
      myPlayer
        ? getPlayersFromPairs(db.pairs).find((p) => p.name === myPlayer)?.pairId ?? null
        : null,
    [db.pairs, myPlayer]
  );

  const refPlan = useMemo(() => computeMatchRefPlan(db), [db]);

  const m10 = db.matches.m10;
  const m11 = db.matches.m11;
  const m12 = db.matches.m12;
  const m13 = db.matches.m13;
  const m14 = db.matches.m14;
  const m15 = db.matches.m15;

  const wonCount = useMemo(
    () =>
      [m10, m11, m12, m13, m14, m15].filter(
        (m) => m?.status === 'finished' && m.winnerSide
      ).length,
    [m10, m11, m12, m13, m14, m15]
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
        myPairId={myPairId}
        isMyRef={isMyRef}
        onSelect={setSelectedMatchId}
      />
    );
  };

  const s10 = getConnectorState(m10);
  const s11 = getConnectorState(m11);
  const sSemiOut = getMergeOutletState(s10, s11);
  const s14 = getConnectorState(m14);
  const s15 = getConnectorState(m15);
  const s12 = getConnectorState(m12);
  const s13 = getConnectorState(m13);

  const champion = resolvePair('winner:m14', db);
  const runnerUp = resolvePair('loser:m14', db);
  const thirdPlace = resolvePair('winner:m15', db);
  const fourthPlace = resolvePair('loser:m15', db);
  const rankA3 = resolvePair('rank:A:3', db);
  const fifthPlace = resolvePair('winner:m13', db);
  const sixthPlace = resolvePair('loser:m13', db);
  const seventhPlace = resolvePair('loser:m12', db);

  const sByeA3: ConnectorState = rankA3.pair ? 'won' : 'idle';
  const sPlacementOut = getMergeOutletState(s12, sByeA3);
  const isA3Mine = Boolean(myPairId && rankA3.pair?.id === myPairId);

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
              {renderMatchBox(m10, 'BK1', { compact: true })}
              {renderMatchBox(m11, 'BK2', { compact: true })}
            </div>

            {/* Y-Merge SVG */}
            <svg
              viewBox="0 0 200 36"
              preserveAspectRatio="none"
              className="w-full h-8 block"
              aria-hidden="true"
            >
              {renderConnectorPaths([
                { key: 'm10', d: 'M 50 0 V 18 H 100', state: s10 },
                { key: 'm11', d: 'M 150 0 V 18 H 100', state: s11 },
                { key: 'stem', d: 'M 100 18 V 36', state: sSemiOut },
              ])}
            </svg>

            {renderMatchBox(m14, 'Chung kết · FWB Open 2026', { isFinal: true })}

            <svg
              viewBox="0 0 200 24"
              preserveAspectRatio="none"
              className="w-full h-6 block"
              aria-hidden="true"
            >
              {renderConnectorPaths([{ key: 'm14', d: 'M 100 0 V 24', state: s14 }])}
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
              {renderMatchBox(m15, 'Tranh Hạng 3')}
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
                {renderMatchBox(m10, 'BK1')}
                {renderMatchBox(m11, 'BK2')}
              </div>

              <svg
                viewBox="0 0 44 100"
                preserveAspectRatio="none"
                className="w-full h-full block"
                aria-hidden="true"
              >
                {renderConnectorPaths([
                  { key: 'm10', d: 'M 0 24 H 22 V 50', state: s10 },
                  { key: 'm11', d: 'M 0 76 H 22 V 50', state: s11 },
                  { key: 'out', d: 'M 22 50 H 44', state: sSemiOut },
                ])}
              </svg>

              <div className="flex items-center">
                {renderMatchBox(m14, 'Chung kết', { isFinal: true })}
              </div>

              <svg
                viewBox="0 0 36 100"
                preserveAspectRatio="none"
                className="w-full h-full block"
                aria-hidden="true"
              >
                {renderConnectorPaths([{ key: 'm14', d: 'M 0 50 H 36', state: s14 }])}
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

              <div>{renderMatchBox(m15, 'Tranh Hạng 3')}</div>

              <svg
                viewBox="0 0 36 40"
                preserveAspectRatio="none"
                className="w-full h-10 block"
                aria-hidden="true"
              >
                {renderConnectorPaths([{ key: 'm15', d: 'M 0 20 H 36', state: s15 }])}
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

      {/* SECTION 2: PLACEMENT 5-6-7 STEPLADDER BRACKET TREE */}
      <section className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2 px-0.5">
          <h2 className="font-display text-[22px] font-extrabold text-ink leading-none">
            Nhánh Phân Hạng (Hạng 5–6–7)
          </h2>
          <span className="text-[11px] font-bold text-ink-muted shrink-0">
            Đều nhận Huy chương Đồng
          </span>
        </div>

        <div className="bg-surface border border-border rounded-card p-3.5 sm:p-4">
          {/* MOBILE (< 640px): Top-Down Stepladder */}
          <div className="sm:hidden">
            <div className="grid grid-cols-2 gap-2.5 items-stretch">
              <div className="flex flex-col gap-1.5">
                {renderMatchBox(m12, 'Phân hạng', { compact: true })}
                <div className="rounded-chip bg-surface-subtle border border-border-subtle px-2 py-1.5 text-[10.5px] text-ink-muted leading-tight">
                  Thua → <strong className="text-ink">Hạng 7:</strong>{' '}
                  {seventhPlace.pair ? seventhPlace.displayName : '2 HCĐ'}
                </div>
              </div>

              <div
                className={`rounded-control border border-dashed p-2.5 flex flex-col justify-center ${
                  isA3Mine
                    ? 'bg-gold-bg border-gold'
                    : 'bg-surface-subtle border-border'
                }`}
              >
                <span className="inline-flex self-start px-1.5 py-0.5 rounded bg-surface-tint text-ink-muted text-[9.5px] font-extrabold uppercase">
                  Miễn vòng đầu
                </span>
                <div className="text-[11.5px] font-extrabold text-ink mt-1.5">
                  Hạng 3 Bảng A
                </div>
                <div className="text-[11px] font-bold text-ink-muted leading-snug mt-0.5 break-words">
                  {rankA3.pair ? rankA3.displayName : 'Chờ chốt Bảng A'}
                </div>
                {isA3Mine && (
                  <span className="inline-flex self-start mt-1.5 px-1.5 py-0.5 rounded bg-navy-950 text-gold text-[9.5px] font-extrabold">
                    Cặp của bạn
                  </span>
                )}
              </div>
            </div>

            <svg
              viewBox="0 0 200 36"
              preserveAspectRatio="none"
              className="w-full h-8 block"
              aria-hidden="true"
            >
              {renderConnectorPaths([
                { key: 'm12', d: 'M 50 0 V 18 H 100', state: s12 },
                { key: 'a3', d: 'M 150 0 V 18 H 100', state: sByeA3, dashed: !rankA3.pair },
                { key: 'stem', d: 'M 100 18 V 36', state: sPlacementOut },
              ])}
            </svg>

            {renderMatchBox(m13, 'Tranh Hạng 5')}

            <div className="mt-2 rounded-chip bg-surface-subtle border border-border-subtle px-3 py-2 flex items-center justify-between gap-2 text-[11px]">
              <span className="truncate text-ink">
                Hạng 5: <strong>{fifthPlace.pair ? fifthPlace.displayName : 'Thắng trận'}</strong>
              </span>
              <span className="truncate text-ink-muted">
                Hạng 6: {sixthPlace.pair ? sixthPlace.displayName : 'Thua trận'}
              </span>
            </div>
          </div>

          {/* DESKTOP / TABLET (>= 640px): Left-to-Right Stepladder */}
          <div className="hidden sm:block">
            <div className="grid grid-cols-[1fr_44px_1fr_36px_190px] items-center mb-2 text-[10.5px] font-extrabold uppercase tracking-[0.5px] text-ink-muted">
              <span>Vòng Phân Hạng</span>
              <span />
              <span>Tranh Hạng 5</span>
              <span />
              <span>Thứ Hạng 5–6–7</span>
            </div>

            <div className="grid grid-cols-[1fr_44px_1fr_36px_190px] items-stretch">
              <div className="flex flex-col justify-between gap-3.5">
                <div>
                  {renderMatchBox(m12, 'Phân hạng')}
                  <div className="mt-1.5 text-[11px] text-ink-muted px-1">
                    Đội thua nhận ngay <strong className="text-ink">Hạng 7 (2 HC Đồng)</strong>
                  </div>
                </div>

                <div
                  className={`rounded-control border border-dashed p-3 ${
                    isA3Mine
                      ? 'bg-gold-bg border-gold'
                      : 'bg-surface-subtle border-border'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[10px] font-extrabold uppercase text-ink-muted">
                      Miễn vòng đầu · Chờ sẵn
                    </span>
                    {isA3Mine && (
                      <span className="px-1.5 py-0.5 rounded bg-navy-950 text-gold text-[9.5px] font-extrabold">
                        Bạn
                      </span>
                    )}
                  </div>
                  <div className="text-[12.5px] font-extrabold text-ink mt-1">
                    Hạng 3 Bảng A
                  </div>
                  <div className="text-[11.5px] font-semibold text-ink-muted mt-0.5 truncate">
                    {rankA3.pair ? rankA3.displayName : 'Chờ chốt kết quả Bảng A'}
                  </div>
                </div>
              </div>

              <svg
                viewBox="0 0 44 100"
                preserveAspectRatio="none"
                className="w-full h-full block"
                aria-hidden="true"
              >
                {renderConnectorPaths([
                  { key: 'm12', d: 'M 0 23 H 22 V 50', state: s12 },
                  { key: 'a3', d: 'M 0 77 H 22 V 50', state: sByeA3, dashed: !rankA3.pair },
                  { key: 'out', d: 'M 22 50 H 44', state: sPlacementOut },
                ])}
              </svg>

              <div className="flex items-center">{renderMatchBox(m13, 'Tranh Hạng 5')}</div>

              <svg
                viewBox="0 0 36 100"
                preserveAspectRatio="none"
                className="w-full h-full block"
                aria-hidden="true"
              >
                {renderConnectorPaths([{ key: 'm13', d: 'M 0 50 H 36', state: s13 }])}
              </svg>

              <div className="flex items-center">
                <div className="w-full rounded-control bg-surface-subtle border border-border p-3 text-[11.5px] flex flex-col gap-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-[10px] font-extrabold uppercase text-handoff-ink">
                    <span className="inline-flex items-center gap-1 whitespace-nowrap">
                      <Award className="w-3.5 h-3.5 shrink-0" />
                      Phân hạng 5–6–7
                    </span>
                    <span className="whitespace-nowrap shrink-0">2 HCĐ/cặp</span>
                  </div>
                  <div className="truncate font-bold text-ink">
                    5. {fifthPlace.pair ? fifthPlace.displayName : 'Thắng Tranh Hạng 5'}
                  </div>
                  <div className="truncate text-ink-muted">
                    6. {sixthPlace.pair ? sixthPlace.displayName : 'Thua Tranh Hạng 5'}
                  </div>
                  <div className="truncate text-ink-muted pt-1 border-t border-border-subtle">
                    7. {seventhPlace.pair ? seventhPlace.displayName : 'Thua Phân hạng'}
                  </div>
                </div>
              </div>
            </div>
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
