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
    <section className="bg-white border border-[#DCE5EF] rounded-[13px] p-3.5">
      <div className="flex items-center justify-between gap-2 mb-3">
        <h2 className="text-[16px] font-black text-[#0B1F3A]">Lịch thi đấu</h2>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowAll((prev) => !prev)}
            className={`px-2.5 py-1 rounded-full text-[10.5px] font-extrabold transition-colors ${
              showAll
                ? 'bg-[#0B1F3A] text-white'
                : 'bg-[#E9F0F8] text-[#0B1F3A]'
            }`}
          >
            {showAll ? 'Theo lượt' : 'Xem 8 lượt'}
          </button>
          <span className="text-[10.5px] font-bold tracking-[0.5px] text-[#50647B] uppercase tabular-nums">
            LƯỢT 0{effectiveRound} / 08
          </span>
        </div>
      </div>

      {/* 8-round selector strip (2 rows x 4) */}
      <div className="grid grid-cols-4 gap-1.5 mb-3">
        {ROUNDS.map(({ round, offsetMin }) => {
          const st = getRoundStatus(round);
          const isSelected = !showAll && effectiveRound === round;
          const timeStr = formatOffsetTime(db.tournament.startTime, offsetMin);

          return (
            <button
              key={round}
              type="button"
              onClick={() => {
                setShowAll(false);
                setSelectedRound(round);
              }}
              className={`rounded-[9px] py-2 px-1 flex flex-col items-center justify-center transition-colors ${
                isSelected
                  ? 'bg-[#0B1F3A] text-white'
                  : 'bg-[#F8FAFC] text-[#0B1F3A] hover:bg-[#E9F0F8]'
              }`}
            >
              <span className="text-[13px] font-black tabular-nums leading-none">
                0{round}
              </span>
              <span
                className={`mt-1.5 h-[2.5px] w-6 rounded-full ${
                  st === 'done'
                    ? 'bg-[#22C55E]'
                    : isSelected || st === 'active'
                    ? 'bg-[#D4AF37]'
                    : 'bg-[#DCE5EF]'
                }`}
              />
              <span
                className={`mt-1 text-[10px] font-semibold tabular-nums ${
                  isSelected ? 'text-[#C1D0E1]' : 'text-[#50647B]'
                }`}
              >
                {timeStr}
              </span>
            </button>
          );
        })}
      </div>

      {/* Matches List */}
      <div className="flex flex-col gap-2">
        {visibleMatches.map((m) => {
          const resA = resolvePair(m.pairASource, db);
          const resB = resolvePair(m.pairBSource, db);
          const assignedRef = m.actualMainRef ?? refPlan[m.id] ?? null;
          const isFinished = m.status === 'finished';
          const isLive = m.status === 'in_progress';
          const isMine =
            (Boolean(myPairId) &&
              (resA.pair?.id === myPairId || resB.pair?.id === myPairId)) ||
            (Boolean(myPlayer) && assignedRef === myPlayer);

          const scoreSummary = m.sets.map((s) => `${s.a}–${s.b}`).join(', ');
          const refLabel = assignedRef ?? 'Tổ trọng tài (chờ chốt cặp)';

          return (
            <div
              key={m.id}
              className={`rounded-[10px] border p-2.5 transition-opacity ${
                isFinished
                  ? 'bg-[#F8FAFC] border-[#DCE5EF] opacity-75'
                  : isLive
                  ? 'bg-[#F0FDF4] border-[#22C55E]/50'
                  : isMine
                  ? 'bg-[#FFFAE9] border-[#F6DF8D]'
                  : 'bg-white border-[#DCE5EF]'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-[10.5px] font-bold text-[#50647B]">
                <span>
                  {db.courts[String(m.court) as '1' | '2'].name} · {m.label}
                </span>
                <span className="tabular-nums">
                  {formatMatchTimeRange(db.tournament.startTime, m.offsetStartMin, m.offsetEndMin)}
                </span>
              </div>

              <div className="mt-1 flex items-center justify-between gap-2">
                <div className="text-[12.5px] font-extrabold text-[#0B1F3A] leading-snug min-w-0">
                  <span className={m.winnerSide === 'A' ? 'text-[#216646]' : ''}>
                    {resA.displayName}
                  </span>
                  <span className="text-[#50647B] font-semibold mx-1.5">vs</span>
                  <span className={m.winnerSide === 'B' ? 'text-[#216646]' : ''}>
                    {resB.displayName}
                  </span>
                </div>

                {(isFinished || isLive) && (
                  <span
                    className={`shrink-0 px-2 py-0.5 rounded-[6px] text-[11px] font-black tabular-nums ${
                      isLive
                        ? 'bg-[#22C55E] text-[#0B1F3A]'
                        : 'bg-[#E9F0F8] text-[#0B1F3A]'
                    }`}
                  >
                    {scoreSummary}
                  </span>
                )}
              </div>

              <div className="mt-1 flex items-center justify-between text-[11px] text-[#50647B]">
                <span className="truncate">Trọng tài: {refLabel}</span>
                {isMine && (
                  <span className="shrink-0 text-[10px] font-extrabold text-[#9B710C]">
                    ★ Của tôi
                  </span>
                )}
              </div>
            </div>
          );
        })}

        {!showAll && effectiveRound === 5 && (
          <div className="rounded-[10px] border border-dashed border-[#DCE5EF] bg-[#F8FAFC] p-2.5 text-[11.5px] text-[#50647B] italic">
            {db.courts['2'].name} nghỉ lượt 5 — Chờ trận cuối Bảng A (m9) hoàn thành để chốt 2 bảng vào Bán kết &amp; Phân hạng.
          </div>
        )}
      </div>
    </section>
  );
};
