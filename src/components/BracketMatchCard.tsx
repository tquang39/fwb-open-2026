import React from 'react';
import { Check, Trophy } from 'lucide-react';
import type { ResolvedPairResult } from '../lib/tournament';
import type { Match, Side } from '../types/tournament';
import { ShuttleIcon } from './ShuttleIcon';

export interface BracketMatchCardProps {
  match: Match;
  shortTitle: string;
  courtName: string;
  resA: ResolvedPairResult;
  resB: ResolvedPairResult;
  servingSide: Side | null;
  isFinal?: boolean;
  compact?: boolean;
  myPairIds: Set<string>;
  isMyRef: boolean;
  onSelect: (matchId: string) => void;
}

export const BracketMatchCard: React.FC<BracketMatchCardProps> = ({
  match,
  shortTitle,
  courtName,
  resA,
  resB,
  servingSide,
  isFinal = false,
  compact = false,
  myPairIds,
  isMyRef,
  onSelect,
}) => {
  const isFinished = match.status === 'finished';
  const isLive = match.status === 'in_progress';
  const currentSet = match.sets[match.currentSetIndex] ?? match.sets[0] ?? { a: 0, b: 0 };

  const isMyPlay =
    (Boolean(resA.pair) && myPairIds.has(resA.pair!.id)) ||
    (Boolean(resB.pair) && myPairIds.has(resB.pair!.id));

  const renderTeamRow = (side: Side, res: ResolvedPairResult) => {
    const isWinner = isFinished && match.winnerSide === side;
    const isLoser = isFinished && match.winnerSide !== null && match.winnerSide !== side;
    const isServing = isLive && servingSide === side;
    const isMine = Boolean(res.pair && myPairIds.has(res.pair.id));
    const score = side === 'A' ? currentSet.a : currentSet.b;

    return (
      <div
        className={`px-2.5 py-2 flex items-center justify-between gap-1.5 ${
          side === 'B' ? 'border-t border-border-subtle' : ''
        } ${isLoser ? 'opacity-50' : ''} ${
          isWinner && !isFinal ? 'bg-live-mint/25' : ''
        }`}
      >
        <div className="min-w-0 flex-1 flex items-center gap-1.5">
          {isWinner && <Check className="w-3.5 h-3.5 text-live-ink shrink-0" />}
          {!isWinner && isServing && (
            <ShuttleIcon className="w-3 h-3 text-live-ink shrink-0" />
          )}

          <div className="min-w-0 flex-1">
            {res.pair ? (
              compact ? (
                <div className="text-[11px] leading-[1.2] font-bold text-ink">
                  <div className="truncate">{res.pair.players[0]}</div>
                  <div className="truncate">{res.pair.players[1]}</div>
                </div>
              ) : (
                <div className="text-[12px] font-bold text-ink truncate">
                  {res.displayName}
                </div>
              )
            ) : (
              <span className="text-[11px] font-semibold italic text-ink-muted truncate block">
                {res.placeholder}
              </span>
            )}
          </div>

          {isMine && (
            <span className="px-1.5 py-0.5 rounded bg-navy-950 text-gold text-[9px] font-extrabold shrink-0 leading-none">
              Bạn
            </span>
          )}
        </div>

        <span
          className={`min-w-[26px] h-[24px] px-1.5 rounded flex items-center justify-center font-display text-[17px] font-extrabold tabular-nums leading-none shrink-0 ${
            isLive
              ? 'bg-live-mint text-live-ink'
              : isWinner
              ? isFinal
                ? 'bg-navy-950 text-gold'
                : 'bg-live-mint text-live-ink'
              : isFinished
              ? 'bg-surface-subtle text-ink-muted'
              : 'bg-surface-subtle text-ink-muted/60'
          }`}
        >
          {isLive || isFinished ? String(score).padStart(2, '0') : '–'}
        </span>
      </div>
    );
  };

  return (
    <button
      type="button"
      onClick={() => onSelect(match.id)}
      className={`w-full text-left rounded-control overflow-hidden transition-all active:scale-[0.99] hover:border-navy-600/50 ${
        isFinal
          ? 'bg-gradient-to-b from-gold-bg to-gold-chip/65 border border-gold'
          : isLive
          ? 'bg-surface border-2 border-live shadow-sm'
          : 'bg-surface border border-border shadow-2xs'
      } ${isMyPlay || isMyRef ? 'ring-2 ring-gold/75' : ''}`}
    >
      {/* Mini Header */}
      <div
        className={`px-2.5 py-1.5 border-b flex items-center justify-between gap-1.5 ${
          isFinal ? 'border-gold-border/70 bg-gold-bg/60' : 'border-border-subtle bg-surface-subtle/60'
        }`}
      >
        <div className="min-w-0 flex items-center gap-1">
          {isFinal && <Trophy className="w-3.5 h-3.5 text-gold-ink shrink-0" />}
          <span className="text-[11px] font-extrabold uppercase tracking-[0.25px] text-ink truncate">
            {shortTitle}
          </span>
        </div>

        {isLive ? (
          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-live text-navy-950 text-[9.5px] font-extrabold shrink-0 leading-none">
            <span className="size-1.5 rounded-full bg-navy-950 animate-live-dot" />
            LIVE
          </span>
        ) : isFinished ? (
          <span className="text-[10px] font-bold text-ink-muted shrink-0">Kết thúc</span>
        ) : (
          <span className="text-[10px] font-bold text-ink-muted shrink-0">{courtName}</span>
        )}
      </div>

      {/* Team Rows */}
      {renderTeamRow('A', resA)}
      {renderTeamRow('B', resB)}

      {/* Referee Strip */}
      {isMyRef && (
        <div className="px-2.5 py-1 bg-handoff-bg text-handoff-ink text-[10px] font-extrabold border-t border-handoff/25 truncate">
          Bạn cầm máy trận này
        </div>
      )}
    </button>
  );
};
