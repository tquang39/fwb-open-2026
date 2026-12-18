import React, { useMemo, useState } from 'react';
import { ChevronRight, Pin } from 'lucide-react';
import { useTournament } from '../context/TournamentContext';
import { getPlayersFromPairs } from '../lib/seed';
import { formatMatchTimeRange } from '../lib/time';
import { computeMatchRefPlan, resolvePair } from '../lib/tournament';
import { ModalSheet } from './ModalSheet';

export const MyScheduleCard: React.FC = () => {
  const { db, myPlayer, setMyPlayer } = useTournament();
  const [openPicker, setOpenPicker] = useState(false);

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
        if (resA.pair?.id === playerInfo.pairId) {
          nextPlayMatch = {
            label: m.label,
            courtName,
            time,
            opponent: resB.displayName,
            isLive: m.status === 'in_progress',
          };
        } else if (resB.pair?.id === playerInfo.pairId) {
          nextPlayMatch = {
            label: m.label,
            courtName,
            time,
            opponent: resA.displayName,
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

  return (
    <>
      <button
        type="button"
        onClick={() => setOpenPicker(true)}
        className="w-full min-h-[56px] text-left bg-surface border border-border rounded-card p-3 flex items-center gap-3 active:bg-surface-subtle transition-colors"
      >
        <div className="size-9 rounded-chip bg-surface-tint text-ink flex items-center justify-center shrink-0">
          <Pin className="w-4 h-4" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[13.5px] font-extrabold text-ink">Của tôi</span>
            {playerInfo && (
              <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-navy-950 text-white">
                {playerInfo.name} · {playerInfo.pairId}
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
                    {summary.nextPlayMatch.isLive ? 'Đang đánh' : 'Sắp đánh'}:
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
        <ChevronRight className="w-4 h-4 text-ink-muted shrink-0" />
      </button>

      <ModalSheet
        open={openPicker}
        onClose={() => setOpenPicker(false)}
        title="Chọn tên của bạn"
        subtitle="Lưu trên máy để ghim lịch thi đấu & lượt làm trọng tài"
      >
        <div className="grid grid-cols-2 gap-2">
          {playersList.map((p) => {
            const selected = p.name === myPlayer;
            return (
              <button
                key={p.name}
                type="button"
                onClick={() => {
                  setMyPlayer(selected ? null : p.name);
                  setOpenPicker(false);
                }}
                className={`min-h-[54px] p-3 rounded-control border text-left transition-colors ${
                  selected
                    ? 'bg-navy-950 border-navy-950 text-white'
                    : 'bg-surface-subtle border-border text-ink hover:bg-surface-tint'
                }`}
              >
                <div className="text-[13px] font-extrabold truncate">{p.name}</div>
                <div
                  className={`text-[11px] mt-0.5 truncate ${
                    selected ? 'text-ink-on-dark' : 'text-ink-muted'
                  }`}
                >
                  {p.pairId} · với {p.partner}
                </div>
              </button>
            );
          })}
        </div>

        {myPlayer && (
          <button
            type="button"
            onClick={() => {
              setMyPlayer(null);
              setOpenPicker(false);
            }}
            className="w-full min-h-[44px] mt-3 py-2.5 rounded-control border border-border text-[12.5px] font-bold text-ink-muted"
          >
            Bỏ ghim tên hiện tại
          </button>
        )}
      </ModalSheet>
    </>
  );
};
