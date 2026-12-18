import React, { useState } from 'react';
import { X } from 'lucide-react';
import type { CourtId } from '../types/tournament';
import { useTournament } from '../context/TournamentContext';
import { checkAlerts, countSetsWon, getScoreCallout, replaySetState } from '../lib/badminton';
import { formatMatchTimeRange } from '../lib/time';
import { areDependenciesMet, resolveMatchRules, resolvePair } from '../lib/tournament';
import { ShuttleIcon } from './ShuttleIcon';

export const LiveCourtCard: React.FC<{ courtId: CourtId }> = ({ courtId }) => {
  const { db } = useTournament();
  const [openModal, setOpenModal] = useState(false);

  const court = db.courts[courtId];
  const match = court.currentMatchId ? db.matches[court.currentMatchId] : null;
  const rules = match ? resolveMatchRules(match, db.tournament.lateMode) : null;

  const currentSet = match ? match.sets[match.currentSetIndex] ?? match.sets[0] : null;
  const replayed = currentSet?.initialServe
    ? replaySetState(currentSet.initialServe, currentSet.pointHistory, currentSet.positionOverrides)
    : null;

  const resA = match ? resolvePair(match.pairASource, db) : null;
  const resB = match ? resolvePair(match.pairBSource, db) : null;
  const refRes = match ? resolvePair(match.refPairSource, db) : null;

  const refDisplay =
    court.activeRefName && court.assistantRefName
      ? `${court.activeRefName} · ${court.assistantRefName}`
      : refRes?.pair
      ? `${refRes.pair.players[0]} · ${refRes.pair.players[1]}`
      : refRes?.placeholder ?? 'Chờ xác định';

  const statusBadge = () => {
    if (court.screenState === 'in_progress') {
      return (
        <span className="inline-flex items-center gap-1.5 bg-[#183B39] text-[#9DF6BF] px-2.5 py-1 rounded-[6px] text-[10px] font-black tracking-[0.6px]">
          <span className="size-[7px] rounded-full bg-[#22C55E] animate-live-dot" />
          LIVE
        </span>
      );
    }
    if (court.screenState === 'handoff') {
      return (
        <span className="inline-flex items-center gap-1.5 bg-[#FFEDCC] text-[#714100] px-2.5 py-1 rounded-[6px] text-[10px] font-black tracking-[0.6px]">
          <span className="size-[7px] rounded-full bg-[#F59E0B]" />
          CHỜ NHẬN MÁY
        </span>
      );
    }
    if (court.screenState === 'waiting') {
      return (
        <span className="inline-flex items-center gap-1.5 bg-[#1C3B5F] text-[#C1D0E1] px-2.5 py-1 rounded-[6px] text-[10px] font-black tracking-[0.6px]">
          CHỜ SÂN KIA
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 bg-[#183B39] text-[#D4AF37] px-2.5 py-1 rounded-[6px] text-[10px] font-black tracking-[0.6px]">
        HOÀN THÀNH
      </span>
    );
  };

  const alerts = match && rules ? checkAlerts(match, rules) : null;
  const setsWon = match && rules ? countSetsWon(match.sets, rules.target, rules.cap) : { a: 0, b: 0 };

  const renderPairLines = (
    pair: NonNullable<typeof resA>['pair'],
    placeholder: string
  ) => {
    if (!pair) {
      return <div className="text-[13.5px] font-extrabold text-[#C1D0E1] leading-snug">{placeholder}</div>;
    }
    return (
      <div className="text-[14px] font-extrabold text-white leading-[1.25]">
        <div className="truncate">{pair.players[0]}</div>
        <div className="truncate">{pair.players[1]}</div>
      </div>
    );
  };

  const depInfo = match ? areDependenciesMet(match, db) : null;

  return (
    <>
      <button
        type="button"
        onClick={() => match && setOpenModal(true)}
        className="w-full text-left bg-[#0B1F3A] rounded-[13px] p-3.5 text-white shadow-sm active:scale-[0.99] transition-transform"
      >
        {/* Top Row */}
        <div className="flex items-center justify-between gap-2 pb-2.5">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-[14px] font-black text-white">{court.name}</span>
            {match && (
              <span className="text-[10.5px] font-bold tracking-[0.6px] text-[#C1D0E1] uppercase truncate">
                LƯỢT 0{match.round} {rules?.bestOf === 3 ? `· VÁN ${match.currentSetIndex + 1}/3` : ''}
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
                    <span className="inline-flex items-center gap-1 text-[#9DF6BF]">
                      <ShuttleIcon className="w-3 h-3" />
                      {resA.pair?.players[replayed.serverPlayerIdx]}
                    </span>
                  ) : (
                    <span className="text-[#8FA7C2]">
                      {court.screenState === 'in_progress' ? 'Đỡ giao' : resA.pair?.id ?? 'Đội A'}
                    </span>
                  )}
                </div>
              </div>
              <div className="size-[46px] rounded-[9px] bg-[#1C3B5F] flex items-center justify-center shrink-0">
                <span className="text-[22px] font-black tabular-nums text-white">
                  {String(currentSet?.a ?? 0).padStart(2, '0')}
                </span>
              </div>
            </div>

            <div className="w-px h-10 bg-[#354E6B]" />

            {/* Side B */}
            <div className="min-w-0 flex items-center justify-between gap-2">
              <div className="min-w-0">
                {renderPairLines(resB.pair, resB.placeholder)}
                <div className="mt-1 flex items-center gap-1 text-[11px] font-semibold">
                  {replayed?.servingSide === 'B' ? (
                    <span className="inline-flex items-center gap-1 text-[#9DF6BF]">
                      <ShuttleIcon className="w-3 h-3" />
                      {resB.pair?.players[replayed.serverPlayerIdx]}
                    </span>
                  ) : (
                    <span className="text-[#8FA7C2]">
                      {court.screenState === 'in_progress' ? 'Đỡ giao' : resB.pair?.id ?? 'Đội B'}
                    </span>
                  )}
                </div>
              </div>
              <div className="size-[46px] rounded-[9px] bg-[#1C3B5F] flex items-center justify-center shrink-0">
                <span className="text-[22px] font-black tabular-nums text-white">
                  {String(currentSet?.b ?? 0).padStart(2, '0')}
                </span>
              </div>
            </div>
          </div>
        ) : (
          <div className="py-4 text-center text-[13px] text-[#C1D0E1] font-semibold">
            {court.name} đã hoàn thành tất cả trận đấu!
          </div>
        )}

        {/* Footer */}
        {match && (
          <div className="mt-2 pt-2.5 border-t border-[#1C3B5F] flex items-center justify-between gap-2 text-[11px] text-[#C1D0E1]">
            <span className="truncate">
              Trọng tài: <strong className="text-white">{refDisplay}</strong>
            </span>
            {rules?.bestOf === 3 && (
              <span className="shrink-0 font-bold text-[#D4AF37]">
                Set {setsWon.a}–{setsWon.b}
              </span>
            )}
          </div>
        )}
      </button>

      {/* Read-only Live Detail Modal */}
      {openModal && match && resA && resB && rules && (
        <div
          className="fixed inset-0 z-50 bg-[#0B1F3A]/70 backdrop-blur-[2px] flex items-end sm:items-center justify-center"
          onClick={() => setOpenModal(false)}
        >
          <div
            className="w-full max-w-[430px] bg-[#0B1F3A] text-white rounded-t-[20px] sm:rounded-[20px] p-4 pb-6 border border-[#1C3B5F]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2 mb-3">
              <div>
                <div className="text-[11px] font-bold tracking-[0.8px] text-[#C1D0E1] uppercase">
                  {court.name} · Lượt 0{match.round} ·{' '}
                  {formatMatchTimeRange(
                    db.tournament.startTime,
                    match.offsetStartMin,
                    match.offsetEndMin
                  )}
                </div>
                <h3 className="text-[17px] font-black mt-0.5">{match.label}</h3>
              </div>
              <button
                type="button"
                onClick={() => setOpenModal(false)}
                className="size-8 rounded-full bg-[#1C3B5F] flex items-center justify-center text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center justify-between gap-2 mb-3">
              {statusBadge()}
              <span className="text-[11px] font-semibold text-[#C1D0E1]">
                Chế độ xem trực tiếp (Read-Only)
              </span>
            </div>

            {court.screenState === 'waiting' && depInfo && !depInfo.ready && (
              <div className="mb-3 rounded-[10px] bg-[#152E4A] border border-[#354E6B] p-3 text-[12px] text-[#C1D0E1]">
                {match.id === 'm11' && depInfo.blockingMatchIds.includes('m9')
                  ? 'Sân 2 nghỉ lượt 5 — đang chờ kết quả trận Tranh 5–6 (m9) ở Sân 1.'
                  : `Đang chờ hoàn thành: ${depInfo.blockingMatchIds.map((id) => db.matches[id]?.label ?? id).join(', ')}.`}
              </div>
            )}

            {replayed && (
              <div className="mb-3 rounded-[10px] bg-[#D7F8E4] text-[#14452F] px-3 py-2 flex items-center justify-between text-[12.5px] font-extrabold">
                <span className="inline-flex items-center gap-1.5">
                  <ShuttleIcon className="w-3.5 h-3.5" />
                  Giao cầu:{' '}
                  {(replayed.servingSide === 'A' ? resA.pair : resB.pair)?.players[
                    replayed.serverPlayerIdx
                  ]}{' '}
                  · {replayed.serverBox === 'right' ? 'Ô Phải (Chẵn)' : 'Ô Trái (Lẻ)'}
                </span>
                <span className="text-[11px] bg-white/80 px-2 py-0.5 rounded">
                  Hô: {getScoreCallout(currentSet?.a ?? 0, currentSet?.b ?? 0, replayed.servingSide)}
                </span>
              </div>
            )}

            {alerts && (alerts.matchPointSide || alerts.setPointSide || alerts.isDeuce) && (
              <div className="mb-3 flex flex-wrap gap-1.5">
                {alerts.matchPointSide && (
                  <span className="px-2.5 py-1 rounded-full bg-[#D4AF37] text-[#0B1F3A] text-[11px] font-black">
                    MATCH POINT · Cặp {alerts.matchPointSide}
                  </span>
                )}
                {!alerts.matchPointSide && alerts.setPointSide && (
                  <span className="px-2.5 py-1 rounded-full bg-[#22C55E] text-[#0B1F3A] text-[11px] font-black">
                    SET POINT · Cặp {alerts.setPointSide}
                  </span>
                )}
                {alerts.isDeuce && (
                  <span className="px-2.5 py-1 rounded-full bg-[#FFEDCC] text-[#714100] text-[11px] font-black">
                    DEUCE (Tối đa {rules.cap})
                  </span>
                )}
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5">
              <div
                className={`rounded-[12px] p-3.5 bg-[#102A4C] border ${
                  replayed?.servingSide === 'A' ? 'border-[#70DB9B]' : 'border-[#354E6B]'
                }`}
              >
                <div className="text-[10.5px] font-bold text-[#9DF6BF] uppercase">
                  {resA.pair?.id ?? 'Đội A'}
                </div>
                <div className="text-[14px] font-extrabold mt-0.5 leading-snug">
                  {resA.displayName}
                </div>
                <div className="text-[44px] font-black tabular-nums text-center my-2 leading-none">
                  {String(currentSet?.a ?? 0).padStart(2, '0')}
                </div>
              </div>

              <div
                className={`rounded-[12px] p-3.5 bg-[#102A4C] border ${
                  replayed?.servingSide === 'B' ? 'border-[#70DB9B]' : 'border-[#354E6B]'
                }`}
              >
                <div className="text-[10.5px] font-bold text-[#C1D0E1] uppercase">
                  {resB.pair?.id ?? 'Đội B'}
                </div>
                <div className="text-[14px] font-extrabold mt-0.5 leading-snug">
                  {resB.displayName}
                </div>
                <div className="text-[44px] font-black tabular-nums text-center my-2 leading-none">
                  {String(currentSet?.b ?? 0).padStart(2, '0')}
                </div>
              </div>
            </div>

            {rules.bestOf === 3 && (
              <div className="mt-3 flex items-center justify-center gap-2 text-[12px]">
                {match.sets.map((s, idx) => (
                  <span
                    key={idx}
                    className={`px-2.5 py-1 rounded-[7px] font-bold tabular-nums ${
                      idx === match.currentSetIndex
                        ? 'bg-[#22C55E]/20 text-[#9DF6BF] border border-[#22C55E]/40'
                        : 'bg-[#152E4A] text-[#C1D0E1]'
                    }`}
                  >
                    Ván {idx + 1}: {s.a}–{s.b}
                  </span>
                ))}
              </div>
            )}

            <div className="mt-3 pt-3 border-t border-[#1C3B5F] flex items-center justify-between text-[12px] text-[#C1D0E1]">
              <span>
                Trọng tài: <strong className="text-white">{refDisplay}</strong>
              </span>
              <span>
                Luật: {rules.bestOf === 3 ? `BO3 chạm ${rules.target} (max ${rules.cap})` : `1 set chạm ${rules.target} (max ${rules.cap})`}
              </span>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
