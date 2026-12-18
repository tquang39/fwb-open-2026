import React, { useEffect, useState } from 'react';
import {
  ArrowLeftRight,
  BookOpen,
  RotateCcw,
  Square,
  Unlock,
  Wrench,
} from 'lucide-react';
import type { CourtId, InitialServe, Side } from '../types/tournament';
import { useTournament } from '../context/TournamentContext';
import {
  checkAlerts,
  countSetsWon,
  getScoreCallout,
  replaySetState,
} from '../lib/badminton';
import {
  finishMatch,
  flipCourt,
  recordPoint,
  releaseCourt,
  setPositionOverride,
  startNextSet,
  undoPoint,
} from '../lib/courtActions';
import { resolveMatchRules, resolvePair } from '../lib/tournament';
import { ManualPositionModal } from './ManualPositionModal';
import { PocketRulesModal } from './PocketRulesModal';
import { ServeSetupModal } from './ServeSetupModal';
import { ShuttleIcon } from './ShuttleIcon';

export const RefScoringView: React.FC<{ courtId: CourtId }> = ({ courtId }) => {
  const { db, deviceId } = useTournament();
  const [openRules, setOpenRules] = useState(false);
  const [openPosModal, setOpenPosModal] = useState(false);
  const [openNextSetServe, setOpenNextSetServe] = useState(false);
  const [confirmEnd, setConfirmEnd] = useState(false);

  const court = db.courts[courtId];
  const match = court.currentMatchId ? db.matches[court.currentMatchId] : null;

  // Screen Wake Lock API while scoring
  useEffect(() => {
    let sentinel: WakeLockSentinel | null = null;
    let active = true;

    const requestLock = async () => {
      if (!active || !('wakeLock' in navigator)) return;
      try {
        sentinel = await navigator.wakeLock.request('screen');
      } catch {
        // Silently ignore if browser denies wake lock
      }
    };

    requestLock();
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        requestLock();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      active = false;
      document.removeEventListener('visibilitychange', onVisibility);
      sentinel?.release().catch(() => {});
    };
  }, [courtId]);

  if (!match) return null;

  const rules = resolveMatchRules(match, db.tournament.lateMode);
  const setIdx = match.currentSetIndex ?? 0;
  const currentSet = match.sets[setIdx] ?? match.sets[0];
  const resA = resolvePair(match.pairASource, db);
  const resB = resolvePair(match.pairBSource, db);

  const replayed = currentSet.initialServe
    ? replaySetState(
        currentSet.initialServe,
        currentSet.pointHistory,
        currentSet.positionOverrides
      )
    : null;

  const alerts = checkAlerts(match, rules);
  const setsWon = countSetsWon(match.sets, rules.target, rules.cap);

  const leftSide: Side = match.courtFlipped ? 'B' : 'A';
  const rightSide: Side = match.courtFlipped ? 'A' : 'B';

  const getServerLabel = () => {
    if (!replayed) return 'Chưa thiết lập giao cầu 0–0';
    const pair = replayed.servingSide === 'A' ? resA.pair : resB.pair;
    const playerName = pair?.players[replayed.serverPlayerIdx] ?? `VĐV`;
    const boxText = replayed.serverBox === 'right' ? 'Ô Phải (Chẵn)' : 'Ô Trái (Lẻ)';
    return `Giao cầu: ${playerName} · ${boxText}`;
  };

  const handleConfirmNextSet = async (initialServe: InitialServe) => {
    setOpenNextSetServe(false);
    await startNextSet(match.id, initialServe);
  };

  const renderScoringColumn = (side: Side) => {
    const pair = side === 'A' ? resA.pair : resB.pair;
    const scoreVal = side === 'A' ? currentSet.a : currentSet.b;
    const isServing = replayed?.servingSide === side;
    const pos = replayed?.positions[side];
    const isSetPointForThis = alerts.setPointSide === side;
    const isMatchPointForThis = alerts.matchPointSide === side;

    return (
      <button
        type="button"
        disabled={Boolean(alerts.setWinner)}
        onClick={() => recordPoint(match.id, side)}
        className={`flex-1 rounded-[16px] p-3 flex flex-col justify-between text-left transition-transform active:scale-[0.985] select-none border-2 ${
          isServing
            ? 'bg-[#102A4C] border-[#70DB9B]'
            : 'bg-[#102A4C] border-[#203E5D]'
        } ${alerts.setWinner ? 'opacity-80' : ''}`}
      >
        <div>
          <div className="flex items-center justify-between gap-1">
            <span
              className={`text-[10.5px] font-black uppercase tracking-[0.5px] ${
                isServing ? 'text-[#9DF6BF]' : 'text-[#C1D0E1]'
              }`}
            >
              CẶP {side} {pair ? `· ${pair.id}` : ''}
            </span>
            {isServing && <ShuttleIcon className="w-4 h-4 text-[#9DF6BF]" />}
          </div>

          <div className="mt-1.5 text-[14.5px] font-black text-white leading-snug">
            <div className="truncate">{pair?.players[0] ?? `VĐV ${side}1`}</div>
            <div className="truncate">{pair?.players[1] ?? `VĐV ${side}2`}</div>
          </div>

          {pos && pair && (
            <div className="mt-1.5 text-[10px] font-semibold text-[#B9CBE1] flex flex-col gap-0.5">
              <span className="truncate">Phải (Chẵn): {pair.players[pos[0]]}</span>
              <span className="truncate">Trái (Lẻ): {pair.players[pos[1]]}</span>
            </div>
          )}

          {(isMatchPointForThis || isSetPointForThis) && (
            <div className="mt-2">
              <span className="inline-block px-2 py-0.5 rounded bg-[#D4AF37] text-[#0B1F3A] text-[10px] font-black uppercase">
                {isMatchPointForThis ? 'MATCH POINT' : 'SET POINT'}
              </span>
            </div>
          )}
        </div>

        <div className="my-3 text-center">
          <div className="text-[64px] font-black tabular-nums leading-none text-white">
            {String(scoreVal).padStart(2, '0')}
          </div>
          <div className="text-[10px] font-bold tracking-[1.2px] text-[#B9CBE1] uppercase mt-1">
            ĐIỂM
          </div>
        </div>

        <div
          className={`w-full rounded-[12px] py-3 text-center ${
            isServing
              ? 'bg-[#D7F8E4] text-[#14452F]'
              : 'bg-white text-[#0B1F3A]'
          }`}
        >
          <div className="text-[28px] font-black leading-none">+1</div>
          <div className="text-[11px] font-extrabold mt-0.5">Chạm để cộng</div>
        </div>
      </button>
    );
  };

  return (
    <div className="bg-[#0B1F3A] text-white min-h-[calc(100dvh-134px)] flex flex-col justify-between px-4 py-3.5 gap-3">
      {/* Header row */}
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-bold tracking-[0.9px] text-[#B9CBE1] uppercase">
            {court.name.toUpperCase()} / LƯỢT 0{match.round}
          </span>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 bg-[#183B39] text-[#9DF6BF] px-2.5 py-1 rounded-[6px] text-[10px] font-black tracking-[0.5px]">
              <span className="size-[7px] rounded-full bg-[#22C55E] animate-live-dot" />
              ĐANG THI ĐẤU
            </span>
            <button
              type="button"
              onClick={() => releaseCourt(courtId, deviceId)}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-[6px] bg-[#152E4A] text-[#C1D0E1] text-[10.5px] font-bold"
            >
              <Unlock className="w-3 h-3" />
              Nhả máy
            </button>
          </div>
        </div>

        <div className="flex items-baseline justify-between gap-2">
          <h1 className="text-[22px] font-black leading-tight">Chấm điểm</h1>
          <span className="text-[11px] font-bold text-[#D4AF37]">
            {rules.bestOf === 3
              ? `BO3 chạm ${rules.target} (max ${rules.cap}) · Set ${setsWon.a}–${setsWon.b}`
              : `Chạm ${rules.target} (max ${rules.cap})`}
            {rules.isLateModeApplied ? ' · CHỮA CHÁY' : ''}
          </span>
        </div>

        <div className="text-[12px] text-[#C1D0E1]">
          Trọng tài: <strong className="text-white">{court.activeRefName}</strong> ·{' '}
          {court.assistantRefName}
        </div>
      </div>

      {/* Mint Serve Banner */}
      <div className="bg-[#D7F8E4] text-[#14452F] rounded-[11px] px-3 py-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <ShuttleIcon className="w-4 h-4 shrink-0" />
          <span className="text-[12.5px] font-black truncate">{getServerLabel()}</span>
        </div>
        {replayed && (
          <button
            type="button"
            onClick={() => setOpenPosModal(true)}
            className="shrink-0 inline-flex items-center gap-1 px-2 py-1 rounded-[7px] bg-white/85 text-[#0B1F3A] text-[10.5px] font-extrabold"
          >
            <Wrench className="w-3 h-3" />
            Sửa vị trí
          </button>
        )}
      </div>

      {/* Dynamic Alerts: Switch sides, Deuce/Cap, Callout */}
      {(alerts.shouldSwitchSides || alerts.isDeuce || alerts.isCapPoint) && (
        <div className="flex flex-col gap-1.5">
          {alerts.shouldSwitchSides && (
            <div className="bg-[#FFEDCC] text-[#714100] rounded-[10px] px-3 py-2 flex items-center justify-between gap-2 text-[12px] font-black">
              <span>{alerts.switchReason}</span>
              <button
                type="button"
                onClick={() => flipCourt(match.id)}
                className="shrink-0 px-2.5 py-1 rounded-[7px] bg-[#0B1F3A] text-white text-[11px] font-extrabold"
              >
                Đổi bên ngay
              </button>
            </div>
          )}
          {(alerts.isDeuce || alerts.isCapPoint) && (
            <div className="bg-[#FFF0C5] text-[#493500] rounded-[10px] px-3 py-1.5 text-[11.5px] font-black text-center">
              {alerts.isCapPoint
                ? `ĐIỂM QUYẾT ĐỊNH TỐI ĐA ${rules.cap}! (Ai ghi điểm này thắng ván)`
                : `DEUCE ${currentSet.a}–${currentSet.b} · Cách 2 hoặc chạm tối đa ${rules.cap}`}
            </div>
          )}
        </div>
      )}

      {/* Split Left / Right Scoring Cards */}
      <div className="flex-1 flex gap-2.5 min-h-[270px]">
        {renderScoringColumn(leftSide)}
        {renderScoringColumn(rightSide)}
      </div>

      {/* Set / Match Won Banner */}
      {alerts.setWinner && (
        <div className="bg-[#22C55E] text-[#0B1F3A] rounded-[12px] p-3 flex flex-col gap-2">
          <div className="text-[13.5px] font-black text-center">
            {alerts.matchWinner
              ? `Cặp ${alerts.matchWinner} đã thắng trận! (${
                  alerts.matchWinner === 'A' ? resA.displayName : resB.displayName
                })`
              : `Cặp ${alerts.setWinner} thắng Ván 0${setIdx + 1} (${currentSet.a}–${currentSet.b})`}
          </div>
          {alerts.matchWinner ? (
            <button
              type="button"
              onClick={() => finishMatch(courtId, match.id, alerts.matchWinner!)}
              className="w-full py-2.5 rounded-[9px] bg-[#0B1F3A] text-white text-[13.5px] font-black"
            >
              Xác nhận kết thúc trận &amp; Chuyển lượt
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setOpenNextSetServe(true)}
              className="w-full py-2.5 rounded-[9px] bg-[#0B1F3A] text-white text-[13.5px] font-black"
            >
              Sang Ván 0{setIdx + 2} (Đổi sân &amp; Chọn giao cầu)
            </button>
          )}
        </div>
      )}

      {/* Sub-footer: Set + Score callout */}
      <div className="flex items-center justify-between text-[11px] font-bold text-[#C1D0E1] px-0.5">
        <span>
          VÁN 0{setIdx + 1}
          {rules.bestOf === 3 ? ` / 3` : ''}
        </span>
        <span>
          Hô điểm:{' '}
          <strong className="text-white">
            {getScoreCallout(
              currentSet.a,
              currentSet.b,
              replayed?.servingSide ?? null
            )}
          </strong>
        </span>
      </div>

      {/* Bottom 4 Action Bar (matching Figma 04) */}
      <div className="grid grid-cols-4 gap-2">
        <button
          type="button"
          onClick={() => undoPoint(match.id)}
          disabled={currentSet.pointHistory.length === 0}
          className="h-[58px] rounded-[11px] bg-[#152E4A] text-white flex flex-col items-center justify-center gap-1 disabled:opacity-40 active:scale-95 transition-transform"
        >
          <RotateCcw className="w-4 h-4" />
          <span className="text-[11px] font-bold">Hoàn tác</span>
        </button>

        <button
          type="button"
          onClick={() => flipCourt(match.id)}
          className="h-[58px] rounded-[11px] bg-[#152E4A] text-white flex flex-col items-center justify-center gap-1 active:scale-95 transition-transform"
        >
          <ArrowLeftRight className="w-4 h-4" />
          <span className="text-[11px] font-bold">Đổi bên</span>
        </button>

        <button
          type="button"
          onClick={() => setOpenRules(true)}
          className="h-[58px] rounded-[11px] bg-[#152E4A] text-white flex flex-col items-center justify-center gap-1 active:scale-95 transition-transform"
        >
          <BookOpen className="w-4 h-4" />
          <span className="text-[11px] font-bold">Luật</span>
        </button>

        <button
          type="button"
          onClick={() => setConfirmEnd(true)}
          className="h-[58px] rounded-[11px] bg-[#FBE9E8] text-[#8F2826] flex flex-col items-center justify-center gap-1 active:scale-95 transition-transform"
        >
          <Square className="w-4 h-4" />
          <span className="text-[11px] font-extrabold">Kết thúc</span>
        </button>
      </div>

      {/* Confirm Manual Finish Modal */}
      {confirmEnd && (
        <div
          className="fixed inset-0 z-50 bg-[#0B1F3A]/75 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setConfirmEnd(false)}
        >
          <div
            className="w-full max-w-[360px] bg-white text-[#0B1F3A] rounded-[16px] p-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-[16px] font-black">Xác nhận kết thúc trận?</h3>
            <p className="text-[12.5px] text-[#50647B] mt-1">
              Tỉ số hiện tại: {currentSet.a}–{currentSet.b}. Hệ thống sẽ tự chuyển sang trạng thái bàn giao trận tiếp theo.
            </p>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setConfirmEnd(false)}
                className="py-2.5 rounded-[10px] border border-[#DCE5EF] text-[13px] font-bold text-[#50647B]"
              >
                Chấm tiếp
              </button>
              <button
                type="button"
                onClick={async () => {
                  setConfirmEnd(false);
                  await finishMatch(courtId, match.id);
                }}
                className="py-2.5 rounded-[10px] bg-[#8F2826] text-white text-[13px] font-extrabold"
              >
                Kết thúc trận
              </button>
            </div>
          </div>
        </div>
      )}

      <PocketRulesModal open={openRules} onClose={() => setOpenRules(false)} />

      <ManualPositionModal
        open={openPosModal}
        pairA={resA.pair}
        pairB={resB.pair}
        replayed={replayed}
        onClose={() => setOpenPosModal(false)}
        onSave={(ov) => setPositionOverride(match.id, ov)}
      />

      <ServeSetupModal
        open={openNextSetServe}
        setNumber={setIdx + 2}
        pairA={resA.pair}
        pairB={resB.pair}
        defaultServerTeam={alerts.setWinner ?? 'A'}
        onClose={() => setOpenNextSetServe(false)}
        onConfirm={handleConfirmNextSet}
      />
    </div>
  );
};
