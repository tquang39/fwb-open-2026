import React from 'react';
import { Clock, Coffee, Unlock } from 'lucide-react';
import type { CourtId } from '../types/tournament';
import { useTournament } from '../context/TournamentContext';
import { releaseCourt } from '../lib/courtActions';
import { areDependenciesMet, resolvePair } from '../lib/tournament';

export const RefWaitingView: React.FC<{ courtId: CourtId }> = ({ courtId }) => {
  const { db, deviceId } = useTournament();
  const court = db.courts[courtId];
  const nextMatch = court.currentMatchId ? db.matches[court.currentMatchId] : null;
  const depInfo = nextMatch ? areDependenciesMet(nextMatch, db) : null;

  const isRound5RestOnCourt2 =
    courtId === '2' &&
    nextMatch?.id === 'm12' &&
    depInfo?.blockingMatchIds.includes('m9');

  return (
    <div className="px-4 py-5 flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-bold tracking-[0.8px] text-[#50647B] uppercase">
          {court.name.toUpperCase()} · TRẠNG THÁI CHỜ
        </span>
        <button
          type="button"
          onClick={() => releaseCourt(courtId, deviceId)}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[7px] bg-white border border-[#DCE5EF] text-[11px] font-bold text-[#50647B]"
        >
          <Unlock className="w-3.5 h-3.5" />
          Nhả quyền máy
        </button>
      </div>

      <div className="bg-[#0B1F3A] text-white rounded-[16px] p-5 text-center">
        <div className="size-12 rounded-full bg-[#1C3B5F] text-[#D4AF37] flex items-center justify-center mx-auto mb-3">
          {isRound5RestOnCourt2 ? (
            <Coffee className="w-6 h-6" />
          ) : (
            <Clock className="w-6 h-6" />
          )}
        </div>

        <h2 className="text-[19px] font-black">
          {isRound5RestOnCourt2
            ? `${db.courts['2'].name} nghỉ Lượt 5 (12 phút)`
            : 'Đang chờ sân kia hoàn thành'}
        </h2>

        <p className="text-[13px] text-[#C1D0E1] mt-1.5 leading-relaxed">
          {isRound5RestOnCourt2
            ? `${db.courts['2'].name} nghỉ Lượt 5 — Chờ trận cuối Bảng A (m9) ở ${db.courts['1'].name} hoàn thành để chốt 2 bảng và mở ngay Bán kết 1 & Trận Phân Hạng.`
            : 'Ngay khi các trận khóa phía dưới kết thúc, màn hình này sẽ tự động chuyển sang BÀN GIAO (HANDOFF) kèm tên cặp đấu và trọng tài mới.'}
        </p>

        {depInfo && depInfo.blockingMatchIds.length > 0 && (
          <div className="mt-4 flex flex-col gap-2 text-left">
            {depInfo.blockingMatchIds.map((mId) => {
              const m = db.matches[mId];
              if (!m) return null;
              const resA = resolvePair(m.pairASource, db);
              const resB = resolvePair(m.pairBSource, db);
              const currentSet = m.sets[m.currentSetIndex] ?? m.sets[0];
              return (
                <div
                  key={mId}
                  className="bg-[#152E4A] rounded-[11px] p-3 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-[10.5px] font-bold text-[#9DF6BF] uppercase">
                      {db.courts[String(m.court) as '1' | '2'].name} · {m.label}
                    </div>
                    <div className="text-[12.5px] font-extrabold text-white truncate mt-0.5">
                      {resA.displayName} vs {resB.displayName}
                    </div>
                  </div>
                  <span className="shrink-0 px-2.5 py-1 rounded-[7px] bg-[#1C3B5F] text-white text-[12px] font-black tabular-nums">
                    {currentSet.a}–{currentSet.b}
                  </span>
                </div>
              );
            })}
          </div>
        )}

        {depInfo && depInfo.unresolvedTieGroups.length > 0 && (
          <div className="mt-3 rounded-[10px] bg-[#FBE9E8] text-[#8F2826] p-3 text-[12px] font-bold">
            Bảng {depInfo.unresolvedTieGroups.join(', ')} đang hòa sạch mọi chỉ số — chờ chủ giải chốt thứ hạng trên /admin.
          </div>
        )}
      </div>

      {nextMatch && (
        <div className="bg-white border border-[#DCE5EF] rounded-[13px] p-3.5 text-[12.5px] text-[#50647B]">
          <div className="font-black text-[#0B1F3A] text-[13px]">
            Trận kế tiếp trên {court.name}:
          </div>
          <div className="mt-0.5">{nextMatch.label}</div>
        </div>
      )}
    </div>
  );
};
