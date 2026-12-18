import React, { useMemo } from 'react';
import { AlertTriangle } from 'lucide-react';
import type { GroupId } from '../types/tournament';
import { useTournament } from '../context/TournamentContext';
import { getPlayersFromPairs } from '../lib/seed';
import { computeStandings, formatPairPlayers } from '../lib/tournament';

export const StandingsTable: React.FC<{ group: GroupId }> = ({ group }) => {
  const { db, myPlayer } = useTournament();
  const result = computeStandings(
    group,
    db.matches,
    db.pairs,
    db.tournament.manualGroupOrder?.[group] ?? null
  );

  const myPairId = useMemo(
    () =>
      myPlayer
        ? getPlayersFromPairs(db.pairs).find((p) => p.name === myPlayer)?.pairId ?? null
        : null,
    [db.pairs, myPlayer]
  );

  return (
    <div className="glass-surface rounded-card overflow-hidden">
      {/* Header */}
      <div className="bg-navy-950/90 backdrop-blur-md px-3.5 py-2.5 flex items-center justify-between border-b border-white/12">
        <span className="font-display text-[19px] font-extrabold text-white leading-none">
          Bảng {group}
        </span>
        <div className="flex items-center gap-2">
          {result.isManualOrder && (
            <span className="text-[10.5px] font-extrabold px-2 py-0.5 rounded-chip bg-gold text-navy-950">
              Chốt tay
            </span>
          )}
          <span className="text-[11px] font-bold text-ink-on-dark">
            {result.rows.length} cặp
          </span>
        </div>
      </div>

      {/* Unresolved 3-way tie warning */}
      {result.hasUnresolvedTie && (
        <div className="bg-danger-bg border-b border-danger/20 px-3 py-2 flex items-center gap-2 text-[12px] font-bold text-danger">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>
            3 cặp bằng sạch mọi chỉ số! Chủ giải cần chốt thứ hạng tay trên trang Ban Tổ Chức.
          </span>
        </div>
      )}

      {/* Column headers */}
      <div className="grid grid-cols-[1fr_44px_54px_62px] gap-1 px-3.5 py-2 bg-white/45 border-b border-white/60 text-[11px] font-bold text-ink-muted">
        <span>Cặp</span>
        <span className="text-center">T–B</span>
        <span className="text-center">Hiệu số</span>
        <span className="text-right">Điểm +/-</span>
      </div>

      {/* Rows */}
      <div className="divide-y divide-border-subtle">
        {result.rows.map((row, index) => {
          const rank = index + 1;
          const isMyPair = row.pairId === myPairId;
          const diffStr =
            row.pointDiff > 0 ? `+${row.pointDiff}` : String(row.pointDiff);
          const diffColor =
            row.pointDiff > 0
              ? 'text-live-ink'
              : row.pointDiff < 0
              ? 'text-danger'
              : 'text-ink-muted';

          return (
            <div
              key={row.pairId}
              className={`grid grid-cols-[1fr_44px_54px_62px] gap-1 px-3.5 py-2.5 items-center text-[12.5px] ${
                isMyPair ? 'bg-gold-bg/75' : ''
              }`}
            >
              <div className="min-w-0 flex items-center gap-2">
                <span
                  className={`size-5 rounded-full text-[11px] font-extrabold flex items-center justify-center shrink-0 ${
                    rank <= 2 && result.isComplete && !result.hasUnresolvedTie
                      ? 'bg-live-mint text-live-ink'
                      : result.isComplete && !result.hasUnresolvedTie
                      ? 'bg-handoff-bg text-handoff-ink'
                      : 'bg-surface-tint text-ink-muted'
                  }`}
                >
                  {rank}
                </span>
                <div className="min-w-0 flex items-center gap-1.5">
                  <span className="font-bold text-ink truncate">
                    {formatPairPlayers(row.pair)}
                  </span>
                  {isMyPair && (
                    <span className="px-1.5 py-0.5 rounded bg-navy-950 text-gold text-[10px] font-extrabold shrink-0 leading-none">
                      Bạn
                    </span>
                  )}
                </div>
              </div>
              <span className="text-center font-extrabold text-ink tabular-nums">
                {row.wins}–{row.losses}
              </span>
              <span className={`text-center font-extrabold tabular-nums ${diffColor}`}>
                {diffStr}
              </span>
              <span className="text-right font-semibold text-ink-muted tabular-nums text-[12px]">
                {row.pointsFor}–{row.pointsAgainst}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};
