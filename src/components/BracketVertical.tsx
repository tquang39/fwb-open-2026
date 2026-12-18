import React from 'react';
import { useTournament } from '../context/TournamentContext';
import { resolvePair } from '../lib/tournament';

const PLAYOFF_ORDER = [
  { id: 'm7', shortTitle: 'BK1', isFinal: false },
  { id: 'm8', shortTitle: 'BK2', isFinal: false },
  { id: 'm9', shortTitle: 'Tranh 5–6', isFinal: false },
  { id: 'm11', shortTitle: 'Tranh 3–4', isFinal: false },
  { id: 'm10', shortTitle: 'Chung kết', isFinal: true },
];

export const BracketVertical: React.FC = () => {
  const { db } = useTournament();

  return (
    <section className="flex flex-col gap-2">
      <div className="flex items-center justify-between px-0.5">
        <h2 className="text-[17px] font-black text-[#0B1F3A]">Nhánh đấu</h2>
        <span className="text-[10.5px] font-bold tracking-[0.6px] text-[#50647B] uppercase">
          SAU VÒNG BẰNG
        </span>
      </div>

      <div className="bg-white border border-[#DCE5EF] rounded-[13px] p-3.5 relative">
        <div className="relative pl-5 flex flex-col gap-2.5">
          {/* Vertical connector rail */}
          <div
            aria-hidden="true"
            className="absolute left-[7px] top-[18px] bottom-[54px] w-[2px] bg-[#CDD9E8]"
          />
          <div
            aria-hidden="true"
            className="absolute left-[7px] bottom-[18px] h-[38px] w-[2px] bg-[#9B710C]"
          />

          {PLAYOFF_ORDER.map(({ id, shortTitle, isFinal }) => {
            const match = db.matches[id];
            if (!match) return null;
            const resA = resolvePair(match.pairASource, db);
            const resB = resolvePair(match.pairBSource, db);
            const isFinished = match.status === 'finished';
            const isLive = match.status === 'in_progress';
            const scoreStr = match.sets.map((s) => `${s.a}–${s.b}`).join(', ');

            return (
              <div key={id} className="relative">
                {/* Horizontal connector */}
                <span
                  aria-hidden="true"
                  className={`absolute -left-[13px] top-1/2 -translate-y-1/2 w-[13px] h-[2px] ${
                    isFinal ? 'bg-[#9B710C]' : 'bg-[#CDD9E8]'
                  }`}
                />

                <div
                  className={`rounded-[10px] px-3 py-2.5 flex items-center justify-between gap-2 ${
                    isFinal
                      ? 'bg-[#FFF0C5] border border-[#F6DF8D]'
                      : isLive
                      ? 'bg-[#D7F8E4] border border-[#70DB9B]'
                      : 'bg-[#F5F8FB] border border-[#E8EFF6]'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`size-[7px] rounded-full shrink-0 ${
                        isLive
                          ? 'bg-[#22C55E] animate-live-dot'
                          : isFinal
                          ? 'bg-[#9B710C]'
                          : isFinished
                          ? 'bg-[#0B1F3A]'
                          : 'bg-[#69819C]'
                      }`}
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[12.5px] font-black text-[#0B1F3A]">
                          {shortTitle}
                        </span>
                        <span className="text-[12px] font-semibold text-[#50647B] truncate">
                          <strong
                            className={
                              match.winnerSide === 'A'
                                ? 'text-[#216646] font-extrabold'
                                : 'text-[#0B1F3A] font-bold'
                            }
                          >
                            {resA.displayName}
                          </strong>{' '}
                          ×{' '}
                          <strong
                            className={
                              match.winnerSide === 'B'
                                ? 'text-[#216646] font-extrabold'
                                : 'text-[#0B1F3A] font-bold'
                            }
                          >
                            {resB.displayName}
                          </strong>
                        </span>
                      </div>
                    </div>
                  </div>

                  {(isFinished || isLive) && (
                    <span
                      className={`shrink-0 px-2 py-0.5 rounded text-[11px] font-black tabular-nums ${
                        isLive
                          ? 'bg-[#22C55E] text-[#0B1F3A]'
                          : isFinal
                          ? 'bg-[#D4AF37] text-[#0B1F3A]'
                          : 'bg-white text-[#0B1F3A] border border-[#DCE5EF]'
                      }`}
                    >
                      {scoreStr}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
