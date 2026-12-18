import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CheckCircle2, KeyRound, Lock, ShieldCheck } from 'lucide-react';
import type { CourtId } from '../types/tournament';
import { RefHandoffView } from '../components/RefHandoffView';
import { RefScoringView } from '../components/RefScoringView';
import { RefWaitingView } from '../components/RefWaitingView';
import { useTournament } from '../context/TournamentContext';
import { claimCourt, releaseCourt } from '../lib/courtActions';
import { getDeviceLabel, setDeviceLabel as saveDeviceLabel } from '../lib/device';

export const RefereePage: React.FC = () => {
  const { db, deviceId, heldCourtId } = useTournament();
  const [searchParams] = useSearchParams();
  const initialCourt = searchParams.get('court') === '2' ? '2' : '1';

  const [selectedCourt, setSelectedCourt] = useState<CourtId>(initialCourt);
  const [codeInput, setCodeInput] = useState('');
  const [labelInput, setLabelInput] = useState(() => getDeviceLabel());
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const q = searchParams.get('court');
    if (q === '1' || q === '2') {
      setSelectedCourt(q);
    }
  }, [searchParams]);

  // If this device already holds a court, render that court's active screen state
  if (heldCourtId) {
    const court = db.courts[heldCourtId];
    if (court.screenState === 'handoff') {
      return <RefHandoffView courtId={heldCourtId} />;
    }
    if (court.screenState === 'in_progress') {
      return <RefScoringView courtId={heldCourtId} />;
    }
    if (court.screenState === 'waiting') {
      return <RefWaitingView courtId={heldCourtId} />;
    }
    return (
      <div className="px-4 py-6 flex flex-col gap-4">
        <div className="bg-[#0B1F3A] text-white rounded-[16px] p-5 text-center">
          <CheckCircle2 className="w-10 h-10 text-[#D4AF37] mx-auto mb-2.5" />
          <h2 className="text-[20px] font-black">{court.name} đã hoàn thành!</h2>
          <p className="text-[13px] text-[#C1D0E1] mt-1">
            Tất cả trận đấu trên {court.name} đã kết thúc. Mở tab Bảng &amp; Nhánh để xem bục trao giải.
          </p>
          <button
            type="button"
            onClick={() => releaseCourt(heldCourtId, deviceId)}
            className="mt-4 px-4 py-2.5 rounded-[10px] bg-[#1C3B5F] text-white text-[13px] font-extrabold"
          >
            Nhả quyền máy
          </button>
        </div>
      </div>
    );
  }

  const handleClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!codeInput.trim()) {
      setErrorMsg('Vui lòng nhập mã sân 4 số.');
      return;
    }
    setSubmitting(true);
    try {
      saveDeviceLabel(labelInput);
      const res = await claimCourt(selectedCourt, codeInput, deviceId, labelInput);
      if (!res.ok) {
        setErrorMsg(res.message);
      } else {
        setCodeInput('');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const targetCourt = db.courts[selectedCourt];
  const isLockedByOther =
    Boolean(targetCourt.activeDeviceId) && targetCourt.activeDeviceId !== deviceId;

  return (
    <div className="px-4 py-4 flex flex-col gap-4">
      <div>
        <div className="text-[10.5px] font-bold tracking-[0.8px] text-[#50647B] uppercase">
          KHÓA 1 SÂN = 1 ĐIỆN THOẠI
        </div>
        <h1 className="text-[24px] font-black text-[#0B1F3A] mt-0.5">Chế độ Trọng tài</h1>
        <p className="text-[12.5px] text-[#50647B] mt-0.5">
          Chọn sân và nhập mã 4 số để nhận máy chấm điểm trực tiếp.
        </p>
      </div>

      {/* Court Picker */}
      <div className="grid grid-cols-2 gap-2.5">
        {(['1', '2'] as CourtId[]).map((id) => {
          const c = db.courts[id];
          const active = selectedCourt === id;
          const locked = Boolean(c.activeDeviceId) && c.activeDeviceId !== deviceId;
          const match = c.currentMatchId ? db.matches[c.currentMatchId] : null;
          return (
            <button
              key={id}
              type="button"
              onClick={() => {
                setSelectedCourt(id);
                setErrorMsg(null);
              }}
              className={`p-3.5 rounded-[13px] border text-left transition-colors ${
                active
                  ? 'bg-[#0B1F3A] border-[#0B1F3A] text-white'
                  : 'bg-white border-[#DCE5EF] text-[#0B1F3A]'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-[16px] font-black">{c.name}</span>
                {locked ? (
                  <Lock className="w-4 h-4 text-[#F59E0B]" />
                ) : (
                  <ShieldCheck
                    className={`w-4 h-4 ${active ? 'text-[#22C55E]' : 'text-[#50647B]'}`}
                  />
                )}
              </div>
              <div
                className={`text-[11px] font-semibold mt-1 truncate ${
                  active ? 'text-[#C1D0E1]' : 'text-[#50647B]'
                }`}
              >
                {match ? match.label : 'Đã xong tất cả trận'}
              </div>
              <div
                className={`mt-2 text-[10.5px] font-extrabold ${
                  locked
                    ? 'text-[#F59E0B]'
                    : active
                    ? 'text-[#9DF6BF]'
                    : 'text-[#216646]'
                }`}
              >
                {locked
                  ? `Đang khóa (${c.activeDeviceLabel || 'Máy khác'})`
                  : 'Sẵn sàng nhận máy'}
              </div>
            </button>
          );
        })}
      </div>

      {/* Read-only notice if locked by other */}
      {isLockedByOther ? (
        <div className="bg-[#FFEDCC] border border-[#F59E0B]/40 rounded-[13px] p-4 text-[#714100]">
          <div className="flex items-center gap-2 font-black text-[14px]">
            <Lock className="w-4 h-4 shrink-0" />
            <span>{targetCourt.name} đang được giữ bởi máy khác</span>
          </div>
          <p className="text-[12.5px] mt-1 leading-relaxed">
            Thiết bị giữ sân: <strong>{targetCourt.activeDeviceLabel || 'Máy trọng tài'}</strong>. Bạn chỉ có thể xem tỉ số trực tiếp ở tab <strong>Sân Live</strong>. Nếu máy kia hết pin, hãy bấm &quot;Nhả máy&quot; trên máy đó hoặc dùng <strong>Force Unlock</strong> trong <code>/admin</code>.
          </p>
        </div>
      ) : (
        <form
          onSubmit={handleClaim}
          className="bg-white border border-[#DCE5EF] rounded-[14px] p-4 flex flex-col gap-3"
        >
          <div>
            <label
              htmlFor="court-code"
              className="block text-[11.5px] font-black uppercase tracking-[0.5px] text-[#50647B] mb-1.5"
            >
              Mã {targetCourt.name} (4 chữ số)
            </label>
            <div className="relative">
              <KeyRound className="w-4 h-4 text-[#50647B] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="court-code"
                type="tel"
                inputMode="numeric"
                maxLength={6}
                value={codeInput}
                onChange={(e) => setCodeInput(e.target.value)}
                placeholder="Nhập mã 4 số..."
                className="w-full pl-10 pr-4 py-3 rounded-[10px] bg-[#F5F8FB] border border-[#DCE5EF] text-[18px] font-black tracking-[4px] text-[#0B1F3A] focus:outline-none focus:border-[#0B1F3A]"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="device-label"
              className="block text-[11.5px] font-black uppercase tracking-[0.5px] text-[#50647B] mb-1.5"
            >
              Tên gợi nhớ máy (không bắt buộc)
            </label>
            <input
              id="device-label"
              type="text"
              value={labelInput}
              onChange={(e) => setLabelInput(e.target.value)}
              placeholder="VD: iPhone Sân 1"
              className="w-full px-3.5 py-2.5 rounded-[10px] bg-[#F5F8FB] border border-[#DCE5EF] text-[13.5px] font-semibold text-[#0B1F3A] focus:outline-none focus:border-[#0B1F3A]"
            />
          </div>

          {errorMsg && (
            <div className="rounded-[9px] bg-[#FBE9E8] text-[#8F2826] px-3 py-2 text-[12px] font-bold">
              {errorMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3.5 rounded-[11px] bg-[#0B1F3A] text-white font-black text-[14.5px] active:scale-[0.99] transition-transform disabled:opacity-50"
          >
            {submitting ? 'Đang kiểm tra...' : `Vào điều khiển ${targetCourt.name}`}
          </button>
        </form>
      )}
    </div>
  );
};
