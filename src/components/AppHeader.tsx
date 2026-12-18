import React, { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { WifiOff } from 'lucide-react';
import { useTournament } from '../context/TournamentContext';
import { CourtGridIcon } from './ShuttleIcon';

export const AppHeader: React.FC = () => {
  const navigate = useNavigate();
  const { db, isDemoMode, isConnected } = useTournament();
  const [logoError, setLogoError] = useState(false);
  const tapTimesRef = useRef<number[]>([]);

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
      <div className="min-h-[64px] px-4 md:px-6 flex items-center gap-3">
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
          <span className="font-display font-extrabold text-[21px] leading-none text-white tracking-[0.4px] truncate">
            {db.tournament.title}
          </span>
          <span className="font-semibold text-[11px] leading-none text-ink-on-dark tracking-[0.4px] truncate">
            {db.tournament.subtitle}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {!isConnected && (
            <span
              role="status"
              title="Mất kết nối mạng — đang lưu tạm trên máy"
              className="inline-flex items-center gap-1 rounded-full bg-handoff/20 text-handoff px-2.5 py-1 text-[11px] font-bold"
            >
              <WifiOff className="w-3.5 h-3.5" />
              Ngoại tuyến
            </span>
          )}
          {isDemoMode && (
            <span className="rounded-chip bg-navy-700 text-ink-on-dark px-2 py-0.5 text-[10.5px] font-bold uppercase">
              Thử nghiệm
            </span>
          )}
          <div className="flex items-center gap-1.5 text-ink-on-dark">
            <CourtGridIcon className="w-[18px] h-[18px]" />
            <span className="font-display font-bold text-[15px] tracking-[0.5px]">2026</span>
          </div>
        </div>
      </div>
    </header>
  );
};
