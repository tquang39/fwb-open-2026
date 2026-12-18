import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ClipboardCheck, User, Volume2, VolumeX, WifiOff } from 'lucide-react';
import { useTournament } from '../context/TournamentContext';
import {
  isCelebrationSoundEnabled,
  setCelebrationSoundEnabled,
  subscribeCelebrationSound,
  unlockAudioNow,
} from '../lib/celebrationAudio';
import { getPlayersFromPairs } from '../lib/seed';
import { GlassButton } from './liquid-glass';

export const AppHeader: React.FC = () => {
  const navigate = useNavigate();
  const {
    db,
    isDemoMode,
    isConnected,
    myPlayer,
    isRefereeKiosk,
    openPlayerPicker,
  } = useTournament();
  const [logoError, setLogoError] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() =>
    isCelebrationSoundEnabled()
  );
  const tapTimesRef = useRef<number[]>([]);

  useEffect(() => {
    return subscribeCelebrationSound(setSoundEnabled);
  }, []);

  const handleToggleSound = () => {
    const next = !soundEnabled;
    setCelebrationSoundEnabled(next);
    setSoundEnabled(next);
    if (next) {
      unlockAudioNow();
    }
  };

  const myPairId = useMemo(
    () =>
      myPlayer
        ? getPlayersFromPairs(db.pairs).find((p) => p.name === myPlayer)?.pairId ?? null
        : null,
    [db.pairs, myPlayer]
  );

  const handleSecretTap = () => {
    const now = Date.now();
    tapTimesRef.current = [...tapTimesRef.current.filter((t) => now - t < 2500), now];
    if (tapTimesRef.current.length >= 5) {
      tapTimesRef.current = [];
      navigate('/admin');
    }
  };

  return (
    <header className="sticky top-0 z-30 pt-safe bg-navy-950 shadow-sm select-none">
      <div className="min-h-[64px] px-4 md:px-6 flex items-center gap-2.5 sm:gap-3">
        <button
          type="button"
          onClick={handleSecretTap}
          aria-label="Logo FWB Open 2026"
          className={`size-11 rounded-full flex items-center justify-center overflow-hidden shrink-0 bg-navy-950 active:scale-95 transition-transform ${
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
            <span className="font-display font-extrabold text-[15px] tracking-[0.4px] text-gold">
              FWB
            </span>
          )}
        </button>

        <div className="flex-1 min-w-0 flex flex-col gap-0.5">
          <span className="font-display font-extrabold text-[20px] sm:text-[21px] leading-none text-white tracking-[0.4px] truncate">
            {db.tournament.title}
          </span>
          <span className="font-semibold text-[10.5px] sm:text-[11px] leading-none text-ink-on-dark tracking-[0.4px] truncate">
            {db.tournament.subtitle}
          </span>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {!isConnected && (
            <span
              role="status"
              title="Mất kết nối mạng — đang lưu tạm trên máy"
              className="inline-flex items-center gap-1 rounded-full bg-handoff/20 text-handoff px-2 py-1 text-[10.5px] font-bold"
            >
              <WifiOff className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Ngoại tuyến</span>
            </span>
          )}
          {isDemoMode && (
            <span className="hidden sm:inline-flex rounded-chip bg-navy-700 text-ink-on-dark px-2 py-0.5 text-[10.5px] font-bold uppercase">
              Thử nghiệm
            </span>
          )}

          {!isRefereeKiosk && (
            <button
              type="button"
              onClick={handleToggleSound}
              aria-pressed={soundEnabled}
              aria-label={
                soundEnabled
                  ? 'Đang bật âm thanh chúc mừng — chạm để tắt'
                  : 'Đang tắt âm thanh chúc mừng — chạm để bật'
              }
              title={
                soundEnabled
                  ? 'Tắt âm thanh chúc mừng'
                  : 'Bật âm thanh chúc mừng'
              }
              className={`size-9 min-h-[36px] min-w-[36px] rounded-full border flex items-center justify-center shrink-0 transition-colors active:scale-95 ${
                soundEnabled
                  ? 'bg-white/10 border-white/18 text-gold'
                  : 'bg-white/5 border-white/12 text-white/45'
              }`}
            >
              {soundEnabled ? (
                <Volume2 className="w-4 h-4" />
              ) : (
                <VolumeX className="w-4 h-4" />
              )}
            </button>
          )}

          {/* Quick Player Identity / Referee Kiosk Glass Chip */}
          <GlassButton
            size="sm"
            material="clear"
            tint={0.28}
            onClick={openPlayerPicker}
            icon={
              myPlayer ? (
                <span className="size-2 rounded-full bg-gold inline-block" />
              ) : isRefereeKiosk ? (
                <ClipboardCheck className="text-handoff" />
              ) : (
                <User />
              )
            }
            iconPosition="start"
            aria-label={
              myPlayer
                ? `Đang chọn ${myPlayer}${myPairId ? ` (${myPairId})` : ''} — chạm để đổi tên`
                : isRefereeKiosk
                ? 'Chế độ máy trọng tài — chạm để đổi'
                : 'Chọn tên của bạn'
            }
            className="max-w-[118px] sm:max-w-[180px] !px-2.5 sm:!px-3 text-white border border-white/18 bg-white/10"
          >
            <span className="truncate">
              {myPlayer ? myPlayer : isRefereeKiosk ? 'Máy sân' : 'Chọn tên'}
            </span>
          </GlassButton>
        </div>
      </div>
    </header>
  );
};
