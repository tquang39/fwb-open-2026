import React, { useMemo } from 'react';
import { useTournament } from '../context/TournamentContext';
import { getPlayersFromPairs } from '../lib/seed';
import { computeMatchRefPlan, resolvePair } from '../lib/tournament';

const TOP_CUP_MATCHES = [
  { id: 'm10', shortTitle: 'BK1', isFinal: false },
  { id: 'm11', shortTitle: 'BK2', isFinal: false },
  { id: 'm15', shortTitle: 'Tranh Hạng 3', isFinal: false },
  { id: 'm14', shortTitle: 'Chung kết', isFinal: true },
];

const PLACEMENT_MATCHES = [
  {
    id: 'm12',
    shortTitle: 'Phân hạng',
    note: 'Thắng vào Tranh Hạng 5 · Thua = Hạng 7 (HCĐ)',
  },
  {
    id: 'm13',
    shortTitle: 'Tranh Hạng 5',
    note: 'Thắng = Hạng 5 (HCĐ) · Thua = Hạng 6 (HCĐ)',
  },
];

export const BracketVertical: React.FC = () => {
  const { db, myPlayer } = useTournament();

  const myPairId = useMemo(
    () =>
      myPlayer
        ? getPlayersFromPairs(db.pairs).find((p) => p.name === myPlayer)?.pairId ?? null
        : null,
    [db.pairs, myPlayer]
  );

  const refPlan = useMemo(() => computeMatchRefPlan(db), [db]);

  const renderMatchRow = (
    id: string,
    shortTitle: string,
    isFinal: boolean,
    note?: string
  ) => {
    const match = db.matches[id];
    if (!match) return null;
    const resA = resolvePair(match.pairASource, db);
    const resB = resolvePair(match.pairBSource, db);
    const isFinished = match.status === 'finished';
    const isLive = match.status === 'in_progress';
    const scoreStr = match.sets.map((s) => `${s.a}–${s.b}`).join(', ');
    const assignedRef = match.actualMainRef ?? refPlan[match.id] ?? null;

    const isMyPlay =
      Boolean(myPairId) && (resA.pair?.id === myPairId || resB.pair?.id === myPairId);
    const isMyRef = Boolean(myPlayer) && assignedRef === myPlayer;

    return (
      <div key={id} className="relative">
        <span
          aria-hidden="true"
          className={`absolute -left-[13px] top-1/2 -translate-y-1/2 w-[13px] h-[2px] ${
            isFinal ? 'bg-gold' : 'bg-border'
          }`}
        />

        <div
          className={`rounded-control px-3 py-2.5 flex items-center justify-between gap-2 ${
            isFinal
              ? 'bg-gold-chip border border-gold-border'
              : isLive
              ? 'bg-live-mint border border-live/60'
              : 'bg-surface-subtle border border-border-subtle'
          } ${isMyPlay || isMyRef ? 'ring-1 ring-gold/75' : ''}`}
        >
          <div className="flex items-start gap-2 min-w-0">
            <span
              className={`size-2 rounded-full shrink-0 mt-1.5 ${
                isLive
                  ? 'bg-live animate-live-dot'
                  : isFinal
                  ? 'bg-gold-ink'
                  : isFinished
                  ? 'bg-navy-950'
                  : 'bg-ink-muted'
              }`}
            />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-[12.5px] font-extrabold text-ink">
                  {shortTitle}
                </span>
                {isMyPlay && (
                  <span className="px-1.5 py-0.5 rounded-full bg-gold-chip text-gold-ink text-[10px] font-extrabold border border-gold-border leading-none">
                    Trận của bạn
                  </span>
                )}
                {isMyRef && (
                  <span className="px-1.5 py-0.5 rounded-full bg-handoff-bg text-handoff-ink text-[10px] font-extrabold leading-none">
                    Bạn cầm máy
                  </span>
                )}
                <span className="text-[12px] font-semibold text-ink-muted truncate">
                  <strong
                    className={
                      match.winnerSide === 'A'
                        ? 'text-live-ink font-extrabold'
                        : 'text-ink font-bold'
                    }
                  >
                    {resA.displayName}
                  </strong>{' '}
                  gặp{' '}
                  <strong
                    className={
                      match.winnerSide === 'B'
                        ? 'text-live-ink font-extrabold'
                        : 'text-ink font-bold'
                    }
                  >
                    {resB.displayName}
                  </strong>
                </span>
              </div>
              {note && (
                <div className="text-[11px] text-ink-muted mt-0.5">{note}</div>
              )}
            </div>
          </div>

          {(isFinished || isLive) && (
            <span
              className={`shrink-0 px-2 py-0.5 rounded-chip text-[11.5px] font-extrabold tabular-nums ${
                isLive
                  ? 'bg-live text-navy-950'
                  : isFinal
                  ? 'bg-gold text-navy-950'
                  : 'bg-surface text-ink border border-border'
              }`}
            >
              {scoreStr}
            </span>
          )}
        </div>
      </div>
    );
  };

  return (
    <section className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
      {/* Top 1-4 Championship Bracket */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between px-0.5">
          <h2 className="font-display text-[22px] font-extrabold text-ink leading-none">
            Nhánh Tranh Cúp Vô Địch (Top 1–4)
          </h2>
          <span className="text-[11px] font-bold text-ink-muted">Nhất &amp; Nhì bảng</span>
        </div>

        <div className="bg-surface border border-border rounded-card p-3.5 relative">
          <div className="relative pl-5 flex flex-col gap-2.5">
            <div
              aria-hidden="true"
              className="absolute left-[7px] top-[18px] bottom-[54px] w-[2px] bg-border"
            />
            <div
              aria-hidden="true"
              className="absolute left-[7px] bottom-[18px] h-[38px] w-[2px] bg-gold"
            />
            {TOP_CUP_MATCHES.map(({ id, shortTitle, isFinal }) =>
              renderMatchRow(id, shortTitle, isFinal)
            )}
          </div>
        </div>
      </div>

      {/* Placement 5-6-7 Bracket */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between px-0.5">
          <h2 className="font-display text-[22px] font-extrabold text-ink leading-none">
            Nhánh Phân Hạng (Hạng 5–6–7)
          </h2>
          <span className="text-[11px] font-bold text-ink-muted">Đều có huy chương</span>
        </div>

        <div className="bg-surface border border-border rounded-card p-3.5 relative">
          <div className="relative pl-5 flex flex-col gap-2.5">
            <div
              aria-hidden="true"
              className="absolute left-[7px] top-[18px] bottom-[18px] w-[2px] bg-border"
            />
            {PLACEMENT_MATCHES.map(({ id, shortTitle, note }) =>
              renderMatchRow(id, shortTitle, false, note)
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
