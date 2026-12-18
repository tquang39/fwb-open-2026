import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Sparkles, Zap } from 'lucide-react';
import { useTournament } from '../context/TournamentContext';
import { promoteMatchToRound5Court2 } from '../lib/courtActions';
import { Flip, gsap, prefersReducedMotion } from '../lib/motion';
import { getPlayersFromPairs } from '../lib/seed';
import { formatMatchTimeRange, formatOffsetTime } from '../lib/time';
import {
  computeMatchRefPlan,
  computeRound5Court2Plan,
  formatPairPlayers,
  resolvePair,
} from '../lib/tournament';
import { GlassButton, GlassTabs, LiquidSurface } from './liquid-glass';

const ROUNDS = [
  { round: 1, offsetMin: 6 },
  { round: 2, offsetMin: 18 },
  { round: 3, offsetMin: 30 },
  { round: 4, offsetMin: 42 },
  { round: 5, offsetMin: 54 },
  { round: 6, offsetMin: 66 },
  { round: 7, offsetMin: 79 },
  { round: 8, offsetMin: 92 },
];

export const MatchTimeline: React.FC = () => {
  const { db, myPlayer } = useTournament();
  const [showAll, setShowAll] = useState(false);

  const activeRound = useMemo(() => {
    const c1 = db.courts['1'].currentMatchId ? db.matches[db.courts['1'].currentMatchId]?.round : null;
    const c2 = db.courts['2'].currentMatchId ? db.matches[db.courts['2'].currentMatchId]?.round : null;
    if (c1 && c2) return Math.min(c1, c2);
    return c1 ?? c2 ?? 8;
  }, [db.courts, db.matches]);

  const [selectedRound, setSelectedRound] = useState<number | null>(null);
  const effectiveRound = selectedRound ?? activeRound;
  const stripRef = useRef<HTMLDivElement>(null);
  const matchesGridRef = useRef<HTMLDivElement>(null);
  const flipStateRef = useRef<Flip.FlipState | null>(null);

  useLayoutEffect(() => {
    if (prefersReducedMotion()) {
      flipStateRef.current = null;
      return;
    }

    if (flipStateRef.current) {
      const nextPill = stripRef.current?.querySelector('[data-flip-id="round-pill"]');
      if (nextPill) {
        Flip.from(flipStateRef.current, {
          targets: nextPill,
          duration: 0.42,
          ease: 'back.out(1.25)',
          simple: true,
        });
      }
      flipStateRef.current = null;
    }

    if (matchesGridRef.current) {
      gsap.fromTo(
        matchesGridRef.current,
        { opacity: 0.45, y: 6 },
        { opacity: 1, y: 0, duration: 0.22, ease: 'power2.out', clearProps: 'transform,opacity' }
      );
    }
  }, [effectiveRound, showAll]);

  const myPairId = useMemo(
    () => getPlayersFromPairs(db.pairs).find((p) => p.name === myPlayer)?.pairId ?? null,
    [db.pairs, myPlayer]
  );

  const allMatches = useMemo(
    () => Object.values(db.matches).sort((a, b) => a.round - b.round || a.court - b.court),
    [db.matches]
  );

  const refPlan = useMemo(() => computeMatchRefPlan(db), [db]);
  const round5Plan = useMemo(() => computeRound5Court2Plan(db), [db]);
  const [promoting, setPromoting] = useState(false);

  const myRoundsSet = useMemo(() => {
    const set = new Set<number>();
    if (!myPairId && !myPlayer) return set;
    for (const m of allMatches) {
      const resA = resolvePair(m.pairASource, db);
      const resB = resolvePair(m.pairBSource, db);
      const assignedRef = m.actualMainRef ?? refPlan[m.id] ?? null;
      const plays = Boolean(myPairId) && (resA.pair?.id === myPairId || resB.pair?.id === myPairId);
      const refs = Boolean(myPlayer) && assignedRef === myPlayer;
      if (plays || refs) {
        set.add(m.round);
      }
    }
    return set;
  }, [allMatches, db, myPairId, myPlayer, refPlan]);

  const visibleMatches = useMemo(() => {
    if (showAll) return allMatches;
    return allMatches.filter((m) => m.round === effectiveRound);
  }, [allMatches, effectiveRound, showAll]);

  const getRoundStatus = (roundNum: number): 'done' | 'active' | 'upcoming' => {
    const ms = allMatches.filter((m) => m.round === roundNum);
    if (ms.length > 0 && ms.every((m) => m.status === 'finished')) return 'done';
    if (roundNum === activeRound) return 'active';
    return 'upcoming';
  };

  return (
    <LiquidSurface as="section" variant="light" interactive className="rounded-card p-3.5 overflow-hidden">
      <div className="flex items-center justify-between gap-2 mb-3">
        <h2 className="font-display text-[22px] font-extrabold text-ink leading-none">
          Lịch thi đấu
        </h2>
        <div className="flex items-center gap-2 shrink-0">
          <GlassTabs
            aria-label="Chế độ xem lịch thi đấu"
            size="sm"
            tone="light"
            value={showAll ? 'all' : 'round'}
            onValueChange={(v) => setShowAll(v === 'all')}
            highlightClassName="liquid-glass-pill-white"
            options={[
              { value: 'round', label: 'Theo lượt' },
              { value: 'all', label: '8 lượt' },
            ]}
          />
          <span className="text-[11px] font-bold text-ink-muted tabular-nums">
            0{effectiveRound}/08
          </span>
        </div>
      </div>

      {/* 8-round selector strip (2 rows x 4 on mobile, 1 row x 8 on desktop) */}
      <div
        ref={stripRef}
        className="grid grid-cols-4 md:grid-cols-8 gap-1.5 mb-3 rounded-[14px] bg-navy-950/[0.05] border border-white/70 p-1.5 shadow-[inset_0_1px_2px_rgba(11,31,58,0.06)]"
      >
        {ROUNDS.map(({ round, offsetMin }) => {
          const st = getRoundStatus(round);
          const isSelected = !showAll && effectiveRound === round;
          const timeStr = formatOffsetTime(db.tournament.startTime, offsetMin);
          const hasMine = myRoundsSet.has(round);

          return (
            <button
              key={round}
              type="button"
              onClick={() => {
                const activePill = stripRef.current?.querySelector('[data-flip-id="round-pill"]');
                if (activePill && !prefersReducedMotion()) {
                  flipStateRef.current = Flip.getState(activePill);
                }
                setShowAll(false);
                setSelectedRound(round);
              }}
              className={`relative min-h-[52px] rounded-[10px] py-2 px-1 flex flex-col items-center justify-center transition-colors duration-200 ${
                isSelected
                  ? 'text-navy-950'
                  : 'bg-transparent text-ink/75 hover:bg-white/45 hover:text-ink'
              }`}
            >
              {isSelected && (
                <span
                  data-flip-id="round-pill"
                  aria-hidden="true"
                  className="absolute inset-0 rounded-[10px] liquid-glass-pill-white ring-1 ring-gold/45 pointer-events-none"
                />
              )}
              {hasMine && (
                <span
                  aria-label="Có trận hoặc lượt trọng tài của bạn"
                  className="z-10 absolute top-1.5 right-1.5 size-1.5 rounded-full bg-gold"
                />
              )}
              <span className="relative z-10 font-display text-[17px] font-extrabold tabular-nums leading-none">
                0{round}
              </span>
              <span
                className={`relative z-10 mt-1.5 h-[2.5px] w-6 rounded-full transition-colors duration-200 ${
                  st === 'done'
                    ? 'bg-live'
                    : isSelected || st === 'active'
                    ? 'bg-gold'
                    : 'bg-border'
                }`}
              />
              <span
                className={`relative z-10 mt-1 text-[11px] tabular-nums transition-colors duration-200 ${
                  isSelected ? 'font-bold text-ink-muted' : 'font-semibold text-ink-muted'
                }`}
              >
                {timeStr}
              </span>
            </button>
          );
        })}
      </div>

      {/* Matches List */}
      <div ref={matchesGridRef} className="grid grid-cols-1 md:grid-cols-2 gap-2">
        {visibleMatches.map((m) => {
          const resA = resolvePair(m.pairASource, db);
          const resB = resolvePair(m.pairBSource, db);
          const assignedRef = m.actualMainRef ?? refPlan[m.id] ?? null;
          const isFinished = m.status === 'finished';
          const isLive = m.status === 'in_progress';
          const isMyPlay =
            Boolean(myPairId) &&
            (resA.pair?.id === myPairId || resB.pair?.id === myPairId);
          const isMyRef = Boolean(myPlayer) && assignedRef === myPlayer;
          const isMine = isMyPlay || isMyRef;

          const scoreSummary = m.sets.map((s) => `${s.a}–${s.b}`).join(', ');
          const refLabel = assignedRef ?? 'Tổ trọng tài (chờ chốt cặp)';

          return (
            <div
              key={m.id}
              className={`rounded-control border p-3 transition-opacity ${
                isFinished
                  ? 'bg-surface-subtle border-border opacity-75'
                  : isLive
                  ? 'bg-live-mint/40 border-live/50'
                  : isMine
                  ? 'bg-gold-bg border-gold-border'
                  : 'bg-surface border-border'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-ink-muted">
                <span>
                  {db.courts[String(m.court) as '1' | '2'].name} · {m.label}
                </span>
                <span className="tabular-nums">
                  {formatMatchTimeRange(db.tournament.startTime, m.offsetStartMin, m.offsetEndMin)}
                </span>
              </div>

              <div className="mt-1 flex items-center justify-between gap-2">
                <div className="text-[13px] font-extrabold text-ink leading-snug min-w-0">
                  <span className={m.winnerSide === 'A' ? 'text-live-ink' : ''}>
                    {resA.displayName}
                  </span>
                  <span className="text-ink-muted font-semibold mx-1.5">gặp</span>
                  <span className={m.winnerSide === 'B' ? 'text-live-ink' : ''}>
                    {resB.displayName}
                  </span>
                </div>

                {(isFinished || isLive) && (
                  <span
                    className={`shrink-0 px-2 py-0.5 rounded-chip text-[11.5px] font-extrabold tabular-nums ${
                      isLive
                        ? 'bg-live text-navy-950'
                        : 'bg-surface-tint text-ink'
                    }`}
                  >
                    {scoreSummary}
                  </span>
                )}
              </div>

              <div className="mt-1 flex items-center justify-between gap-2 text-[11.5px] text-ink-muted">
                <span className="truncate">Trọng tài: {refLabel}</span>
                <div className="flex items-center gap-1 shrink-0">
                  {isMyPlay && (
                    <span className="px-2 py-0.5 rounded-full bg-gold-chip text-gold-ink text-[10.5px] font-extrabold">
                      ★ Trận của bạn
                    </span>
                  )}
                  {isMyRef && (
                    <span className="px-2 py-0.5 rounded-full bg-handoff-bg text-handoff-ink text-[10.5px] font-extrabold">
                      Bạn cầm máy
                    </span>
                  )}
                </div>
              </div>
            </div>
          );
        })}

        {!showAll && effectiveRound === 5 && (
          <>
            {(round5Plan.mode === 'promoted_m12' || round5Plan.mode === 'promoted_m10') && (
              <div className="md:col-span-2 rounded-control border border-live/35 bg-live-mint/75 px-3 py-2.5 flex items-center gap-2 text-[12px] font-bold text-live-ink">
                <Zap className="w-4 h-4 shrink-0" />
                <span>{round5Plan.reason}</span>
              </div>
            )}

            {(round5Plan.mode === 'ready_promote_m12' || round5Plan.mode === 'ready_promote_m10') &&
              round5Plan.candidateMatchId && (
                <div className="md:col-span-2 rounded-control border border-live/45 bg-live-mint/85 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div className="min-w-0">
                    <div className="inline-flex items-center gap-1.5 text-[11.5px] font-extrabold text-live-ink uppercase">
                      <Zap className="w-3.5 h-3.5 shrink-0" />
                      <span>{round5Plan.headline}</span>
                    </div>
                    <p className="text-[12px] text-live-ink/90 mt-0.5 leading-snug">
                      {round5Plan.reason}
                    </p>
                  </div>
                  <GlassButton
                    size="sm"
                    material="tinted"
                    disabled={promoting}
                    onClick={async () => {
                      if (!round5Plan.candidateMatchId) return;
                      setPromoting(true);
                      try {
                        await promoteMatchToRound5Court2(round5Plan.candidateMatchId);
                      } finally {
                        setPromoting(false);
                      }
                    }}
                    className="shrink-0 rounded-chip bg-navy-950 text-white font-extrabold"
                  >
                    Đẩy lên {db.courts['2'].name} Lượt 5 ngay
                  </GlassButton>
                </div>
              )}

            {(round5Plan.mode === 'open_play_locked' || round5Plan.mode === 'pending_preview') && (
              <div className="md:col-span-2 rounded-control border border-dashed border-navy-700/25 bg-white/60 p-3 text-[12px] space-y-1.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="inline-flex items-center gap-1.5 font-extrabold text-ink">
                    <Sparkles className="w-3.5 h-3.5 text-gold shrink-0" />
                    {round5Plan.headline}
                  </span>
                  <span className="text-[10.5px] font-bold px-2 py-0.5 rounded-full bg-gold-chip text-gold-ink">
                    Không tính điểm
                  </span>
                </div>
                <p className="text-ink-muted leading-snug">{round5Plan.reason}</p>
                {round5Plan.suggestedOpenPlayPairs.length >= 2 && (
                  <div className="pt-1 flex flex-wrap items-center gap-1.5 text-[11.5px]">
                    <span className="font-bold text-ink">Gợi ý cặp giao lưu rảnh Lượt 5:</span>
                    <span className="px-2 py-0.5 rounded-chip bg-surface-tint font-bold text-ink">
                      {formatPairPlayers(round5Plan.suggestedOpenPlayPairs[0])}
                    </span>
                    <span className="text-ink-muted font-semibold">gặp</span>
                    <span className="px-2 py-0.5 rounded-chip bg-surface-tint font-bold text-ink">
                      {formatPairPlayers(round5Plan.suggestedOpenPlayPairs[1])}
                    </span>
                  </div>
                )}
              </div>
            )}
          </>
        )}

        {!showAll && effectiveRound === 7 && visibleMatches.length === 1 && (() => {
          const remainingMatch = visibleMatches[0];
          const busyCourtId = String(remainingMatch.court) as '1' | '2';
          const freeCourtId: '1' | '2' = busyCourtId === '1' ? '2' : '1';
          const promotedLabel =
            round5Plan.mode === 'promoted_m10' ? 'Bán kết 1' : 'Trận Phân Hạng';
          return (
            <div className="md:col-span-2 rounded-control border border-dashed border-border bg-white/50 p-3 text-[12px] text-ink-muted">
              {promotedLabel} đã đẩy sớm lên Lượt 5 nên lượt này chỉ còn {remainingMatch.label} —{' '}
              {db.courts[freeCourtId].name} mở khởi động nhẹ trước khi Chung kết &amp; Tranh Hạng 3 đánh đồng thời ở Lượt 8.
            </div>
          );
        })()}
      </div>
    </LiquidSurface>
  );
};
