import React, { useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ClipboardCheck, User, WifiOff } from 'lucide-react';
import { useTournament } from '../context/TournamentContext';
import { getPlayersFromPairs } from '../lib/seed';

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
  const tapTimesRef = useRef<number[]>([]);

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
    <header className="sticky top-0 z-30 pt-safe glass-header select-none">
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

          {/* Quick Player Identity / Referee Kiosk Chip */}
          <button
            type="button"
            onClick={openPlayerPicker}
            aria-label={
              myPlayer
                ? `Đang chọn ${myPlayer}${myPairId ? ` (${myPairId})` : ''} — chạm để đổi tên`
                : isRefereeKiosk
                ? 'Chế độ máy trọng tài — chạm để đổi'
                : 'Chọn tên của bạn'
            }
            className={`min-h-[36px] px-2.5 py-1 rounded-full border backdrop-blur-md shadow-[inset_0_1px_0_rgba(255,255,255,0.22)] text-[11.5px] font-extrabold inline-flex items-center gap-1.5 transition-colors max-w-[138px] sm:max-w-[180px] ${
              myPlayer
                ? 'bg-white/12 border-gold/65 text-white hover:bg-white/20'
                : isRefereeKiosk
                ? 'bg-handoff/20 border-handoff/55 text-handoff hover:bg-handoff/30'
                : 'bg-white/10 border-white/20 text-ink-on-dark hover:bg-white/20 hover:text-white'
            }`}
          >
            {myPlayer ? (
              <>
                <span className="size-1.5 rounded-full bg-gold shrink-0" />
                <span className="truncate">{myPlayer}</span>
                {myPairId && (
                  <span className="text-gold shrink-0 hidden sm:inline">
                    · {myPairId}
                  </span>
                )}
              </>
            ) : isRefereeKiosk ? (
              <>
                <ClipboardCheck className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Máy sân</span>
              </>
            ) : (
              <>
                <User className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Chọn tên</span>
              </>
            )}
          </button>
        </div>
      </div>
    </header>
  );
};
