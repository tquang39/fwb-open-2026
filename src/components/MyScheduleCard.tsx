import React, { useMemo, useState } from 'react';
import { ChevronRight, Pin, X } from 'lucide-react';
import { useTournament } from '../context/TournamentContext';
import { getPlayersFromPairs } from '../lib/seed';
import { formatMatchTimeRange } from '../lib/time';
import { computeMatchRefPlan, resolvePair } from '../lib/tournament';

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
        className="w-full text-left bg-white border border-[#DCE5EF] rounded-[13px] p-3 flex items-center gap-3 active:bg-[#F8FAFC] transition-colors"
      >
        <div className="size-[34px] rounded-[9px] bg-[#E9F0F8] text-[#0B1F3A] flex items-center justify-center shrink-0">
          <Pin className="w-4 h-4" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-[13px] font-extrabold text-[#0B1F3A]">Của tôi</span>
            {playerInfo && (
              <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#0B1F3A] text-white">
                {playerInfo.name} · {playerInfo.pairId}
              </span>
            )}
          </div>

          {!playerInfo ? (
            <p className="text-[12px] text-[#50647B] mt-0.5">
              Chạm để chọn tên của bạn — ghim lịch đánh &amp; lịch cầm còi
            </p>
          ) : (
            <div className="mt-1 flex flex-col gap-0.5 text-[11.5px] text-[#50647B]">
              {summary?.nextPlayMatch ? (
                <p className="truncate">
                  <span className="font-bold text-[#0B1F3A]">
                    {summary.nextPlayMatch.isLive ? 'Đang đánh' : 'Sắp đánh'}:
                  </span>{' '}
                  {summary.nextPlayMatch.courtName} ({summary.nextPlayMatch.time}) vs{' '}
                  {summary.nextPlayMatch.opponent}
                </p>
              ) : (
                <p>Đã hoàn thành các trận đã xác định lịch đấu.</p>
              )}
              {summary?.nextRefMatch ? (
                <p className="truncate">
                  <span className="font-bold text-[#714100]">Trọng tài:</span>{' '}
                  {summary.nextRefMatch.courtName} ({summary.nextRefMatch.time}) · Cầm máy bấm điểm
                </p>
              ) : (
                !summary?.isInRefPool && (
                  <p className="truncate text-[#216646] font-semibold">
                    Không thuộc tổ trọng tài (chỉ thi đấu)
                  </p>
                )
              )}
            </div>
          )}
        </div>
        <ChevronRight className="w-4 h-4 text-[#50647B] shrink-0" />
      </button>

      {openPicker && (
        <div
          className="fixed inset-0 z-50 bg-[#0B1F3A]/60 backdrop-blur-[2px] flex items-end justify-center"
          onClick={() => setOpenPicker(false)}
        >
          <div
            className="w-full max-w-[430px] bg-white rounded-t-[20px] p-4 pb-6 max-h-[82vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="text-[16px] font-black text-[#0B1F3A]">Chọn tên của bạn</h3>
                <p className="text-[12px] text-[#50647B]">
                  Lưu trên máy để ghim lịch thi đấu &amp; lượt làm trọng tài
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpenPicker(false)}
                className="size-8 rounded-full bg-[#F0F4F8] flex items-center justify-center text-[#0B1F3A]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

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
                    className={`p-3 rounded-[11px] border text-left transition-colors ${
                      selected
                        ? 'bg-[#0B1F3A] border-[#0B1F3A] text-white'
                        : 'bg-[#F8FAFC] border-[#DCE5EF] text-[#0B1F3A] hover:bg-[#E9F0F8]'
                    }`}
                  >
                    <div className="text-[13px] font-extrabold truncate">{p.name}</div>
                    <div
                      className={`text-[11px] mt-0.5 truncate ${
                        selected ? 'text-[#C1D0E1]' : 'text-[#50647B]'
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
                className="w-full mt-3 py-2.5 rounded-[10px] border border-[#DCE5EF] text-[12.5px] font-bold text-[#50647B]"
              >
                Bỏ ghim tên hiện tại
              </button>
            )}
          </div>
        </div>
      )}
    </>
  );
};
