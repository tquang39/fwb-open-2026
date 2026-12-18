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
    <div className="px-4 py-4 flex flex-col gap-3.5">
      {/* Top status bar */}
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-bold tracking-[0.8px] text-[#50647B] uppercase">
          {court.name.toUpperCase()} / LƯỢT 0{match.round}
        </span>
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 bg-[#FFEDCC] text-[#744100] px-2.5 py-1 rounded-[6px] text-[10px] font-black tracking-[0.5px]">
            <span className="size-[7px] rounded-full bg-[#F59E0B]" />
            CHỜ NHẬN MÁY
          </span>
          <button
            type="button"
            onClick={() => releaseCourt(courtId, deviceId)}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-[6px] bg-white border border-[#DCE5EF] text-[10.5px] font-bold text-[#50647B]"
          >
            <Unlock className="w-3 h-3" />
            Nhả máy
          </button>
        </div>
      </div>

      {/* Title */}
      <div>
        <h1 className="text-[24px] font-black text-[#0B1F3A] leading-tight">
          Bàn giao trọng tài
        </h1>
        <p className="text-[12.5px] text-[#50647B] mt-0.5">
          {match.label} · 1 ván chạm {rules.target} (cách 2, không giới hạn tối đa)
        </p>
      </div>

      {/* Giant Referee Panel (Single Fixed Referee) */}
      <div className="bg-[#0B1F3A] rounded-[16px] p-4 text-white shadow-sm">
        <div className="flex items-center justify-between mb-3">
          <span className="text-[10.5px] font-black tracking-[0.8px] text-[#C1D0E1] uppercase">
            TỔ TRỌNG TÀI CỐ ĐỊNH
          </span>
          <ShuttleIcon className="w-4 h-4 text-[#D4AF37]" />
        </div>

        <div className="bg-[#173453] rounded-[12px] px-3.5 py-3.5">
          <div className="text-[10px] font-black tracking-[0.8px] text-[#D4AF37] uppercase">
            TRỌNG TÀI BẤM MÁY
          </div>
          <div className="text-[28px] font-black text-white leading-tight mt-0.5 truncate">
            {mainRef}
          </div>
        </div>

        <button
          type="button"
          disabled={busy}
          onClick={() => setShowRefPicker((prev) => !prev)}
          className="mt-3 w-full py-2.5 rounded-[10px] bg-[#1C3B5F] hover:bg-[#203E5D] text-white text-[13px] font-extrabold inline-flex items-center justify-center gap-2 transition-colors"
        >
          <ArrowLeftRight className="w-4 h-4" />
          {showRefPicker ? 'Đóng danh sách đổi' : 'Đổi người bấm nhanh'}
        </button>

        {showRefPicker && (
          <div className="mt-3 pt-3 border-t border-[#1C3B5F] flex flex-col gap-2.5">
            <div>
              <div className="text-[10.5px] font-black tracking-[0.5px] text-[#9DF6BF] uppercase mb-1.5">
                Trong tổ trọng tài (đang rảnh)
              </div>
              {candidates.poolFree.length > 0 ? (
                <div className="grid grid-cols-2 gap-1.5">
                  {candidates.poolFree.map((name) => {
                    const active = name === court.activeRefName;
                    return (
                      <button
                        key={name}
                        type="button"
                        disabled={busy}
                        onClick={() => handleSelectRef(name)}
                        className={`px-2.5 py-2 rounded-[9px] text-left transition-colors ${
                          active
                            ? 'bg-[#D4AF37] text-[#0B1F3A]'
                            : 'bg-[#152E4A] text-white hover:bg-[#1C3B5F]'
                        }`}
                      >
                        <div className="text-[12.5px] font-extrabold truncate">{name}</div>
                        <div
                          className={`text-[10.5px] font-bold ${
                            active ? 'text-[#0B1F3A]/80' : 'text-[#C1D0E1]'
                          }`}
                        >
                          {refCounts[name] ?? 0} trận
                        </div>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="text-[11.5px] text-[#C1D0E1]">
                  Không còn thành viên tổ trọng tài nào rảnh ở lượt này.
                </div>
              )}
            </div>

            {candidates.backupFree.length > 0 && (
              <div>
                <div className="text-[10.5px] font-black tracking-[0.5px] text-[#C1D0E1] uppercase mb-1.5">
                  Dự phòng ngoài tổ (đang rảnh)
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {candidates.backupFree.map((name) => {
                    const active = name === court.activeRefName;
                    return (
                      <button
                        key={name}
                        type="button"
                        disabled={busy}
                        onClick={() => handleSelectRef(name)}
                        className={`px-2.5 py-1.5 rounded-[8px] text-[11.5px] font-bold ${
                          active
                            ? 'bg-[#D4AF37] text-[#0B1F3A]'
                            : 'bg-[#152E4A] text-[#DCE7F5] hover:bg-[#1C3B5F]'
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
          <span className="text-[14px] font-black text-[#0B1F3A]">Cặp thi đấu</span>
          <span className="text-[10.5px] font-bold tracking-[0.6px] text-[#50647B] uppercase">
            {match.round <= 5 ? 'VÒNG BẢNG' : 'VÒNG LOẠI & PHÂN HẠNG'}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div className="bg-white border border-[#DCE5EF] rounded-[12px] p-3">
            <div className="text-[10px] font-black tracking-[0.6px] text-[#50647B] uppercase">
              CẶP A · {resA.pair?.id ?? ''}
            </div>
            <div className="text-[14.5px] font-black text-[#0B1F3A] mt-1 leading-snug">
              <div>{resA.pair?.players[0] ?? resA.placeholder}</div>
              <div>{resA.pair?.players[1] ?? ''}</div>
            </div>
          </div>

          <div className="bg-white border border-[#DCE5EF] rounded-[12px] p-3">
            <div className="text-[10px] font-black tracking-[0.6px] text-[#50647B] uppercase">
              CẶP B · {resB.pair?.id ?? ''}
            </div>
            <div className="text-[14.5px] font-black text-[#0B1F3A] mt-1 leading-snug">
              <div>{resB.pair?.players[0] ?? resB.placeholder}</div>
              <div>{resB.pair?.players[1] ?? ''}</div>
            </div>
          </div>
        </div>
      </div>

      {/* Amber Note */}
      <div className="bg-[#FFF0D1] border border-[#F59E0B]/30 rounded-[11px] px-3.5 py-2.5 flex items-center gap-2.5 text-[12.5px] font-bold text-[#744100]">
        <Clock className="w-4 h-4 shrink-0" />
        <span>Nhận thiết bị chấm điểm tại {court.name}.</span>
      </div>

      {/* Primary CTA */}
      <button
        type="button"
        disabled={busy}
        onClick={() => setOpenServeModal(true)}
        className="w-full py-4 px-4 rounded-[13px] bg-[#0B1F3A] text-white font-black text-[15px] flex items-center justify-center gap-2 shadow-sm active:scale-[0.99] transition-transform"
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
