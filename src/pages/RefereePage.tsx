import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CheckCircle2, KeyRound, Lock, ShieldCheck } from 'lucide-react';
import type { CourtId } from '../types/tournament';
import { RefHandoffView } from '../components/RefHandoffView';
import { RefScoringView } from '../components/RefScoringView';
import { RefWaitingView } from '../components/RefWaitingView';
import { GlassButton } from '../components/liquid-glass';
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
      <div className="px-4 md:px-6 py-6 flex flex-col gap-4">
        <div className="bg-navy-950 text-white rounded-card p-5 text-center">
          <CheckCircle2 className="w-10 h-10 text-gold mx-auto mb-2.5" />
          <h2 className="font-display text-[26px] font-extrabold">{court.name} đã hoàn thành!</h2>
          <p className="text-[13px] text-ink-on-dark mt-1">
            Tất cả trận đấu trên {court.name} đã kết thúc. Mở tab Bảng &amp; Nhánh để xem bục trao giải.
          </p>
          <button
            type="button"
            onClick={() => releaseCourt(heldCourtId, deviceId)}
            className="mt-4 min-h-[44px] px-5 py-2.5 rounded-control bg-navy-700 text-white text-[13px] font-extrabold"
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
    <div className="px-4 md:px-6 py-4 flex flex-col gap-4">
      <div>
        <h1 className="font-display text-[30px] font-extrabold text-ink leading-none">
          Chế độ Trọng tài
        </h1>
        <p className="text-[12.5px] text-ink-muted mt-1">
          Khóa 1 sân = 1 điện thoại · Chọn sân và nhập mã 4 số để nhận máy chấm điểm.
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
              className={`min-h-[96px] p-3.5 rounded-card border text-left transition-colors ${
                active
                  ? 'bg-navy-950 border-navy-950 text-white'
                  : 'bg-surface border-border text-ink'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="font-display text-[20px] font-extrabold leading-none">
                  {c.name}
                </span>
                {locked ? (
                  <Lock className="w-4 h-4 text-handoff" />
                ) : (
                  <ShieldCheck
                    className={`w-4 h-4 ${active ? 'text-live' : 'text-ink-muted'}`}
                  />
                )}
              </div>
              <div
                className={`text-[11.5px] font-semibold mt-1.5 truncate ${
                  active ? 'text-ink-on-dark' : 'text-ink-muted'
                }`}
              >
                {match ? match.label : 'Đã xong tất cả trận'}
              </div>
              <div
                className={`mt-2 text-[11px] font-extrabold ${
                  locked
                    ? 'text-handoff'
                    : active
                    ? 'text-live-dark-ink'
                    : 'text-live-ink'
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
        <div className="bg-handoff-bg border border-handoff/40 rounded-card p-4 text-handoff-ink">
          <div className="flex items-center gap-2 font-extrabold text-[14px]">
            <Lock className="w-4 h-4 shrink-0" />
            <span>{targetCourt.name} đang được giữ bởi máy khác</span>
          </div>
          <p className="text-[12.5px] mt-1 leading-relaxed">
            Thiết bị giữ sân: <strong>{targetCourt.activeDeviceLabel || 'Máy trọng tài'}</strong>. Bạn chỉ có thể xem tỉ số trực tiếp ở tab <strong>Sân Live</strong>. Nếu máy kia hết pin, hãy bấm &quot;Nhả máy&quot; trên máy đó hoặc dùng <strong>Gỡ khóa máy</strong> trong trang Ban Tổ Chức.
          </p>
        </div>
      ) : (
        <form
          onSubmit={handleClaim}
          className="bg-surface border border-border rounded-card p-4 flex flex-col gap-3"
        >
          <div>
            <label
              htmlFor="court-code"
              className="block text-[11.5px] font-bold text-ink-muted mb-1.5"
            >
              Mã {targetCourt.name} (4 chữ số)
            </label>
            <div className="relative">
              <KeyRound className="w-4 h-4 text-ink-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="court-code"
                type="tel"
                inputMode="numeric"
                maxLength={6}
                value={codeInput}
                onChange={(e) => setCodeInput(e.target.value)}
                placeholder="Nhập mã 4 số..."
                className="w-full min-h-[48px] pl-10 pr-4 py-3 rounded-control bg-surface-subtle border border-border text-[18px] font-extrabold tracking-[4px] text-ink"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="device-label"
              className="block text-[11.5px] font-bold text-ink-muted mb-1.5"
            >
              Tên gợi nhớ máy (không bắt buộc)
            </label>
            <input
              id="device-label"
              type="text"
              value={labelInput}
              onChange={(e) => setLabelInput(e.target.value)}
              placeholder="VD: iPhone Sân 7"
              className="w-full min-h-[44px] px-3.5 py-2.5 rounded-control bg-surface-subtle border border-border text-[13.5px] font-semibold text-ink"
            />
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="rounded-chip bg-danger-bg text-danger px-3 py-2 text-[12px] font-bold"
            >
              {errorMsg}
            </div>
          )}

          <GlassButton
            type="submit"
            size="lg"
            material="tinted"
            disabled={submitting}
            className="w-full rounded-control bg-navy-950 text-white font-extrabold"
          >
            {submitting ? 'Đang kiểm tra...' : `Vào điều khiển ${targetCourt.name}`}
          </GlassButton>
        </form>
      )}
    </div>
  );
};
