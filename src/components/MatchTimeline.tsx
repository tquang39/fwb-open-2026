import React, { useMemo, useState } from 'react';
import { useTournament } from '../context/TournamentContext';
import { getPlayersFromPairs } from '../lib/seed';
import { formatMatchTimeRange, formatOffsetTime } from '../lib/time';
import { computeMatchRefPlan, resolvePair } from '../lib/tournament';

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

  const myPairId = useMemo(
    () => getPlayersFromPairs(db.pairs).find((p) => p.name === myPlayer)?.pairId ?? null,
    [db.pairs, myPlayer]
  );

  const allMatches = useMemo(
    () => Object.values(db.matches).sort((a, b) => a.round - b.round || a.court - b.court),
    [db.matches]
  );

  const refPlan = useMemo(() => computeMatchRefPlan(db), [db]);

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
    <section className="glass-surface rounded-card p-3.5">
      <div className="flex items-center justify-between gap-2 mb-3">
        <h2 className="font-display text-[22px] font-extrabold text-ink leading-none">
          Lịch thi đấu
        </h2>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowAll((prev) => !prev)}
            className={`min-h-[38px] px-3 py-1 rounded-full text-[11.5px] font-extrabold transition-colors ${
              showAll
                ? 'bg-navy-950 text-white shadow-sm'
                : 'glass-surface-subtle text-ink hover:bg-white/80'
            }`}
          >
            {showAll ? 'Theo lượt' : 'Xem 8 lượt'}
          </button>
          <span className="text-[11px] font-bold text-ink-muted tabular-nums">
            Lượt 0{effectiveRound}/08
          </span>
        </div>
      </div>

      {/* 8-round selector strip (2 rows x 4 on mobile, 1 row x 8 on desktop) */}
      <div className="grid grid-cols-4 md:grid-cols-8 gap-2 mb-3">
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
                setShowAll(false);
                setSelectedRound(round);
              }}
              className={`relative min-h-[52px] rounded-chip py-2 px-1 flex flex-col items-center justify-center transition-colors ${
                isSelected
                  ? 'bg-navy-950/92 text-white shadow-[0_6px_14px_rgba(11,31,58,0.22),inset_0_1px_0_rgba(255,255,255,0.2)]'
                  : 'glass-surface-subtle text-ink hover:bg-white/80'
              }`}
            >
              {hasMine && (
                <span
                  aria-label="Có trận hoặc lượt trọng tài của bạn"
                  className="absolute top-1.5 right-1.5 size-1.5 rounded-full bg-gold"
                />
              )}
              <span className="font-display text-[17px] font-extrabold tabular-nums leading-none">
                0{round}
              </span>
              <span
                className={`mt-1.5 h-[2.5px] w-6 rounded-full ${
                  st === 'done'
                    ? 'bg-live'
                    : isSelected || st === 'active'
                    ? 'bg-gold'
                    : 'bg-border'
                }`}
              />
              <span
                className={`mt-1 text-[11px] font-semibold tabular-nums ${
                  isSelected ? 'text-ink-on-dark' : 'text-ink-muted'
                }`}
              >
                {timeStr}
              </span>
            </button>
          );
        })}
      </div>

      {/* Matches List */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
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
              className={`rounded-control p-3 transition-opacity ${
                isFinished
                  ? 'glass-surface-subtle opacity-75'
                  : isLive
                  ? 'bg-live-mint/70 backdrop-blur-md border border-live/55 shadow-xs'
                  : isMine
                  ? 'glass-gold'
                  : 'glass-surface-subtle'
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
          <div className="md:col-span-2 rounded-control border border-dashed border-border bg-surface-subtle p-3 text-[12px] text-ink-muted italic">
            {db.courts['2'].name} nghỉ lượt 5 — Chờ trận cuối Bảng A hoàn thành để chốt 2 bảng vào Bán kết &amp; Phân hạng.
          </div>
        )}
      </div>
    </section>
  );
};
