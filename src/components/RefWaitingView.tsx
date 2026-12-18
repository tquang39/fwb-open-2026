import React, { useState } from 'react';
import { Clock, Sparkles, Unlock, Zap } from 'lucide-react';
import type { CourtId } from '../types/tournament';
import { useTournament } from '../context/TournamentContext';
import { promoteMatchToRound5Court2, releaseCourt } from '../lib/courtActions';
import {
  areDependenciesMet,
  computeRound5Court2Plan,
  formatPairPlayers,
  resolvePair,
} from '../lib/tournament';
import { GlassButton } from './liquid-glass';

export const RefWaitingView: React.FC<{ courtId: CourtId }> = ({ courtId }) => {
  const { db, deviceId } = useTournament();
  const [promoting, setPromoting] = useState(false);
  const court = db.courts[courtId];
  const nextMatch = court.currentMatchId ? db.matches[court.currentMatchId] : null;
  const depInfo = nextMatch ? areDependenciesMet(nextMatch, db) : null;
  const round5Plan = computeRound5Court2Plan(db);

  const isRound5RestOnCourt2 =
    courtId === '2' &&
    nextMatch?.id === 'm12' &&
    depInfo?.blockingMatchIds.includes('m9');

  const canPromote =
    isRound5RestOnCourt2 &&
    (round5Plan.mode === 'ready_promote_m12' || round5Plan.mode === 'ready_promote_m10') &&
    Boolean(round5Plan.candidateMatchId);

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
          {canPromote ? (
            <Zap className="w-6 h-6" />
          ) : isRound5RestOnCourt2 ? (
            <Sparkles className="w-6 h-6" />
          ) : (
            <Clock className="w-6 h-6" />
          )}
        </div>

        <h2 className="font-display text-[24px] font-extrabold leading-tight">
          {canPromote
            ? round5Plan.headline
            : isRound5RestOnCourt2
            ? `${db.courts['2'].name} mở giao lưu 12 phút (Lượt 5)`
            : 'Đang chờ sân kia hoàn thành'}
        </h2>

        <p className="text-[13px] text-ink-on-dark mt-1.5 leading-relaxed">
          {isRound5RestOnCourt2
            ? round5Plan.reason
            : 'Ngay khi các trận khóa phía dưới kết thúc, màn hình này sẽ tự động chuyển sang Bàn giao kèm tên cặp đấu và trọng tài mới.'}
        </p>

        {canPromote && round5Plan.candidateMatchId && (
          <div className="mt-4">
            <GlassButton
              size="md"
              material="tinted"
              disabled={promoting}
              onClick={async () => {
                if (!round5Plan.candidateMatchId) return;
                setPromoting(true);
                try {
                  await promoteMatchToRound5Court2(round5Plan.candidateMatchId);
                } finally {
                  setPromoting(false);
                }
              }}
              className="w-full rounded-control bg-live text-navy-950 font-extrabold"
            >
              Đẩy lên {court.name} đánh ngay
            </GlassButton>
          </div>
        )}

        {isRound5RestOnCourt2 &&
          !canPromote &&
          round5Plan.suggestedOpenPlayPairs.length >= 2 && (
            <div className="mt-4 rounded-control bg-navy-800/90 border border-gold/30 p-3 text-left">
              <div className="text-[11px] font-extrabold uppercase text-gold">
                Gợi ý đánh giao lưu (không tính điểm)
              </div>
              <div className="text-[13px] font-extrabold text-white mt-1">
                {formatPairPlayers(round5Plan.suggestedOpenPlayPairs[0])}{' '}
                <span className="text-ink-on-dark font-semibold">gặp</span>{' '}
                {formatPairPlayers(round5Plan.suggestedOpenPlayPairs[1])}
              </div>
            </div>
          )}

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
