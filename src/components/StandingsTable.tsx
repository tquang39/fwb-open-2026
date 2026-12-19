import React, { useMemo } from 'react';
import { AlertTriangle, Info } from 'lucide-react';
import type { GroupId } from '../types/tournament';
import { useTournament } from '../context/TournamentContext';
import { computeStandings, findPlayerPairIds, formatPairPlayers } from '../lib/tournament';

export const StandingsTable: React.FC<{ group: GroupId }> = ({ group }) => {
  const { db, myPlayer } = useTournament();
  const result = computeStandings(
    group,
    db.matches,
    db.pairs,
    db.tournament.manualGroupOrder?.[group] ?? null
  );

  const myPairIds = useMemo(
    () => new Set(myPlayer ? findPlayerPairIds(myPlayer, db.pairs) : []),
    [db.pairs, myPlayer]
  );

  const formatAvgDiff = (value: number) => {
    const rounded = Math.round(value * 10) / 10;
    const text = Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
    return rounded > 0 ? `+${text}` : text;
  };

  return (
    <div className="liquid-glass-light rounded-card overflow-hidden">
      {/* Header */}
      <div className="bg-navy-950 px-3.5 py-2.5 flex items-center justify-between">
        <span className="font-display text-[19px] font-extrabold text-white leading-none">
          Bảng {group}
        </span>
        <div className="flex items-center gap-2">
          {result.usesRateRanking && (
            <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-chip bg-white/15 text-ink-on-dark">
              Xếp theo % thắng
            </span>
          )}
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

      {/* Top-2 Shared Player Priority Rule Banner */}
      {result.sharedPlayerAdjustment && (
        <div className="bg-handoff-bg border-b border-handoff/30 px-3 py-2 flex items-start gap-2 text-[11.5px] font-bold text-handoff-ink">
          <Info className="w-4 h-4 shrink-0 mt-0.5" />
          <span>
            {result.sharedPlayerAdjustment.sharedPlayer} đánh 2 cặp cùng lọt Top 2 → ưu tiên{' '}
            <strong>{result.sharedPlayerAdjustment.keptPairId}</strong> (hạng cao hơn) vào Bán kết,
            đôn <strong>{result.sharedPlayerAdjustment.promotedPairId}</strong> lên Nhì B và chuyển{' '}
            <strong>{result.sharedPlayerAdjustment.demotedPairId}</strong> xuống Hạng 3 B.
          </span>
        </div>
      )}

      {/* Column headers */}
      {result.usesRateRanking ? (
        <div className="grid grid-cols-[1fr_42px_48px_52px] gap-1 px-3.5 py-2 bg-white/45 border-b border-border-subtle text-[10.5px] font-bold text-ink-muted">
          <span>Cặp</span>
          <span className="text-center">T–B</span>
          <span className="text-center">% Thắng</span>
          <span className="text-right">HS/trận</span>
        </div>
      ) : (
        <div className="grid grid-cols-[1fr_44px_54px_62px] gap-1 px-3.5 py-2 bg-white/45 border-b border-border-subtle text-[11px] font-bold text-ink-muted">
          <span>Cặp</span>
          <span className="text-center">T–B</span>
          <span className="text-center">Hiệu số</span>
          <span className="text-right">Điểm +/-</span>
        </div>
      )}

      {/* Rows */}
      <div className="divide-y divide-border-subtle">
        {result.rows.map((row, index) => {
          const rank = index + 1;
          const isMyPair = myPairIds.has(row.pairId);
          const diffStr =
            row.pointDiff > 0 ? `+${row.pointDiff}` : String(row.pointDiff);
          const avgDiffStr = formatAvgDiff(row.avgPointDiff);
          const metricDiff = result.usesRateRanking ? row.avgPointDiff : row.pointDiff;
          const diffColor =
            metricDiff > 0
              ? 'text-live-ink'
              : metricDiff < 0
              ? 'text-danger'
              : 'text-ink-muted';

          return (
            <div
              key={row.pairId}
              className={`grid ${
                result.usesRateRanking
                  ? 'grid-cols-[1fr_42px_48px_52px]'
                  : 'grid-cols-[1fr_44px_54px_62px]'
              } gap-1 px-3.5 py-2.5 items-center text-[12.5px] ${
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
                  <span className="text-[10.5px] font-extrabold text-ink-muted shrink-0">
                    {row.pairId}
                  </span>
                  <span className="font-bold text-ink truncate">
                    {formatPairPlayers(row.pair)}
                  </span>
                  {isMyPair && (
                    <span className="px-1.5 py-0.5 rounded bg-navy-950 text-gold text-[10px] font-extrabold shrink-0 leading-none">
                      Bạn
                    </span>
                  )}
                  {row.isPromotedBySharedPlayer && (
                    <span className="px-1 py-0.5 rounded bg-live-mint text-live-ink text-[9.5px] font-extrabold shrink-0 leading-none">
                      ↑BK
                    </span>
                  )}
                  {row.isDemotedBySharedPlayer && (
                    <span className="px-1 py-0.5 rounded bg-handoff-bg text-handoff-ink text-[9.5px] font-extrabold shrink-0 leading-none">
                      Nhường
                    </span>
                  )}
                </div>
              </div>
              <span className="text-center font-extrabold text-ink tabular-nums">
                {row.wins}–{row.losses}
              </span>
              {result.usesRateRanking ? (
                <>
                  <span className="text-center font-extrabold text-ink tabular-nums text-[12px]">
                    {row.played > 0 ? `${Math.round(row.winRate * 100)}%` : '–'}
                  </span>
                  <span className={`text-right font-extrabold tabular-nums text-[12px] ${diffColor}`}>
                    {row.played > 0 ? avgDiffStr : '0'}
                  </span>
                </>
              ) : (
                <>
                  <span className={`text-center font-extrabold tabular-nums ${diffColor}`}>
                    {diffStr}
                  </span>
                  <span className="text-right font-semibold text-ink-muted tabular-nums text-[12px]">
                    {row.pointsFor}–{row.pointsAgainst}
                  </span>
                </>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
