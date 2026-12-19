import React, { useMemo, useState } from 'react';
import { Check, ClipboardCheck, Eye, Sparkles } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useTournament } from '../context/TournamentContext';
import { getPlayersFromPairs } from '../lib/seed';
import { ModalSheet } from './ModalSheet';

export const PlayerIdentityModal: React.FC = () => {
  const {
    db,
    loading,
    myPlayer,
    setMyPlayer,
    deviceMode,
    setDeviceMode,
    heldCourtId,
    isRefereeKiosk,
    playerPickerOpen,
    closePlayerPicker,
  } = useTournament();

  const location = useLocation();
  const navigate = useNavigate();
  const [logoError, setLogoError] = useState(false);

  const isExemptRoute =
    location.pathname.startsWith('/admin') || location.pathname.startsWith('/referee');

  const isAutoOnboarding =
    !loading &&
    !isExemptRoute &&
    heldCourtId === null &&
    deviceMode === 'unset' &&
    !myPlayer;

  const open = playerPickerOpen || isAutoOnboarding;

  const playersByGroup = useMemo(() => {
    const all = getPlayersFromPairs(db.pairs);
    return {
      A: all.filter((p) => p.group === 'A'),
      B: all.filter((p) => p.group === 'B'),
    };
  }, [db.pairs]);

  const refPoolSet = useMemo(
    () => new Set(db.tournament.refereePool ?? []),
    [db.tournament.refereePool]
  );

  const handleClose = () => {
    if (isAutoOnboarding) {
      setDeviceMode('spectator');
    }
    closePlayerPicker();
  };

  const handleSelectPlayer = (name: string) => {
    if (myPlayer === name) {
      setMyPlayer(null);
    } else {
      setMyPlayer(name);
    }
    closePlayerPicker();
  };

  const handleRefereeKiosk = () => {
    setDeviceMode('referee_kiosk');
    closePlayerPicker();
    if (!location.pathname.startsWith('/referee')) {
      navigate('/referee');
    }
  };

  const handleSpectator = () => {
    setDeviceMode('spectator');
    closePlayerPicker();
  };

  const renderGroupGrid = (groupLabel: string, list: typeof playersByGroup.A) => (
    <div>
      <div className="flex items-center justify-between mb-1.5 px-0.5">
        <span className="text-[11px] font-extrabold uppercase tracking-[0.5px] text-ink-muted">
          {groupLabel}
        </span>
        <span className="text-[11px] font-semibold text-ink-muted">{list.length} VĐV</span>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {list.map((p) => {
          const selected = p.name === myPlayer;
          const isRef = refPoolSet.has(p.name);
          return (
            <button
              key={p.name}
              type="button"
              onClick={() => handleSelectPlayer(p.name)}
              className={`min-h-[58px] p-2.5 rounded-control border text-left transition-colors ${
                selected
                  ? 'bg-navy-950 border-navy-950 text-white shadow-xs'
                  : 'bg-surface-subtle border-border text-ink hover:bg-surface-tint'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-[13px] font-extrabold truncate">{p.name}</span>
                {selected ? (
                  <Check className="w-3.5 h-3.5 text-gold shrink-0" />
                ) : (
                  isRef && (
                    <span className="shrink-0 px-1.5 py-0.5 rounded text-[9.5px] font-extrabold bg-handoff-bg text-handoff-ink leading-none">
                      Trọng tài
                    </span>
                  )
                )}
              </div>
              <div
                className={`text-[11px] mt-0.5 truncate ${
                  selected ? 'text-ink-on-dark' : 'text-ink-muted'
                }`}
              >
                {p.pairIds.length > 1
                  ? `${p.pairIds.join(' & ')} · với ${p.partner}`
                  : `${p.pairId} · với ${p.partner}`}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <ModalSheet
      open={open}
      onClose={handleClose}
      maxWidthClass="max-w-[500px]"
      eyebrow={isAutoOnboarding ? db.tournament.subtitle : 'Cá nhân hóa lịch đấu'}
      title={isAutoOnboarding ? `Chào mừng đến ${db.tournament.title}` : 'Chọn tên của bạn'}
      subtitle={
        isAutoOnboarding
          ? 'Chọn tên của bạn 1 lần để ghim lịch đánh & lượt cầm máy'
          : 'Lưu trên thiết bị này — không cần đăng nhập'
      }
    >
      {isAutoOnboarding && (
        <div className="mb-3.5 rounded-control bg-navy-950 text-white px-3 py-2.5 flex items-center gap-3">
          <div
            className={`size-10 rounded-full overflow-hidden shrink-0 bg-navy-900 flex items-center justify-center ${
              logoError ? 'border border-gold' : ''
            }`}
          >
            {!logoError ? (
              <img
                src="/logo-fwb.png"
                alt="FWB"
                className="size-full object-cover"
                onError={() => setLogoError(true)}
              />
            ) : (
              <span className="font-display font-extrabold text-[13px] text-gold">FWB</span>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[12.5px] font-extrabold text-gold truncate flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              {db.tournament.slogan}
            </div>
            <div className="text-[11px] text-ink-on-dark leading-snug mt-0.5">
              Nếu bạn cầm máy chấm điểm ở sân, hãy chọn nút{' '}
              <strong className="text-white">Máy trọng tài</strong> bên dưới.
            </div>
          </div>
        </div>
      )}

      <div className="flex flex-col gap-3">
        {renderGroupGrid('Bảng A', playersByGroup.A)}
        {renderGroupGrid('Bảng B', playersByGroup.B)}
      </div>

      {/* Bottom escape actions */}
      <div className="mt-4 pt-3 border-t border-border flex flex-col gap-2">
        <button
          type="button"
          onClick={handleRefereeKiosk}
          className={`w-full min-h-[46px] px-3.5 py-2.5 rounded-control border flex items-center justify-center gap-2 text-[12.5px] font-extrabold transition-colors ${
            isRefereeKiosk
              ? 'bg-handoff-bg border-handoff text-handoff-ink'
              : 'bg-surface-tint border-border text-ink hover:bg-navy-950 hover:text-white hover:border-navy-950'
          }`}
        >
          <ClipboardCheck className="w-4 h-4 shrink-0" />
          <span>
            Đây là máy trọng tài ({db.courts['1'].name} / {db.courts['2'].name})
          </span>
        </button>

        {isRefereeKiosk && (
          <p className="text-[11px] text-center text-handoff-ink font-semibold">
            Thiết bị đang ở chế độ Máy trọng tài (sẽ không hỏi chọn tên khi mở lại).
          </p>
        )}

        <button
          type="button"
          onClick={handleSpectator}
          className="w-full min-h-[42px] px-3 py-2 rounded-control border border-border text-[12px] font-bold text-ink-muted hover:bg-surface-subtle flex items-center justify-center gap-1.5"
        >
          <Eye className="w-3.5 h-3.5 shrink-0" />
          <span>{myPlayer ? 'Bỏ ghim tên · Chỉ xem trực tiếp' : 'Chỉ xem trực tiếp (Bỏ qua)'}</span>
        </button>
      </div>
    </ModalSheet>
  );
};
