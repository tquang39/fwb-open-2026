import React, { useMemo, useState } from 'react';
import { Camera, ChevronRight, Pin } from 'lucide-react';
import { useTournament } from '../context/TournamentContext';
import { getPlayersFromPairs } from '../lib/seed';
import { formatMatchTimeRange } from '../lib/time';
import { computeMatchRefPlan, resolvePair } from '../lib/tournament';
import { StoryCardModal } from './StoryCardModal';

export const MyScheduleCard: React.FC = () => {
  const { db, myPlayer, isRefereeKiosk, openPlayerPicker } = useTournament();
  const [openStory, setOpenStory] = useState(false);

  const playersList = useMemo(() => getPlayersFromPairs(db.pairs), [db.pairs]);

  const playerInfo = useMemo(
    () => playersList.find((p) => p.name === myPlayer) ?? null,
    [playersList, myPlayer]
  );

  const summary = useMemo(() => {
    if (!playerInfo) return null;
    const allMatches = Object.values(db.matches).sort(
      (a, b) => a.round - b.round || a.court - b.court
    );

    const refPlan = computeMatchRefPlan(db);
    const isInRefPool = (db.tournament.refereePool ?? []).includes(playerInfo.name);

    let nextPlayMatch = null as null | {
      label: string;
      courtName: string;
      time: string;
      opponent: string;
      activePairId: string;
      isLive: boolean;
    };
    let nextRefMatch = null as null | {
      label: string;
      courtName: string;
      time: string;
    };

    for (const m of allMatches) {
      if (m.status === 'finished') continue;
      const resA = resolvePair(m.pairASource, db);
      const resB = resolvePair(m.pairBSource, db);
      const time = formatMatchTimeRange(db.tournament.startTime, m.offsetStartMin, m.offsetEndMin);
      const courtState = db.courts[String(m.court) as '1' | '2'];

      if (!nextPlayMatch) {
        const courtName = courtState.name;
        if (resA.pair && playerInfo.pairIds.includes(resA.pair.id)) {
          nextPlayMatch = {
            label: m.label,
            courtName,
            time,
            opponent: resB.displayName,
            activePairId: resA.pair.id,
            isLive: m.status === 'in_progress',
          };
        } else if (resB.pair && playerInfo.pairIds.includes(resB.pair.id)) {
          nextPlayMatch = {
            label: m.label,
            courtName,
            time,
            opponent: resA.displayName,
            activePairId: resB.pair.id,
            isLive: m.status === 'in_progress',
          };
        }
      }

      const assignedRef =
        courtState.currentMatchId === m.id && courtState.activeRefName
          ? courtState.activeRefName
          : m.actualMainRef ?? refPlan[m.id] ?? null;

      if (!nextRefMatch && assignedRef === playerInfo.name) {
        nextRefMatch = {
          label: m.label,
          courtName: courtState.name,
          time,
        };
      }
    }

    return { nextPlayMatch, nextRefMatch, isInRefPool };
  }, [db, playerInfo]);

  // Keep screen cleaner on dedicated court referee scoring phones
  if (isRefereeKiosk && !myPlayer) {
    return null;
  }

  return (
    <>
      <div
        onPointerMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          e.currentTarget.style.setProperty('--mx', `${e.clientX - rect.left}px`);
          e.currentTarget.style.setProperty('--my', `${e.clientY - rect.top}px`);
        }}
        className="w-full min-h-[56px] liquid-glass-light liquid-specular rounded-card p-3 flex items-center gap-2.5 overflow-hidden"
      >
        <button
          type="button"
          onClick={openPlayerPicker}
          className="flex-1 min-w-0 text-left flex items-center gap-3 active:opacity-80 transition-opacity"
        >
          <div className="size-9 rounded-chip bg-surface-tint text-ink flex items-center justify-center shrink-0">
            <Pin className="w-4 h-4" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[13.5px] font-extrabold text-ink">Của tôi</span>
              {playerInfo && (
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-navy-950 text-white">
                  {playerInfo.name} · {playerInfo.pairIds.join(' & ')}
                </span>
              )}
            </div>

            {!playerInfo ? (
              <p className="text-[12px] text-ink-muted mt-0.5">
                Chạm để chọn tên của bạn — ghim lịch đánh &amp; lịch cầm máy
              </p>
            ) : (
              <div className="mt-1 flex flex-col gap-0.5 text-[12px] text-ink-muted">
                {summary?.nextPlayMatch ? (
                  <p className="truncate">
                    <span className="font-bold text-ink">
                      {summary.nextPlayMatch.isLive ? 'Đang đánh' : 'Sắp đánh'}
                      {playerInfo.pairIds.length > 1
                        ? ` (${summary.nextPlayMatch.activePairId})`
                        : ''}
                      :
                    </span>{' '}
                    {summary.nextPlayMatch.courtName} ({summary.nextPlayMatch.time}) gặp{' '}
                    {summary.nextPlayMatch.opponent}
                  </p>
                ) : (
                  <p>Đã hoàn thành các trận đã xác định lịch đấu.</p>
                )}
                {summary?.nextRefMatch ? (
                  <p className="truncate">
                    <span className="font-bold text-handoff-ink">Trọng tài:</span>{' '}
                    {summary.nextRefMatch.courtName} ({summary.nextRefMatch.time}) · Cầm máy bấm điểm
                  </p>
                ) : (
                  !summary?.isInRefPool && (
                    <p className="truncate text-live-ink font-semibold">
                      Không thuộc tổ trọng tài (chỉ thi đấu)
                    </p>
                  )
                )}
              </div>
            )}
          </div>
          {!playerInfo && <ChevronRight className="w-4 h-4 text-ink-muted shrink-0" />}
        </button>

        {playerInfo && (
          <button
            type="button"
            onClick={() => setOpenStory(true)}
            aria-label={`Xuất ảnh kỷ niệm cho ${playerInfo.name}`}
            className="min-h-[40px] px-2.5 py-1.5 rounded-chip bg-navy-950 text-gold text-[11.5px] font-extrabold inline-flex items-center gap-1.5 shrink-0 active:scale-95 transition-transform"
          >
            <Camera className="w-3.5 h-3.5" />
            <span>Ảnh</span>
          </button>
        )}
      </div>

      {playerInfo && (
        <StoryCardModal
          open={openStory}
          onClose={() => setOpenStory(false)}
          initialMode="solo"
          initialPlayerName={playerInfo.name}
          initialPairId={playerInfo.pairId}
        />
      )}
    </>
  );
};
