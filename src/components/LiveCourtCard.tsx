import React, { useState } from 'react';
import type { CourtId, Side } from '../types/tournament';
import { useTournament } from '../context/TournamentContext';
import { checkAlerts, getActiveStreak, getScoreCallout, replaySetState } from '../lib/badminton';
import { formatMatchTimeRange } from '../lib/time';
import {
  areDependenciesMet,
  computeRound5Court2Plan,
  formatPairPlayers,
  resolveMatchRules,
  resolvePair,
  suggestNextRef,
} from '../lib/tournament';
import { LiveCourt3DStage } from './LiveCourt3DStage';
import { LiveCourtRadarStage, type CourtViewMode } from './LiveCourtRadarStage';
import { ModalSheet } from './ModalSheet';
import { ShuttleIcon } from './ShuttleIcon';

export const LiveCourtCard: React.FC<{
  courtId: CourtId;
  viewMode?: CourtViewMode;
}> = ({ courtId, viewMode = '3d' }) => {
  const { db } = useTournament();
  const [openModal, setOpenModal] = useState(false);

  const court = db.courts[courtId];
  const match = court.currentMatchId ? db.matches[court.currentMatchId] : null;
  const rules = match ? resolveMatchRules(match, db.tournament.lateMode) : null;

  const currentSet = match ? match.sets[match.currentSetIndex] ?? match.sets[0] : null;
  const scoreA = currentSet?.a ?? 0;
  const scoreB = currentSet?.b ?? 0;
  const pointHistory = currentSet?.pointHistory ?? [];

  const replayed = currentSet?.initialServe
    ? replaySetState(currentSet.initialServe, pointHistory, currentSet.positionOverrides)
    : null;

  const resA = match ? resolvePair(match.pairASource, db) : null;
  const resB = match ? resolvePair(match.pairBSource, db) : null;
  const suggestedRef = match ? suggestNextRef(match, db) : null;

  const refDisplay =
    court.activeRefName || suggestedRef?.mainRef || 'Tổ trọng tài (chờ chốt cặp)';

  const statusBadge = () => {
    if (court.screenState === 'in_progress') {
      return (
        <span className="inline-flex items-center gap-1.5 bg-live-dark-bg text-live-dark-ink px-2.5 py-1 rounded-chip text-[11px] font-extrabold border border-live/30">
          <span className="size-2 rounded-full bg-live animate-live-dot" />
          Đang đấu
        </span>
      );
    }
    if (court.screenState === 'handoff') {
      return (
        <span className="inline-flex items-center gap-1.5 bg-handoff-bg text-handoff-ink px-2.5 py-1 rounded-chip text-[11px] font-extrabold">
          <span className="size-2 rounded-full bg-handoff" />
          Chờ trọng tài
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
  const depInfo = match ? areDependenciesMet(match, db) : null;

  const leftSide: Side = match?.courtFlipped ? 'B' : 'A';
  const rightSide: Side = match?.courtFlipped ? 'A' : 'B';

  const leftPair = leftSide === 'A' ? resA : resB;
  const rightPair = rightSide === 'A' ? resA : resB;
  const scoreLeft = leftSide === 'A' ? scoreA : scoreB;
  const scoreRight = rightSide === 'A' ? scoreA : scoreB;

  const serverNameA =
    replayed?.servingSide === 'A'
      ? resA?.pair?.players[replayed.serverPlayerIdx] ?? null
      : null;
  const serverNameB =
    replayed?.servingSide === 'B'
      ? resB?.pair?.players[replayed.serverPlayerIdx] ?? null
      : null;
  const serverNameLeft = leftSide === 'A' ? serverNameA : serverNameB;
  const serverNameRight = rightSide === 'A' ? serverNameA : serverNameB;

  const streak = getActiveStreak(pointHistory);
  const lastScoringSide: Side | null =
    pointHistory.length > 0 ? pointHistory[pointHistory.length - 1] : null;
  const pointTrigger = scoreA + scoreB;

  return (
    <>
      <button
        type="button"
        onClick={() => match && setOpenModal(true)}
        onPointerMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          e.currentTarget.style.setProperty('--mx', `${e.clientX - rect.left}px`);
          e.currentTarget.style.setProperty('--my', `${e.clientY - rect.top}px`);
        }}
        className="w-full text-left liquid-glass-dark liquid-specular liquid-chromatic-rim rounded-card overflow-hidden text-white active:scale-[0.99] transition-transform"
      >
        {/* Top Bar */}
        <div className="px-3.5 pt-3 pb-2.5 border-b border-white/8 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-display text-[19px] font-extrabold text-white leading-none">
              {court.name}
            </span>
            {match && (
              <span className="text-[11px] font-bold text-ink-on-dark truncate">
                Lượt 0{match.round}
              </span>
            )}
            {alerts?.matchPointSide && court.screenState === 'in_progress' && (
              <span className="px-1.5 py-0.5 rounded bg-gold text-navy-950 text-[10px] font-extrabold uppercase leading-none">
                Match Pt
              </span>
            )}
            {!alerts?.matchPointSide && alerts?.isDeuce && court.screenState === 'in_progress' && (
              <span className="px-1.5 py-0.5 rounded bg-handoff-bg text-handoff-ink text-[10px] font-extrabold uppercase leading-none">
                Hòa · Cách 2
              </span>
            )}
          </div>
          {statusBadge()}
        </div>

        {/* Center Animated Court Stage (3D Perspective or Top-Down Radar) */}
        {match && leftPair && rightPair ? (
          viewMode === 'radar' ? (
            <LiveCourtRadarStage
              courtId={courtId}
              screenState={court.screenState}
              leftSide={leftSide}
              rightSide={rightSide}
              leftPair={leftPair}
              rightPair={rightPair}
              scoreLeft={scoreLeft}
              scoreRight={scoreRight}
              replayed={replayed}
              matchPointSide={alerts?.matchPointSide ?? null}
              lastScoringSide={lastScoringSide}
              pointTrigger={pointTrigger}
            />
          ) : (
            <LiveCourt3DStage
              courtId={courtId}
              screenState={court.screenState}
              leftSide={leftSide}
              rightSide={rightSide}
              leftPair={leftPair}
              rightPair={rightPair}
              scoreLeft={scoreLeft}
              scoreRight={scoreRight}
              servingSide={replayed?.servingSide ?? null}
              serverBox={replayed?.serverBox ?? null}
              serverNameLeft={serverNameLeft}
              serverNameRight={serverNameRight}
              matchPointSide={alerts?.matchPointSide ?? null}
              lastScoringSide={lastScoringSide}
              pointTrigger={pointTrigger}
            />
          )
        ) : (
          <div className="py-10 px-4 text-center text-[13px] text-ink-on-dark font-semibold">
            {court.name} đã hoàn thành tất cả trận đấu!
          </div>
        )}

        {/* Footer */}
        {match && (
          <div className="px-3.5 py-2.5 border-t border-white/10 bg-navy-950/55 backdrop-blur-md flex items-center justify-between gap-2 text-[11.5px] text-ink-on-dark">
            <span className="truncate">
              Trọng tài: <strong className="text-white">{refDisplay}</strong>
              {viewMode === 'radar' &&
              replayed &&
              court.screenState === 'in_progress' ? (
                <span className="text-gold font-bold">
                  {' '}
                  · Giao:{' '}
                  {serverNameA ?? serverNameB ?? '—'} (
                  {replayed.serverBox === 'right' ? 'Ô Phải' : 'Ô Trái'})
                </span>
              ) : (
                streak &&
                streak.count >= 3 &&
                court.screenState === 'in_progress' && (
                  <span className="text-gold font-bold">
                    {' '}
                    · Chuỗi +{streak.count} điểm
                  </span>
                )
              )}
            </span>
            <span className="shrink-0 text-[11px] font-semibold text-gold">Chi tiết ›</span>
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

          {court.screenState === 'waiting' && depInfo && !depInfo.ready && (() => {
            const round5Plan =
              match.id === 'm12' && depInfo.blockingMatchIds.includes('m9')
                ? computeRound5Court2Plan(db)
                : null;
            return (
              <div className="mb-3 rounded-control bg-navy-800 border border-navy-600 p-3 text-[12px] text-ink-on-dark">
                {round5Plan ? (
                  <>
                    <div>{round5Plan.reason}</div>
                    {round5Plan.suggestedOpenPlayPairs.length >= 2 && (
                      <div className="mt-1.5 text-gold font-bold">
                        Gợi ý giao lưu (không tính điểm):{' '}
                        {formatPairPlayers(round5Plan.suggestedOpenPlayPairs[0])} gặp{' '}
                        {formatPairPlayers(round5Plan.suggestedOpenPlayPairs[1])}
                      </div>
                    )}
                  </>
                ) : (
                  `Đang chờ hoàn thành: ${depInfo.blockingMatchIds.map((id) => db.matches[id]?.label ?? id).join(', ')}.`
                )}
              </div>
            );
          })()}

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
