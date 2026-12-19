import React from 'react';
import { Clock, Unlock } from 'lucide-react';
import type { CourtId } from '../types/tournament';
import { useTournament } from '../context/TournamentContext';
import { releaseCourt } from '../lib/courtActions';
import { areDependenciesMet, resolvePair } from '../lib/tournament';

export const RefWaitingView: React.FC<{ courtId: CourtId }> = ({ courtId }) => {
  const { db, deviceId } = useTournament();
  const court = db.courts[courtId];
  const nextMatch = court.currentMatchId ? db.matches[court.currentMatchId] : null;
  const depInfo = nextMatch ? areDependenciesMet(nextMatch, db) : null;

  const isWaitingForSharedPlayer =
    nextMatch?.id === 'm15' &&
    Boolean(depInfo?.blockingMatchIds.includes('m14')) &&
    (depInfo?.blockingMatchIds.length ?? 0) === 1;

  return (
    <div className="px-4 md:px-6 py-5 flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11.5px] font-bold tracking-[0.5px] text-ink-muted uppercase">
          {court.name} · Trạng thái chờ
        </span>
        <button
          type="button"
          onClick={() => releaseCourt(courtId, deviceId)}
          className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-chip bg-surface border border-border text-[11.5px] font-bold text-ink-muted"
        >
          <Unlock className="w-3.5 h-3.5" />
          Nhả quyền máy
        </button>
      </div>

      <div className="liquid-glass-dark liquid-chromatic-rim text-white rounded-card p-5 text-center">
        <div className="size-12 rounded-full bg-navy-700 text-gold flex items-center justify-center mx-auto mb-3">
          <Clock className="w-6 h-6" />
        </div>

        <h2 className="font-display text-[24px] font-extrabold leading-tight">
          {isWaitingForSharedPlayer
            ? 'Chờ Lưu đánh xong Tranh Hạng 5–6'
            : 'Đang chờ sân kia hoàn thành'}
        </h2>

        <p className="text-[13px] text-ink-on-dark mt-1.5 leading-relaxed">
          {isWaitingForSharedPlayer
            ? 'Cả 2 cặp có chung VĐV cùng ở nhóm Hạng 5–8 nên sân này tự động chờ trận m14 kết thúc rồi mới gọi ra sân.'
            : 'Ngay khi các trận khóa phía dưới kết thúc, màn hình này sẽ tự động chuyển sang Bàn giao kèm tên cặp đấu và trọng tài mới.'}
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
                  className="bg-navy-800 rounded-control p-3 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-[11px] font-bold text-live-dark-ink">
                      {db.courts[String(m.court) as '1' | '2'].name} · {m.label}
                    </div>
                    <div className="text-[12.5px] font-extrabold text-white truncate mt-0.5">
                      {resA.displayName} gặp {resB.displayName}
                    </div>
                  </div>
                  <span className="shrink-0 px-2.5 py-1 rounded-chip bg-navy-700 text-white font-display text-[17px] font-extrabold tabular-nums">
                    {currentSet.a}–{currentSet.b}
                  </span>
                </div>
              );
            })}
          </div>
        )}

        {depInfo && depInfo.unresolvedTieGroups.length > 0 && (
          <div className="mt-3 rounded-control bg-danger-bg text-danger p-3 text-[12px] font-bold">
            Bảng {depInfo.unresolvedTieGroups.join(', ')} đang hòa sạch mọi chỉ số — chờ chủ giải chốt thứ hạng trên trang Ban Tổ Chức.
          </div>
        )}
      </div>

      {nextMatch && (
        <div className="bg-surface border border-border rounded-card p-3.5 text-[12.5px] text-ink-muted">
          <div className="font-extrabold text-ink text-[13px]">
            Trận kế tiếp trên {court.name}:
          </div>
          <div className="mt-0.5">{nextMatch.label}</div>
        </div>
      )}
    </div>
  );
};
