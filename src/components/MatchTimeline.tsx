import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { useTournament } from '../context/TournamentContext';
import { Flip, gsap, prefersReducedMotion } from '../lib/motion';
import { formatMatchTimeRange, formatOffsetTime } from '../lib/time';
import {
  computeMatchRefPlan,
  findPlayerPairIds,
  resolvePair,
} from '../lib/tournament';
import { GlassTabs, LiquidSurface } from './liquid-glass';

const ROUNDS = [
  { round: 1, offsetMin: 6 },
  { round: 2, offsetMin: 18 },
  { round: 3, offsetMin: 30 },
  { round: 4, offsetMin: 42 },
  { round: 5, offsetMin: 54 },
  { round: 6, offsetMin: 66 },
  { round: 7, offsetMin: 78 },
  { round: 8, offsetMin: 91 },
  { round: 9, offsetMin: 103 },
];

export const MatchTimeline: React.FC = () => {
  const { db, myPlayer } = useTournament();
  const [showAll, setShowAll] = useState(false);

  const activeRound = useMemo(() => {
    const c1 = db.courts['1'].currentMatchId ? db.matches[db.courts['1'].currentMatchId]?.round : null;
    const c2 = db.courts['2'].currentMatchId ? db.matches[db.courts['2'].currentMatchId]?.round : null;
    if (c1 && c2) return Math.min(c1, c2);
    return c1 ?? c2 ?? 9;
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

  const myPairIds = useMemo(
    () => new Set(myPlayer ? findPlayerPairIds(myPlayer, db.pairs) : []),
    [db.pairs, myPlayer]
  );

  const allMatches = useMemo(
    () => Object.values(db.matches).sort((a, b) => a.round - b.round || a.court - b.court),
    [db.matches]
  );

  const refPlan = useMemo(() => computeMatchRefPlan(db), [db]);

  const myRoundsSet = useMemo(() => {
    const set = new Set<number>();
    if (myPairIds.size === 0 && !myPlayer) return set;
    for (const m of allMatches) {
      const resA = resolvePair(m.pairASource, db);
      const resB = resolvePair(m.pairBSource, db);
      const assignedRef = m.actualMainRef ?? refPlan[m.id] ?? null;
      const plays =
        (resA.pair && myPairIds.has(resA.pair.id)) ||
        (resB.pair && myPairIds.has(resB.pair.id));
      const refs = Boolean(myPlayer) && assignedRef === myPlayer;
      if (plays || refs) {
        set.add(m.round);
      }
    }
    return set;
  }, [allMatches, db, myPairIds, myPlayer, refPlan]);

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
              { value: 'all', label: '9 lượt' },
            ]}
          />
          <span className="text-[11px] font-bold text-ink-muted tabular-nums">
            0{effectiveRound}/09
          </span>
        </div>
      </div>

      {/* 9-round selector strip */}
      <div
        ref={stripRef}
        className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-9 gap-1.5 mb-3 rounded-[14px] bg-navy-950/[0.05] border border-white/70 p-1.5 shadow-[inset_0_1px_2px_rgba(11,31,58,0.06)]"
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
              className={`relative min-h-[50px] rounded-[10px] py-1.5 px-1 flex flex-col items-center justify-center transition-colors duration-200 ${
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
                className={`relative z-10 mt-1.5 h-[2.5px] w-5 rounded-full transition-colors duration-200 ${
                  st === 'done'
                    ? 'bg-live'
                    : isSelected || st === 'active'
                    ? 'bg-gold'
                    : 'bg-border'
                }`}
              />
              <span className="relative z-10 mt-1 text-[10.5px] font-semibold text-ink-muted tabular-nums">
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
            (resA.pair && myPairIds.has(resA.pair.id)) ||
            (resB.pair && myPairIds.has(resB.pair.id));
          const isMyRef = Boolean(myPlayer) && assignedRef === myPlayer;
          const isMine = Boolean(isMyPlay) || isMyRef;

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
                      isLive ? 'bg-live text-navy-950' : 'bg-surface-tint text-ink'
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

        {!showAll && effectiveRound === 6 && (
          <div className="rounded-control border border-dashed border-navy-700/25 bg-white/60 p-3 text-[12px] flex flex-col justify-center gap-1">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-extrabold text-ink">
                <Sparkles className="w-3.5 h-3.5 text-gold shrink-0" />
                {db.courts['1'].name} nghỉ hồi sức (Lượt 6)
              </span>
              <span className="text-[10.5px] font-bold px-2 py-0.5 rounded-full bg-gold-chip text-gold-ink">
                Bảng A đã xong
              </span>
            </div>
            <p className="text-ink-muted leading-snug">
              Bảng A đã hoàn tất vòng bảng — các cặp Bảng A nghỉ hồi sức trước Bán kết &amp; Phân hạng ở Lượt 7.
            </p>
          </div>
        )}
      </div>
    </LiquidSurface>
  );
};
