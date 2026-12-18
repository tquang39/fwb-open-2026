import React, { useState } from 'react';
import { ArrowRight, ArrowLeftRight, Clock, Unlock } from 'lucide-react';
import type { CourtId, InitialServe } from '../types/tournament';
import { useTournament } from '../context/TournamentContext';
import { releaseCourt, setCourtRef, startMatch } from '../lib/courtActions';
import {
  computeRefCounts,
  getAvailableRefCandidates,
  resolveMatchRules,
  resolvePair,
} from '../lib/tournament';
import { ServeSetupModal } from './ServeSetupModal';
import { ShuttleIcon } from './ShuttleIcon';

export const RefHandoffView: React.FC<{ courtId: CourtId }> = ({ courtId }) => {
  const { db, deviceId } = useTournament();
  const [openServeModal, setOpenServeModal] = useState(false);
  const [showRefPicker, setShowRefPicker] = useState(false);
  const [busy, setBusy] = useState(false);

  const court = db.courts[courtId];
  const match = court.currentMatchId ? db.matches[court.currentMatchId] : null;
  if (!match) return null;

  const resA = resolvePair(match.pairASource, db);
  const resB = resolvePair(match.pairBSource, db);
  const rules = resolveMatchRules(match, db.tournament.lateMode);

  const mainRef = court.activeRefName || 'Chưa chọn trọng tài';
  const refCounts = computeRefCounts(db.matches);
  const candidates = getAvailableRefCandidates(match, db);

  const handleSelectRef = async (refName: string) => {
    setBusy(true);
    try {
      await setCourtRef(courtId, refName);
      setShowRefPicker(false);
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmStart = async (initialServe: InitialServe) => {
    setOpenServeModal(false);
    setBusy(true);
    try {
      await startMatch(courtId, match.id, initialServe);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="px-4 md:px-6 py-4 flex flex-col gap-3.5">
      {/* Top status bar */}
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11.5px] font-bold tracking-[0.5px] text-ink-muted uppercase">
          {court.name} · Lượt 0{match.round}
        </span>
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 bg-handoff-bg text-handoff-ink px-2.5 py-1.5 rounded-chip text-[11px] font-extrabold">
            <span className="size-2 rounded-full bg-handoff" />
            CHỜ TRỌNG TÀI
          </span>
          <button
            type="button"
            onClick={() => releaseCourt(courtId, deviceId)}
            className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-chip bg-surface border border-border text-[11.5px] font-bold text-ink-muted"
          >
            <Unlock className="w-3.5 h-3.5" />
            Nhả máy
          </button>
        </div>
      </div>

      {/* Title */}
      <div>
        <h1 className="font-display text-[30px] font-extrabold text-ink leading-none">
          Bàn giao trọng tài
        </h1>
        <p className="text-[12.5px] text-ink-muted mt-1">
          {match.label} · 1 ván chạm {rules.target} (cách 2, không giới hạn tối đa)
        </p>
      </div>

      {/* Giant Referee Panel (Single Fixed Referee) */}
      <div className="bg-navy-950 rounded-card p-4 text-white shadow-sm">
        <div className="flex items-center justify-between mb-3">
          <span className="text-[11px] font-bold text-ink-on-dark">
            Tổ trọng tài cố định
          </span>
          <ShuttleIcon className="w-4 h-4 text-gold" />
        </div>

        <div className="bg-navy-800 rounded-control px-3.5 py-3.5">
          <div className="text-[11px] font-bold text-gold uppercase">
            Trọng tài bấm máy
          </div>
          <div className="font-display text-[34px] font-extrabold text-white leading-tight mt-0.5 truncate">
            {mainRef}
          </div>
        </div>

        <button
          type="button"
          disabled={busy}
          onClick={() => setShowRefPicker((prev) => !prev)}
          aria-expanded={showRefPicker}
          className="mt-3 w-full min-h-[44px] py-2.5 rounded-control bg-navy-700 hover:bg-navy-600 text-white text-[13px] font-extrabold inline-flex items-center justify-center gap-2 transition-colors"
        >
          <ArrowLeftRight className="w-4 h-4" />
          {showRefPicker ? 'Đóng danh sách đổi' : 'Đổi người bấm nhanh'}
        </button>

        {showRefPicker && (
          <div className="mt-3 pt-3 border-t border-navy-700 flex flex-col gap-3">
            <div>
              <div className="text-[11px] font-extrabold text-live-dark-ink mb-2">
                Trong tổ trọng tài (đang rảnh)
              </div>
              {candidates.poolFree.length > 0 ? (
                <div className="grid grid-cols-2 gap-2">
                  {candidates.poolFree.map((name) => {
                    const active = name === court.activeRefName;
                    return (
                      <button
                        key={name}
                        type="button"
                        disabled={busy}
                        onClick={() => handleSelectRef(name)}
                        className={`min-h-[48px] px-3 py-2 rounded-chip text-left transition-colors ${
                          active
                            ? 'bg-gold text-navy-950'
                            : 'bg-navy-800 text-white hover:bg-navy-700'
                        }`}
                      >
                        <div className="text-[12.5px] font-extrabold truncate">{name}</div>
                        <div
                          className={`text-[11px] font-bold ${
                            active ? 'text-navy-950/80' : 'text-ink-on-dark'
                          }`}
                        >
                          {refCounts[name] ?? 0} trận
                        </div>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="text-[12px] text-ink-on-dark">
                  Không còn thành viên tổ trọng tài nào rảnh ở lượt này.
                </div>
              )}
            </div>

            {candidates.backupFree.length > 0 && (
              <div>
                <div className="text-[11px] font-extrabold text-ink-on-dark mb-2">
                  Dự phòng ngoài tổ (đang rảnh)
                </div>
                <div className="flex flex-wrap gap-2">
                  {candidates.backupFree.map((name) => {
                    const active = name === court.activeRefName;
                    return (
                      <button
                        key={name}
                        type="button"
                        disabled={busy}
                        onClick={() => handleSelectRef(name)}
                        className={`min-h-[40px] px-3 py-1.5 rounded-chip text-[12px] font-bold ${
                          active
                            ? 'bg-gold text-navy-950'
                            : 'bg-navy-800 text-ink-on-dark hover:bg-navy-700'
                        }`}
                      >
                        {name}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Players */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <span className="text-[14px] font-extrabold text-ink">Cặp thi đấu</span>
          <span className="text-[11px] font-bold text-ink-muted">
            {match.round <= 5 ? 'Vòng bảng' : 'Vòng loại & Phân hạng'}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div className="bg-surface border border-border rounded-control p-3">
            <div className="text-[11px] font-extrabold text-ink-muted">
              Cặp A {resA.pair?.id ? `· ${resA.pair.id}` : ''}
            </div>
            <div className="text-[14.5px] font-extrabold text-ink mt-1 leading-snug">
              <div>{resA.pair?.players[0] ?? resA.placeholder}</div>
              <div>{resA.pair?.players[1] ?? ''}</div>
            </div>
          </div>

          <div className="bg-surface border border-border rounded-control p-3">
            <div className="text-[11px] font-extrabold text-ink-muted">
              Cặp B {resB.pair?.id ? `· ${resB.pair.id}` : ''}
            </div>
            <div className="text-[14.5px] font-extrabold text-ink mt-1 leading-snug">
              <div>{resB.pair?.players[0] ?? resB.placeholder}</div>
              <div>{resB.pair?.players[1] ?? ''}</div>
            </div>
          </div>
        </div>
      </div>

      {/* Amber Note */}
      <div className="bg-handoff-bg border border-handoff/30 rounded-control px-3.5 py-2.5 flex items-center gap-2.5 text-[12.5px] font-bold text-handoff-ink">
        <Clock className="w-4 h-4 shrink-0" />
        <span>Nhận thiết bị chấm điểm tại {court.name}.</span>
      </div>

      {/* Primary CTA */}
      <button
        type="button"
        disabled={busy}
        onClick={() => setOpenServeModal(true)}
        className="w-full min-h-[52px] py-4 px-4 rounded-control bg-navy-950 text-white font-extrabold text-[15px] flex items-center justify-center gap-2 shadow-sm active:scale-[0.99] transition-transform"
      >
        <span className="truncate">{mainRef} đã nhận máy — Bắt đầu trận</span>
        <ArrowRight className="w-4 h-4 shrink-0" />
      </button>

      <ServeSetupModal
        open={openServeModal}
        setNumber={1}
        pairA={resA.pair}
        pairB={resB.pair}
        onClose={() => setOpenServeModal(false)}
        onConfirm={handleConfirmStart}
      />
    </div>
  );
};
