import React, { useRef, useState } from 'react';
import type { CourtId } from '../types/tournament';
import { useTournament } from '../context/TournamentContext';
import { checkAlerts, getScoreCallout, replaySetState } from '../lib/badminton';
import { gsap, prefersReducedMotion, useGSAP } from '../lib/motion';
import { formatMatchTimeRange } from '../lib/time';
import { areDependenciesMet, resolveMatchRules, resolvePair, suggestNextRef } from '../lib/tournament';
import { ModalSheet } from './ModalSheet';
import { ShuttleIcon } from './ShuttleIcon';

export const LiveCourtCard: React.FC<{ courtId: CourtId }> = ({ courtId }) => {
  const { db } = useTournament();
  const [openModal, setOpenModal] = useState(false);

  const cardRef = useRef<HTMLButtonElement>(null);
  const scoreARef = useRef<HTMLDivElement>(null);
  const scoreBRef = useRef<HTMLDivElement>(null);

  const court = db.courts[courtId];
  const match = court.currentMatchId ? db.matches[court.currentMatchId] : null;
  const rules = match ? resolveMatchRules(match, db.tournament.lateMode) : null;

  const currentSet = match ? match.sets[match.currentSetIndex] ?? match.sets[0] : null;
  const scoreA = currentSet?.a ?? 0;
  const scoreB = currentSet?.b ?? 0;
  const prevScoreRef = useRef({ a: scoreA, b: scoreB });

  useGSAP(
    () => {
      const prev = prevScoreRef.current;
      if (!prefersReducedMotion()) {
        if (scoreA !== prev.a && scoreARef.current) {
          gsap.fromTo(
            scoreARef.current,
            { scale: 1.18 },
            { scale: 1, duration: 0.22, ease: 'power3.out', clearProps: 'transform' }
          );
        }
        if (scoreB !== prev.b && scoreBRef.current) {
          gsap.fromTo(
            scoreBRef.current,
            { scale: 1.18 },
            { scale: 1, duration: 0.22, ease: 'power3.out', clearProps: 'transform' }
          );
        }
      }
      prevScoreRef.current = { a: scoreA, b: scoreB };
    },
    { scope: cardRef, dependencies: [scoreA, scoreB] }
  );

  const replayed = currentSet?.initialServe
    ? replaySetState(currentSet.initialServe, currentSet.pointHistory, currentSet.positionOverrides)
    : null;

  const resA = match ? resolvePair(match.pairASource, db) : null;
  const resB = match ? resolvePair(match.pairBSource, db) : null;
  const suggestedRef = match ? suggestNextRef(match, db) : null;

  const refDisplay =
    court.activeRefName || suggestedRef?.mainRef || 'Tổ trọng tài (chờ chốt cặp)';

  const statusBadge = () => {
    if (court.screenState === 'in_progress') {
      return (
        <span className="inline-flex items-center gap-1.5 bg-live-dark-bg text-live-dark-ink px-2.5 py-1 rounded-chip text-[11px] font-extrabold">
          <span className="size-2 rounded-full bg-live animate-live-dot" />
          Đang đấu
        </span>
      );
    }
    if (court.screenState === 'handoff') {
      return (
        <span className="inline-flex items-center gap-1.5 bg-handoff-bg text-handoff-ink px-2.5 py-1 rounded-chip text-[11px] font-extrabold">
          <span className="size-2 rounded-full bg-handoff" />
          Chờ nhận máy
        </span>
      );
    }
    if (court.screenState === 'waiting') {
      return (
        <span className="inline-flex items-center gap-1.5 bg-navy-700 text-ink-on-dark px-2.5 py-1 rounded-chip text-[11px] font-extrabold">
          Chờ sân kia
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 bg-live-dark-bg text-gold px-2.5 py-1 rounded-chip text-[11px] font-extrabold">
        Hoàn thành
      </span>
    );
  };

  const alerts = match && rules ? checkAlerts(match, rules) : null;

  const renderPairLines = (
    pair: NonNullable<typeof resA>['pair'],
    placeholder: string
  ) => {
    if (!pair) {
      return <div className="text-[13.5px] font-extrabold text-ink-on-dark leading-snug">{placeholder}</div>;
    }
    return (
      <div className="text-[14px] font-bold text-white leading-[1.25]">
        <div className="truncate">{pair.players[0]}</div>
        <div className="truncate">{pair.players[1]}</div>
      </div>
    );
  };

  const depInfo = match ? areDependenciesMet(match, db) : null;

  return (
    <>
      <button
        ref={cardRef}
        type="button"
        onClick={() => match && setOpenModal(true)}
        className="w-full text-left bg-navy-950 rounded-card p-3.5 text-white shadow-sm active:scale-[0.99] transition-transform"
      >
        {/* Top Row */}
        <div className="flex items-center justify-between gap-2 pb-2.5">
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-display text-[19px] font-extrabold text-white leading-none">
              {court.name}
            </span>
            {match && (
              <span className="text-[11px] font-bold text-ink-on-dark truncate">
                Lượt 0{match.round}
              </span>
            )}
          </div>
          {statusBadge()}
        </div>

        {/* Center Match Scoreboard */}
        {match && resA && resB ? (
          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 py-2">
            {/* Side A */}
            <div className="min-w-0 flex items-center justify-between gap-2">
              <div className="min-w-0">
                {renderPairLines(resA.pair, resA.placeholder)}
                <div className="mt-1 flex items-center gap-1 text-[11px] font-semibold">
                  {replayed?.servingSide === 'A' ? (
                    <span className="inline-flex items-center gap-1 text-live-dark-ink truncate">
                      <ShuttleIcon className="w-3 h-3 shrink-0" />
                      <span className="truncate">{resA.pair?.players[replayed.serverPlayerIdx]}</span>
                    </span>
                  ) : (
                    <span className="text-ink-on-dark-muted">
                      {court.screenState === 'in_progress' ? 'Đỡ giao' : resA.pair?.id ?? 'Đội A'}
                    </span>
                  )}
                </div>
              </div>
              <div
                ref={scoreARef}
                className="size-[46px] rounded-chip bg-navy-700 flex items-center justify-center shrink-0"
              >
                <span className="font-display text-[28px] font-extrabold tabular-nums text-white leading-none">
                  {String(scoreA).padStart(2, '0')}
                </span>
              </div>
            </div>

            <div className="w-px h-10 bg-navy-600" />

            {/* Side B */}
            <div className="min-w-0 flex items-center justify-between gap-2">
              <div className="min-w-0">
                {renderPairLines(resB.pair, resB.placeholder)}
                <div className="mt-1 flex items-center gap-1 text-[11px] font-semibold">
                  {replayed?.servingSide === 'B' ? (
                    <span className="inline-flex items-center gap-1 text-live-dark-ink truncate">
                      <ShuttleIcon className="w-3 h-3 shrink-0" />
                      <span className="truncate">{resB.pair?.players[replayed.serverPlayerIdx]}</span>
                    </span>
                  ) : (
                    <span className="text-ink-on-dark-muted">
                      {court.screenState === 'in_progress' ? 'Đỡ giao' : resB.pair?.id ?? 'Đội B'}
                    </span>
                  )}
                </div>
              </div>
              <div
                ref={scoreBRef}
                className="size-[46px] rounded-chip bg-navy-700 flex items-center justify-center shrink-0"
              >
                <span className="font-display text-[28px] font-extrabold tabular-nums text-white leading-none">
                  {String(scoreB).padStart(2, '0')}
                </span>
              </div>
            </div>
          </div>
        ) : (
          <div className="py-4 text-center text-[13px] text-ink-on-dark font-semibold">
            {court.name} đã hoàn thành tất cả trận đấu!
          </div>
        )}

        {/* Footer */}
        {match && (
          <div className="mt-2 pt-2.5 border-t border-navy-700 flex items-center justify-between gap-2 text-[11.5px] text-ink-on-dark">
            <span className="truncate">
              Trọng tài: <strong className="text-white">{refDisplay}</strong>
            </span>
            <span className="shrink-0 text-[11px] font-semibold text-gold">Chạm xem chi tiết</span>
          </div>
        )}
      </button>

      {/* Read-only Live Detail Modal */}
      {match && resA && resB && rules && (
        <ModalSheet
          open={openModal}
          onClose={() => setOpenModal(false)}
          dark
          eyebrow={`${court.name} · Lượt 0${match.round} · ${formatMatchTimeRange(
            db.tournament.startTime,
            match.offsetStartMin,
            match.offsetEndMin
          )}`}
          title={match.label}
        >
          <div className="flex items-center justify-between gap-2 mb-3">
            {statusBadge()}
            <span className="text-[11.5px] font-semibold text-ink-on-dark">
              Chế độ xem trực tiếp
            </span>
          </div>

          {court.screenState === 'waiting' && depInfo && !depInfo.ready && (
            <div className="mb-3 rounded-control bg-navy-800 border border-navy-600 p-3 text-[12px] text-ink-on-dark">
              {match.id === 'm12' && depInfo.blockingMatchIds.includes('m9')
                ? `${db.courts['2'].name} nghỉ lượt 5 — đang chờ kết quả trận cuối Bảng A (Trận 9) ở ${db.courts['1'].name}.`
                : `Đang chờ hoàn thành: ${depInfo.blockingMatchIds.map((id) => db.matches[id]?.label ?? id).join(', ')}.`}
            </div>
          )}

          {replayed && (
            <div className="mb-3 rounded-control bg-live-mint text-live-ink px-3 py-2 flex items-center justify-between text-[12.5px] font-extrabold">
              <span className="inline-flex items-center gap-1.5">
                <ShuttleIcon className="w-3.5 h-3.5" />
                Giao cầu:{' '}
                {(replayed.servingSide === 'A' ? resA.pair : resB.pair)?.players[
                  replayed.serverPlayerIdx
                ]}{' '}
                · {replayed.serverBox === 'right' ? 'Ô Phải (Chẵn)' : 'Ô Trái (Lẻ)'}
              </span>
              <span className="text-[11px] bg-surface px-2 py-0.5 rounded-chip">
                Hô: {getScoreCallout(scoreA, scoreB, replayed.servingSide)}
              </span>
            </div>
          )}

          {alerts && (alerts.matchPointSide || alerts.setPointSide || alerts.isDeuce) && (
            <div className="mb-3 flex flex-wrap gap-1.5">
              {alerts.matchPointSide && (
                <span className="px-2.5 py-1 rounded-full bg-gold text-navy-950 text-[11px] font-extrabold">
                  ĐIỂM QUYẾT ĐỊNH · Cặp {alerts.matchPointSide}
                </span>
              )}
              {!alerts.matchPointSide && alerts.setPointSide && (
                <span className="px-2.5 py-1 rounded-full bg-live text-navy-950 text-[11px] font-extrabold">
                  ĐIỂM VÁN · Cặp {alerts.setPointSide}
                </span>
              )}
              {alerts.isDeuce && (
                <span className="px-2.5 py-1 rounded-full bg-handoff-bg text-handoff-ink text-[11px] font-extrabold">
                  HÒA · CÁCH 2 ĐIỂM
                </span>
              )}
            </div>
          )}

          <div className="grid grid-cols-2 gap-2.5">
            <div
              className={`rounded-control p-3.5 bg-navy-900 border ${
                replayed?.servingSide === 'A' ? 'border-live' : 'border-navy-600'
              }`}
            >
              <div className="text-[11px] font-bold text-live-dark-ink uppercase">
                {resA.pair?.id ?? 'Đội A'}
              </div>
              <div className="text-[14px] font-bold mt-0.5 leading-snug">
                {resA.displayName}
              </div>
              <div className="font-display text-[56px] font-extrabold tabular-nums text-center my-2 leading-none">
                {String(scoreA).padStart(2, '0')}
              </div>
            </div>

            <div
              className={`rounded-control p-3.5 bg-navy-900 border ${
                replayed?.servingSide === 'B' ? 'border-live' : 'border-navy-600'
              }`}
            >
              <div className="text-[11px] font-bold text-ink-on-dark uppercase">
                {resB.pair?.id ?? 'Đội B'}
              </div>
              <div className="text-[14px] font-bold mt-0.5 leading-snug">
                {resB.displayName}
              </div>
              <div className="font-display text-[56px] font-extrabold tabular-nums text-center my-2 leading-none">
                {String(scoreB).padStart(2, '0')}
              </div>
            </div>
          </div>

          <div className="mt-3 pt-3 border-t border-navy-700 flex items-center justify-between text-[12px] text-ink-on-dark">
            <span>
              Trọng tài: <strong className="text-white">{refDisplay}</strong>
            </span>
            <span>Luật: 1 ván chạm {rules.target} (cách 2, không giới hạn)</span>
          </div>
        </ModalSheet>
      )}
    </>
  );
};
