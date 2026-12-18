import React from 'react';
import { BellRing, ChevronRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import type { CourtId } from '../types/tournament';
import { useTournament } from '../context/TournamentContext';

export const HandoffBanner: React.FC = () => {
  const { db, myPlayer } = useTournament();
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
        const isForMe = Boolean(myPlayer && court.activeRefName === myPlayer);

        return (
          <button
            key={id}
            type="button"
            onClick={() => navigate(`/referee?court=${id}`)}
            className={`w-full min-h-[56px] text-left rounded-card p-3 flex items-center gap-3 animate-handoff-pulse active:scale-[0.99] transition-transform ${
              isForMe
                ? 'bg-handoff-bg border-2 border-handoff shadow-sm'
                : 'bg-handoff-bg border border-handoff/40'
            }`}
          >
            <div
              className={`size-9 rounded-chip flex items-center justify-center shrink-0 ${
                isForMe ? 'bg-navy-950 text-gold' : 'bg-handoff text-white'
              }`}
            >
              <BellRing className="w-[18px] h-[18px]" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap text-[11px] font-extrabold text-handoff-ink">
                <span>
                  Bàn giao {court.name} {match ? `· Lượt 0${match.round}` : ''}
                </span>
                {isForMe && (
                  <span className="px-2 py-0.5 rounded-full bg-navy-950 text-gold text-[10px] font-extrabold leading-none">
                    ĐẾN LƯỢT BẠN
                  </span>
                )}
              </div>
              <div className="text-[13.5px] font-extrabold text-ink truncate mt-0.5">
                {isForMe
                  ? `Đến lượt BẠN (${court.activeRefName}) ra nhận máy ${court.name}!`
                  : `Đang gọi ${court.activeRefName} ra nhận máy ${court.name}`}
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-handoff-ink shrink-0" />
          </button>
        );
      })}
    </div>
  );
};
