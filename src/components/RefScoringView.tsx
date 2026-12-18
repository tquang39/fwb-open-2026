import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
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
import { Flip, gsap, prefersReducedMotion, useGSAP } from '../lib/motion';
import { resolveMatchRules, resolvePair } from '../lib/tournament';
import { ManualPositionModal } from './ManualPositionModal';
import { GlassSlideToConfirm } from './liquid-glass';
import { ModalSheet } from './ModalSheet';
import { PocketRulesModal } from './PocketRulesModal';
import { ServeSetupModal } from './ServeSetupModal';
import { ShuttleIcon } from './ShuttleIcon';

export const RefScoringView: React.FC<{ courtId: CourtId }> = ({ courtId }) => {
  const { db, deviceId } = useTournament();
  const [openRules, setOpenRules] = useState(false);
  const [openPosModal, setOpenPosModal] = useState(false);
  const [openNextSetServe, setOpenNextSetServe] = useState(false);
  const [confirmEnd, setConfirmEnd] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const columnsWrapRef = useRef<HTMLDivElement>(null);
  const scoreARef = useRef<HTMLDivElement>(null);
  const scoreBRef = useRef<HTMLDivElement>(null);
  const flipStateRef = useRef<Flip.FlipState | null>(null);

  const court = db.courts[courtId];
  const match = court.currentMatchId ? db.matches[court.currentMatchId] : null;
  const setIdx = match?.currentSetIndex ?? 0;
  const currentSet = match ? match.sets[setIdx] ?? match.sets[0] : { a: 0, b: 0, pointHistory: [], initialServe: null };

  const prevScoreRef = useRef({ a: currentSet.a, b: currentSet.b });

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

  // Moment 1: Crisp score pop animation on +1 / undo
  useGSAP(
    () => {
      const prev = prevScoreRef.current;
      if (!prefersReducedMotion()) {
        if (currentSet.a !== prev.a && scoreARef.current) {
          gsap.fromTo(
            scoreARef.current,
            { scale: 1.2, y: -4 },
            { scale: 1, y: 0, duration: 0.22, ease: 'power3.out', clearProps: 'transform' }
          );
        }
        if (currentSet.b !== prev.b && scoreBRef.current) {
          gsap.fromTo(
            scoreBRef.current,
            { scale: 1.2, y: -4 },
            { scale: 1, y: 0, duration: 0.22, ease: 'power3.out', clearProps: 'transform' }
          );
        }
      }
      prevScoreRef.current = { a: currentSet.a, b: currentSet.b };
    },
    { scope: containerRef, dependencies: [currentSet.a, currentSet.b] }
  );

  // Moment 2: GSAP Flip animation when swapping left/right court sides
  const flipped = match?.courtFlipped ?? false;
  useLayoutEffect(() => {
    if (!flipStateRef.current) return;
    const state = flipStateRef.current;
    flipStateRef.current = null;
    if (!prefersReducedMotion()) {
      Flip.from(state, {
        duration: 0.35,
        ease: 'power2.inOut',
        simple: true,
      });
    }
  }, [flipped]);

  if (!match) return null;

  const rules = resolveMatchRules(match, db.tournament.lateMode);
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
  const leftSide: Side = match.courtFlipped ? 'B' : 'A';
  const rightSide: Side = match.courtFlipped ? 'A' : 'B';

  const handleFlipWithAnimation = () => {
    if (columnsWrapRef.current && !prefersReducedMotion()) {
      flipStateRef.current = Flip.getState(
        columnsWrapRef.current.querySelectorAll('[data-flip-id]')
      );
    }
    void flipCourt(match.id);
  };

  const getServerLabel = () => {
    if (!replayed) return 'Chưa thiết lập giao cầu 0–0';
    const pair = replayed.servingSide === 'A' ? resA.pair : resB.pair;
    const playerName = pair?.players[replayed.serverPlayerIdx] ?? 'VĐV';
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
    const digitRef = side === 'A' ? scoreARef : scoreBRef;

    return (
      <button
        key={side}
        data-flip-id={`court-side-${side}`}
        type="button"
        disabled={Boolean(alerts.setWinner)}
        onClick={() => recordPoint(match.id, side)}
        className={`flex-1 rounded-card p-3 flex flex-col justify-between text-left transition-colors active:scale-[0.985] select-none border-2 ${
          isServing
            ? 'bg-navy-900 border-live'
            : 'bg-navy-900 border-navy-700'
        } ${alerts.setWinner ? 'opacity-85' : ''}`}
      >
        <div>
          <div className="flex items-center justify-between gap-1">
            <span
              className={`text-[11px] font-extrabold uppercase tracking-[0.4px] ${
                isServing ? 'text-live-dark-ink' : 'text-ink-on-dark'
              }`}
            >
              CẶP {side} {pair ? `· ${pair.id}` : ''}
            </span>
            {isServing && <ShuttleIcon className="w-4 h-4 text-live-dark-ink" />}
          </div>

          <div className="mt-1.5 text-[15px] font-extrabold text-white leading-snug">
            <div className="truncate">{pair?.players[0] ?? `VĐV ${side}1`}</div>
            <div className="truncate">{pair?.players[1] ?? `VĐV ${side}2`}</div>
          </div>

          {pos && pair && (
            <div className="mt-1.5 text-[11px] font-medium text-ink-on-dark flex flex-col gap-0.5">
              <span className="truncate">Phải (Chẵn): {pair.players[pos[0]]}</span>
              <span className="truncate">Trái (Lẻ): {pair.players[pos[1]]}</span>
            </div>
          )}

          {(isMatchPointForThis || isSetPointForThis) && (
            <div className="mt-2">
              <span className="inline-block px-2 py-0.5 rounded-chip bg-gold text-navy-950 text-[10.5px] font-extrabold uppercase">
                {isMatchPointForThis ? 'ĐIỂM QUYẾT ĐỊNH' : 'ĐIỂM VÁN'}
              </span>
            </div>
          )}
        </div>

        <div className="my-3 text-center">
          <div
            ref={digitRef}
            className="font-display text-[72px] font-extrabold tabular-nums leading-none text-white"
          >
            {String(scoreVal).padStart(2, '0')}
          </div>
          <div className="text-[11px] font-bold tracking-[1px] text-ink-on-dark uppercase mt-1">
            ĐIỂM
          </div>
        </div>

        <div
          className={`w-full rounded-control py-3 text-center ${
            isServing
              ? 'bg-live-mint text-live-ink'
              : 'bg-surface text-ink'
          }`}
        >
          <div className="font-display text-[32px] font-extrabold leading-none">+1</div>
          <div className="text-[11.5px] font-extrabold mt-0.5">Chạm để cộng</div>
        </div>
      </button>
    );
  };

  return (
    <div
      ref={containerRef}
      className="bg-navy-950 text-white min-h-[calc(100dvh-134px-env(safe-area-inset-bottom,0px))] flex flex-col justify-between px-4 md:px-6 py-3.5 gap-3"
    >
      {/* Header row */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11.5px] font-bold tracking-[0.6px] text-ink-on-dark uppercase">
            {court.name} · Lượt 0{match.round}
          </span>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 bg-live-dark-bg text-live-dark-ink px-2.5 py-1.5 rounded-chip text-[11px] font-extrabold">
              <span className="size-2 rounded-full bg-live animate-live-dot" />
              ĐANG THI ĐẤU
            </span>
            <button
              type="button"
              onClick={() => releaseCourt(courtId, deviceId)}
              className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-chip bg-navy-800 text-ink-on-dark text-[11.5px] font-bold hover:bg-navy-700"
            >
              <Unlock className="w-3.5 h-3.5" />
              Nhả máy
            </button>
          </div>
        </div>

        <div className="flex items-baseline justify-between gap-2">
          <h1 className="font-display text-[28px] font-extrabold leading-none">Chấm điểm</h1>
          <span className="text-[12px] font-bold text-gold">
            1 ván chạm {rules.target} (cách 2)
          </span>
        </div>

        <div className="text-[12px] text-ink-on-dark">
          Trọng tài bấm máy: <strong className="text-white">{court.activeRefName || 'Chưa chọn'}</strong>
        </div>
      </div>

      {/* Mint Serve Banner */}
      <div className="bg-live-mint text-live-ink rounded-control px-3 py-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <ShuttleIcon className="w-4 h-4 shrink-0" />
          <span className="text-[12.5px] font-extrabold truncate">{getServerLabel()}</span>
        </div>
        {replayed && (
          <button
            type="button"
            onClick={() => setOpenPosModal(true)}
            className="shrink-0 min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-chip bg-surface text-ink text-[11.5px] font-extrabold shadow-xs"
          >
            <Wrench className="w-3.5 h-3.5" />
            Sửa vị trí
          </button>
        )}
      </div>

      {/* Dynamic Alerts: Switch sides, Deuce */}
      {(alerts.shouldSwitchSides || alerts.isDeuce || alerts.isCapPoint) && (
        <div className="flex flex-col gap-2">
          {alerts.shouldSwitchSides && (
            <div className="bg-handoff-bg text-handoff-ink rounded-control px-3 py-2 flex items-center justify-between gap-2 text-[12px] font-extrabold">
              <span>{alerts.switchReason}</span>
              <button
                type="button"
                onClick={handleFlipWithAnimation}
                className="shrink-0 min-h-[38px] px-3 py-1.5 rounded-chip bg-navy-950 text-white text-[11.5px] font-extrabold"
              >
                Đổi bên ngay
              </button>
            </div>
          )}
          {(alerts.isDeuce || alerts.isCapPoint) && (
            <div className="bg-gold-chip text-gold-ink rounded-control px-3 py-2 text-[12px] font-extrabold text-center">
              {alerts.isCapPoint && rules.cap
                ? `ĐIỂM QUYẾT ĐỊNH TỐI ĐA ${rules.cap}! (Ai ghi điểm này thắng ván)`
                : `HÒA ${currentSet.a}–${currentSet.b} · Cách 2 điểm để thắng (không giới hạn điểm tối đa)`}
            </div>
          )}
        </div>
      )}

      {/* Split Left / Right Scoring Cards */}
      <div ref={columnsWrapRef} className="flex-1 flex gap-2.5 min-h-[270px]">
        {renderScoringColumn(leftSide)}
        {renderScoringColumn(rightSide)}
      </div>

      {/* Set / Match Won Banner */}
      {alerts.setWinner && (
        <div className="bg-live text-navy-950 rounded-control p-3 flex flex-col gap-2">
          <div className="text-[14px] font-extrabold text-center">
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
              className="w-full min-h-[44px] py-2.5 rounded-chip bg-navy-950 text-white text-[13.5px] font-extrabold"
            >
              Xác nhận kết thúc trận &amp; Chuyển lượt
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setOpenNextSetServe(true)}
              className="w-full min-h-[44px] py-2.5 rounded-chip bg-navy-950 text-white text-[13.5px] font-extrabold"
            >
              Sang Ván 0{setIdx + 2} (Đổi sân &amp; Chọn giao cầu)
            </button>
          )}
        </div>
      )}

      {/* Sub-footer: Set + Score callout */}
      <div className="flex items-center justify-between text-[11.5px] font-bold text-ink-on-dark px-0.5">
        <span>VÁN 0{setIdx + 1}</span>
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

      {/* Bottom 4 Action Bar */}
      <div className="grid grid-cols-4 gap-2">
        <button
          type="button"
          onClick={() => undoPoint(match.id)}
          disabled={currentSet.pointHistory.length === 0}
          className="h-[58px] rounded-control bg-navy-800 text-white flex flex-col items-center justify-center gap-1 disabled:opacity-40 active:scale-95 transition-transform"
        >
          <RotateCcw className="w-4 h-4" />
          <span className="text-[11px] font-bold">Hoàn tác</span>
        </button>

        <button
          type="button"
          onClick={handleFlipWithAnimation}
          className="h-[58px] rounded-control bg-navy-800 text-white flex flex-col items-center justify-center gap-1 active:scale-95 transition-transform"
        >
          <ArrowLeftRight className="w-4 h-4" />
          <span className="text-[11px] font-bold">Đổi bên</span>
        </button>

        <button
          type="button"
          onClick={() => setOpenRules(true)}
          className="h-[58px] rounded-control bg-navy-800 text-white flex flex-col items-center justify-center gap-1 active:scale-95 transition-transform"
        >
          <BookOpen className="w-4 h-4" />
          <span className="text-[11px] font-bold">Luật</span>
        </button>

        <button
          type="button"
          onClick={() => setConfirmEnd(true)}
          className="h-[58px] rounded-control bg-danger-bg text-danger flex flex-col items-center justify-center gap-1 active:scale-95 transition-transform"
        >
          <Square className="w-4 h-4" />
          <span className="text-[11px] font-extrabold">Kết thúc</span>
        </button>
      </div>

      {/* Accessible Confirm Manual Finish Modal */}
      <ModalSheet
        open={confirmEnd}
        onClose={() => setConfirmEnd(false)}
        title="Xác nhận kết thúc trận?"
        subtitle={`Tỉ số hiện tại: ${currentSet.a}–${currentSet.b}. Hệ thống sẽ tự chuyển sang trạng thái bàn giao trận tiếp theo.`}
      >
        <div className="flex flex-col gap-2.5 pt-1">
          <GlassSlideToConfirm
            tone="danger"
            label="Trượt để xác nhận kết thúc trận"
            confirmedLabel="Đang kết thúc trận..."
            onConfirm={async () => {
              setConfirmEnd(false);
              await finishMatch(courtId, match.id);
            }}
          />
          <button
            type="button"
            onClick={() => setConfirmEnd(false)}
            className="w-full min-h-[44px] py-2.5 rounded-control border border-border bg-white/60 text-[13px] font-bold text-ink-muted"
          >
            Chấm tiếp
          </button>
        </div>
      </ModalSheet>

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
