import React from 'react';
import { BellRing, ChevronRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import type { CourtId } from '../types/tournament';
import { useTournament } from '../context/TournamentContext';

export const HandoffBanner: React.FC = () => {
  const { db } = useTournament();
  const navigate = useNavigate();

  const handoffCourts = (['1', '2'] as CourtId[])
    .map((id) => ({ id, court: db.courts[id] }))
    .filter(
      ({ court }) =>
        court.screenState === 'handoff' &&
        court.currentMatchId &&
        court.activeRefName
    );

  if (handoffCourts.length === 0) return null;

  return (
    <div className="flex flex-col gap-2">
      {handoffCourts.map(({ id, court }) => {
        const match = court.currentMatchId ? db.matches[court.currentMatchId] : null;
        return (
          <button
            key={id}
            type="button"
            onClick={() => navigate(`/referee?court=${id}`)}
            className="w-full text-left bg-[#FFEDCC] border border-[#F59E0B]/40 rounded-[13px] p-3 flex items-center gap-3 animate-handoff-pulse active:scale-[0.99] transition-transform"
          >
            <div className="size-[34px] rounded-[9px] bg-[#F59E0B] text-white flex items-center justify-center shrink-0">
              <BellRing className="w-[18px] h-[18px]" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-[10px] font-black uppercase tracking-[0.7px] text-[#714100]">
                BÀN GIAO {court.name.toUpperCase()} {match ? `· LƯỢT 0${match.round}` : ''}
              </div>
              <div className="text-[13.5px] font-extrabold text-[#0B1F3A] truncate mt-0.5">
                Đang gọi {court.activeRefName} ra nhận máy {court.name}
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-[#714100] shrink-0" />
          </button>
        );
      })}
    </div>
  );
};
