import React from 'react';
import { AlertTriangle } from 'lucide-react';
import type { GroupId } from '../types/tournament';
import { useTournament } from '../context/TournamentContext';
import { computeStandings, formatPairPlayers } from '../lib/tournament';

export const StandingsTable: React.FC<{ group: GroupId }> = ({ group }) => {
  const { db } = useTournament();
  const result = computeStandings(
    group,
    db.matches,
    db.pairs,
    db.tournament.manualGroupOrder?.[group] ?? null
  );

  return (
    <div className="bg-white border border-[#DCE5EF] rounded-[13px] overflow-hidden shadow-xs">
      {/* Header */}
      <div className="bg-[#0B1F3A] px-3.5 py-2.5 flex items-center justify-between">
        <span className="text-[14px] font-black text-white">Bảng {group}</span>
        <div className="flex items-center gap-2">
          {result.isManualOrder && (
            <span className="text-[9.5px] font-extrabold px-2 py-0.5 rounded bg-[#D4AF37] text-[#0B1F3A]">
              CHỐT TAY
            </span>
          )}
          <span className="text-[10.5px] font-bold tracking-[0.6px] text-[#C1D0E1] uppercase">
            {result.rows.length} CẶP
          </span>
        </div>
      </div>

      {/* Unresolved 3-way tie warning */}
      {result.hasUnresolvedTie && (
        <div className="bg-[#FBE9E8] border-b border-[#8F2826]/20 px-3 py-2 flex items-center gap-2 text-[11.5px] font-bold text-[#8F2826]">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>
            3 cặp bằng sạch mọi chỉ số! Chủ giải cần chốt thứ hạng tay trên trang /admin.
          </span>
        </div>
      )}

      {/* Column headers */}
      <div className="grid grid-cols-[1fr_44px_52px_60px] gap-1 px-3.5 py-2 bg-[#F5F8FB] border-b border-[#E8EFF6] text-[10.5px] font-bold text-[#50647B]">
        <span>Cặp</span>
        <span className="text-center">T–B</span>
        <span className="text-center">Hiệu số</span>
        <span className="text-right">Điểm +/-</span>
      </div>

      {/* Rows */}
      <div className="divide-y divide-[#E8EFF6]">
        {result.rows.map((row, index) => {
          const rank = index + 1;
          const diffStr =
            row.pointDiff > 0 ? `+${row.pointDiff}` : String(row.pointDiff);
          const diffColor =
            row.pointDiff > 0
              ? 'text-[#216646]'
              : row.pointDiff < 0
              ? 'text-[#8F2826]'
              : 'text-[#50647B]';

          return (
            <div
              key={row.pairId}
              className="grid grid-cols-[1fr_44px_52px_60px] gap-1 px-3.5 py-2.5 items-center text-[12.5px]"
            >
              <div className="min-w-0 flex items-center gap-2">
                <span
                  className={`size-5 rounded-full text-[10px] font-black flex items-center justify-center shrink-0 ${
                    rank <= 2 && result.isComplete && !result.hasUnresolvedTie
                      ? 'bg-[#D7F8E4] text-[#14452F]'
                      : result.isComplete && !result.hasUnresolvedTie
                      ? 'bg-[#FFEDCC] text-[#714100]'
                      : 'bg-[#E9F0F8] text-[#50647B]'
                  }`}
                >
                  {rank}
                </span>
                <div className="min-w-0">
                  <div className="font-extrabold text-[#0B1F3A] truncate">
                    {formatPairPlayers(row.pair)}
                  </div>
                </div>
              </div>
              <span className="text-center font-extrabold text-[#0B1F3A] tabular-nums">
                {row.wins}–{row.losses}
              </span>
              <span className={`text-center font-black tabular-nums ${diffColor}`}>
                {diffStr}
              </span>
              <span className="text-right font-semibold text-[#50647B] tabular-nums text-[11.5px]">
                {row.pointsFor}–{row.pointsAgainst}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};
