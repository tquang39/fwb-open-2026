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
    <header className="sticky top-0 z-30 h-[64px] bg-[#0B1F3A] px-5 flex items-center gap-3 select-none shadow-sm">
      <button
        type="button"
        onClick={handleSecretTap}
        aria-label="FWB Open 2026 Logo"
        className={`size-[40px] rounded-full flex items-center justify-center overflow-hidden shrink-0 bg-[#0B1F3A] active:scale-95 transition-transform ${
          logoError ? 'border border-[#D4AF37]' : ''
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
          <span className="font-black text-[11px] tracking-[0.15px] text-[#D4AF37]">FWB</span>
        )}
      </button>

      <div className="flex-1 min-w-0 flex flex-col gap-[3px]">
        <span className="font-black text-[16px] leading-none text-white tracking-[0.2px] truncate">
          {db.tournament.title}
        </span>
        <span className="font-bold text-[8.5px] leading-none text-[#C1D0E1] tracking-[0.85px] uppercase truncate">
          {db.tournament.subtitle}
        </span>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {!isConnected && (
          <span
            title="Mất kết nối mạng — đang lưu tạm trên máy"
            className="inline-flex items-center gap-1 rounded-full bg-[#F59E0B]/20 text-[#F59E0B] px-2 py-0.5 text-[10px] font-bold"
          >
            <WifiOff className="w-3 h-3" />
            Offline
          </span>
        )}
        {isDemoMode && (
          <span className="rounded bg-[#1C3B5F] text-[#C1D0E1] px-1.5 py-0.5 text-[9px] font-bold tracking-wider uppercase">
            Demo
          </span>
        )}
        <div className="flex items-center gap-1.5 text-[#DCE7F5]">
          <CourtGridIcon className="w-[17px] h-[17px]" />
          <span className="font-bold text-[11px] tracking-[0.5px]">2026</span>
        </div>
      </div>
    </header>
  );
};
