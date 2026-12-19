import React, { useMemo } from 'react';
import { Check } from 'lucide-react';
import type { MatchStatus, Pair } from '../types/tournament';
import { useTournament } from '../context/TournamentContext';
import { formatOffsetTime } from '../lib/time';
import {
  computeMatchRefPlan,
  findPlayerPairIds,
  formatPairPlayers,
  resolvePair,
} from '../lib/tournament';
import { LiquidSurface } from './liquid-glass';
import { ShuttleIcon } from './ShuttleIcon';

const GROUP_ROUNDS = [
  { round: 1, offsetMin: 6 },
  { round: 2, offsetMin: 18 },
  { round: 3, offsetMin: 30 },
  { round: 4, offsetMin: 42 },
  { round: 5, offsetMin: 54 },
  { round: 6, offsetMin: 66 },
] as const;

interface CellInfo {
  kind: 'play' | 'ref' | 'rest';
  courtShort?: string;
  matchStatus?: MatchStatus;
  refPlayerName?: string;
  title?: string;
}

interface PairRowData {
  pair: Pair;
  cells: CellInfo[];
  totalGroupMatches: number;
  maxConsecutive: number;
}

interface DualPlayerRowData {
  name: string;
  pairIds: string[];
  cells: CellInfo[];
  totalGroupMatches: number;
  maxConsecutive: number;
}

function shortenCourtName(name: string): string {
  const numMatch = name.match(/\d+/);
  return numMatch ? `S${numMatch[0]}` : name.slice(0, 3);
}

function computeMaxConsecutive(flags: boolean[]): number {
  let best = 0;
  let current = 0;
  for (const flag of flags) {
    current = flag ? current + 1 : 0;
    if (current > best) best = current;
  }
  return best;
}

export const GroupScheduleMatrix: React.FC = () => {
  const { db, myPlayer } = useTournament();

  const myPairIds = useMemo(
    () => new Set(myPlayer ? findPlayerPairIds(myPlayer, db.pairs) : []),
    [db.pairs, myPlayer]
  );

  const activeRound = useMemo(() => {
    const c1 = db.courts['1'].currentMatchId ? db.matches[db.courts['1'].currentMatchId]?.round : null;
    const c2 = db.courts['2'].currentMatchId ? db.matches[db.courts['2'].currentMatchId]?.round : null;
    if (c1 && c2) return Math.min(c1, c2);
    return c1 ?? c2 ?? null;
  }, [db.courts, db.matches]);

  const { groupARows, groupBRows, dualPlayerRows } = useMemo(() => {
    const refPlan = computeMatchRefPlan(db);
    const allMatches = Object.values(db.matches);
    const sortedPairs = Object.values(db.pairs).sort((a, b) => a.id.localeCompare(b.id));

    const buildRow = (pair: Pair): PairRowData => {
      const playFlags: boolean[] = [];
      const cells: CellInfo[] = GROUP_ROUNDS.map(({ round }) => {
        const roundMatches = allMatches.filter((m) => m.round === round);

        const playMatch = roundMatches.find((m) => {
          const pA = resolvePair(m.pairASource, db).pair;
          const pB = resolvePair(m.pairBSource, db).pair;
          return pA?.id === pair.id || pB?.id === pair.id;
        });

        if (playMatch) {
          playFlags.push(true);
          const courtName =
            db.courts[String(playMatch.court) as '1' | '2']?.name ?? `Sân ${playMatch.court}`;
          const pA = resolvePair(playMatch.pairASource, db).pair;
          const pB = resolvePair(playMatch.pairBSource, db).pair;
          const opponent = pA?.id === pair.id ? pB : pA;

          return {
            kind: 'play',
            courtShort: shortenCourtName(courtName),
            matchStatus: playMatch.status,
            title: `${courtName} · ${playMatch.label}${
              opponent ? ` (gặp ${formatPairPlayers(opponent)})` : ''
            }`,
          };
        }

        playFlags.push(false);

        const refMatch = roundMatches.find((m) => {
          const refName = m.actualMainRef ?? refPlan[m.id] ?? null;
          return refName !== null && pair.players.includes(refName);
        });

        if (refMatch) {
          const refName = refMatch.actualMainRef ?? refPlan[refMatch.id] ?? '';
          const courtName =
            db.courts[String(refMatch.court) as '1' | '2']?.name ?? `Sân ${refMatch.court}`;
          return {
            kind: 'ref',
            refPlayerName: refName,
            title: `Trọng tài ${courtName}: ${refName}`,
          };
        }

        return {
          kind: 'rest',
          title: 'Nghỉ lượt này',
        };
      });

      const totalGroupMatches = allMatches.filter(
        (m) =>
          (m.stage === 'group_a' || m.stage === 'group_b') &&
          (m.pairASource === pair.id || m.pairBSource === pair.id)
      ).length;

      return {
        pair,
        cells,
        totalGroupMatches,
        maxConsecutive: computeMaxConsecutive(playFlags),
      };
    };

    const rows = sortedPairs.map(buildRow);

    // Build combined rhythm row for any player appearing in 2+ pairs (e.g. Lưu)
    const pairsByPlayer = new Map<string, string[]>();
    for (const pair of sortedPairs) {
      for (const name of pair.players) {
        const list = pairsByPlayer.get(name) ?? [];
        if (!list.includes(pair.id)) list.push(pair.id);
        pairsByPlayer.set(name, list);
      }
    }

    const dualRows: DualPlayerRowData[] = [];
    for (const [name, pairIds] of pairsByPlayer.entries()) {
      if (pairIds.length < 2) continue;
      const playFlags: boolean[] = [];
      let totalGroupMatches = 0;

      const cells: CellInfo[] = GROUP_ROUNDS.map(({ round }) => {
        const roundMatches = allMatches.filter((m) => m.round === round);
        const playMatch = roundMatches.find((m) => {
          const pA = resolvePair(m.pairASource, db).pair;
          const pB = resolvePair(m.pairBSource, db).pair;
          return (pA && pairIds.includes(pA.id)) || (pB && pairIds.includes(pB.id));
        });

        if (playMatch) {
          playFlags.push(true);
          totalGroupMatches += 1;
          const courtName =
            db.courts[String(playMatch.court) as '1' | '2']?.name ?? `Sân ${playMatch.court}`;
          const activePairId = pairIds.includes(playMatch.pairASource)
            ? playMatch.pairASource
            : playMatch.pairBSource;
          return {
            kind: 'play',
            courtShort: `${activePairId}`,
            matchStatus: playMatch.status,
            title: `${name} đánh cặp ${activePairId} tại ${courtName} · ${playMatch.label}`,
          };
        }

        playFlags.push(false);
        return {
          kind: 'rest',
          title: `${name} nghỉ hồi sức lượt này`,
        };
      });

      dualRows.push({
        name,
        pairIds,
        cells,
        totalGroupMatches,
        maxConsecutive: computeMaxConsecutive(playFlags),
      });
    }

    return {
      groupARows: rows.filter((r) => r.pair.group === 'A'),
      groupBRows: rows.filter((r) => r.pair.group === 'B'),
      dualPlayerRows: dualRows,
    };
  }, [db]);

  const renderCells = (cells: CellInfo[]) =>
    cells.map((cell, idx) => {
      const roundNum = GROUP_ROUNDS[idx].round;
      const isCurrentCol = activeRound === roundNum;

      return (
        <td
          key={roundNum}
          className={`py-2 px-0.5 sm:px-1 text-center align-middle ${
            isCurrentCol ? 'bg-gold-bg/35' : ''
          }`}
        >
          {cell.kind === 'play' ? (
            <span
              title={cell.title}
              className={`inline-flex items-center justify-center gap-1 min-w-[32px] sm:min-w-[44px] h-[26px] px-1 rounded-chip text-[10px] sm:text-[10.5px] font-extrabold tabular-nums ${
                cell.matchStatus === 'in_progress'
                  ? 'bg-live-mint text-live-ink border border-live/50'
                  : cell.matchStatus === 'finished'
                  ? 'bg-live-mint/55 text-live-ink border border-live/25'
                  : 'bg-navy-950 text-white shadow-xs'
              }`}
            >
              {cell.matchStatus === 'in_progress' ? (
                <span className="size-1.5 rounded-full bg-live animate-live-dot shrink-0" />
              ) : cell.matchStatus === 'finished' ? (
                <Check className="w-3 h-3 shrink-0" />
              ) : (
                <ShuttleIcon className="w-3 h-3 text-gold hidden sm:inline shrink-0" />
              )}
              <span>{cell.courtShort}</span>
            </span>
          ) : cell.kind === 'ref' ? (
            <span
              title={cell.title}
              className="inline-flex items-center justify-center min-w-[32px] sm:min-w-[44px] h-[25px] px-1 rounded-chip bg-handoff-bg/75 text-handoff-ink text-[10px] font-extrabold"
            >
              TT
            </span>
          ) : (
            <span
              title={cell.title}
              className="text-[10px] sm:text-[10.5px] font-medium text-ink-muted/70"
            >
              Nghỉ
            </span>
          )}
        </td>
      );
    });

  const renderPairRow = (row: PairRowData) => {
    const { pair, cells, totalGroupMatches, maxConsecutive } = row;
    const isMyPair = myPairIds.has(pair.id);

    return (
      <tr
        key={pair.id}
        className={`border-b border-border-subtle/70 last:border-b-0 ${
          isMyPair ? 'bg-gold-bg/75' : 'hover:bg-white/40'
        }`}
      >
        <td className="py-2 pl-3 pr-1.5 align-middle">
          <div className="flex items-center gap-1.5 min-w-0">
            <span
              className={`inline-flex items-center justify-center px-1.5 py-0.5 rounded-[6px] text-[10px] font-extrabold shrink-0 ${
                pair.group === 'A' ? 'bg-navy-950 text-white' : 'bg-navy-700 text-gold'
              }`}
            >
              {pair.id}
            </span>
            <span className="text-[11.5px] sm:text-[12.5px] font-bold text-ink truncate max-w-[92px] sm:max-w-none">
              {formatPairPlayers(pair)}
            </span>
            {isMyPair && (
              <span className="hidden sm:inline-flex px-1.5 py-0.5 rounded bg-navy-950 text-gold text-[9.5px] font-extrabold leading-none shrink-0">
                Bạn
              </span>
            )}
          </div>
        </td>

        {renderCells(cells)}

        <td className="hidden md:table-cell py-2 pl-2 pr-3.5 text-right align-middle whitespace-nowrap">
          <div className="inline-flex items-center justify-end gap-1.5">
            <span className="text-[11.5px] font-extrabold text-ink tabular-nums">
              {totalGroupMatches} trận
            </span>
            {maxConsecutive <= 2 && (
              <span className="px-1.5 py-0.5 rounded-chip bg-live-mint/70 text-live-ink text-[10px] font-extrabold leading-none">
                Đều
              </span>
            )}
          </div>
        </td>
      </tr>
    );
  };

  return (
    <LiquidSurface as="section" variant="light" className="rounded-card overflow-hidden">
      {/* Header */}
      <div className="bg-navy-950 px-3.5 py-2.5 flex items-center justify-between gap-2">
        <h2 className="font-display text-[19px] font-extrabold text-white leading-none">
          Nhịp thi đấu vòng bảng
        </h2>
        <span className="text-[11px] font-bold text-ink-on-dark tabular-nums">
          8 cặp · Lượt 01–06
        </span>
      </div>

      {/* Compact Legend */}
      <div className="px-3.5 py-2 bg-white/55 border-b border-border-subtle flex flex-wrap items-center gap-x-3 gap-y-1 text-[10.5px] font-semibold text-ink-muted">
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-navy-950 text-white text-[9.5px] font-extrabold leading-none">
            S7 / S8
          </span>
          <span>Ra sân</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-live-mint text-live-ink text-[9.5px] font-extrabold leading-none">
            ✓
          </span>
          <span>Đang đấu / Xong</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-handoff-bg text-handoff-ink text-[9.5px] font-extrabold leading-none">
            TT
          </span>
          <span>Cầm máy</span>
        </span>
        <span className="text-ink-muted/80">Nghỉ = Hồi sức</span>
      </div>

      {/* Responsive Matrix Table */}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="bg-white/45 border-b border-border-subtle">
              <th className="py-2 pl-3 pr-1.5 text-[11px] font-bold text-ink-muted">Cặp</th>
              {GROUP_ROUNDS.map(({ round, offsetMin }) => {
                const isCurrentCol = activeRound === round;
                const timeStr = formatOffsetTime(db.tournament.startTime, offsetMin);
                return (
                  <th
                    key={round}
                    className={`py-1.5 px-0.5 sm:px-1 text-center align-middle ${
                      isCurrentCol ? 'bg-gold-bg/60 border-b-2 border-b-gold' : ''
                    }`}
                  >
                    <div
                      className={`text-[11px] font-extrabold leading-tight ${
                        isCurrentCol ? 'text-navy-950' : 'text-ink'
                      }`}
                    >
                      L{round}
                    </div>
                    <div className="text-[9px] sm:text-[9.5px] font-semibold text-ink-muted tabular-nums leading-tight">
                      {timeStr}
                    </div>
                  </th>
                );
              })}
              <th className="hidden md:table-cell py-2 pl-2 pr-3.5 text-right text-[11px] font-bold text-ink-muted">
                Nhịp đấu
              </th>
            </tr>
          </thead>

          <tbody>
            {groupARows.map(renderPairRow)}

            <tr>
              <td
                colSpan={8}
                className="bg-navy-950/[0.04] border-y border-border-subtle/80 px-3.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-ink-muted"
              >
                Bảng B · 4 cặp (bỏ trận B2 gặp B4)
              </td>
            </tr>

            {groupBRows.map(renderPairRow)}

            {dualPlayerRows.map((dr) => (
              <tr
                key={`dual-${dr.name}`}
                className="bg-handoff-bg/35 border-t border-dashed border-handoff/40"
              >
                <td className="py-2 pl-3 pr-1.5 align-middle">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="inline-flex items-center justify-center px-1.5 py-0.5 rounded-[6px] text-[9.5px] font-extrabold shrink-0 bg-handoff text-navy-950">
                      Tổng
                    </span>
                    <span className="text-[11.5px] sm:text-[12px] font-extrabold text-handoff-ink truncate max-w-[92px] sm:max-w-none">
                      {dr.name} ({dr.pairIds.join('+')})
                    </span>
                  </div>
                </td>

                {renderCells(dr.cells)}

                <td className="hidden md:table-cell py-2 pl-2 pr-3.5 text-right align-middle whitespace-nowrap">
                  <div className="inline-flex items-center justify-end gap-1.5">
                    <span className="text-[11.5px] font-extrabold text-handoff-ink tabular-nums">
                      {dr.totalGroupMatches} trận
                    </span>
                    {dr.maxConsecutive <= 2 && (
                      <span className="px-1.5 py-0.5 rounded-chip bg-live-mint/80 text-live-ink text-[10px] font-extrabold leading-none">
                        Đều
                      </span>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Footer Summary */}
      <div className="px-3.5 py-2 bg-white/45 border-t border-border-subtle flex flex-wrap items-center justify-between gap-2 text-[11px] text-ink-muted">
        <span>Bảng A: 3 trận/cặp · Bảng B: 2–3 trận/cặp</span>
        <span className="font-bold text-live-ink">
          Dãn lịch tối ưu · 0 cặp đánh 3 lượt liền
        </span>
      </div>
    </LiquidSurface>
  );
};
