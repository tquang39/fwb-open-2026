import React from 'react';
import { BracketVertical } from '../components/BracketVertical';
import { PodiumCard } from '../components/PodiumCard';
import { StandingsTable } from '../components/StandingsTable';
import { useTournament } from '../context/TournamentContext';
import { computePodium } from '../lib/tournament';

export const BracketPage: React.FC = () => {
  const { db } = useTournament();
  const { isFullPodiumReady } = computePodium(db);

  return (
    <div className="px-4 py-3.5 flex flex-col gap-3.5">
      {/* Page Title */}
      <div>
        <div className="text-[10.5px] font-bold tracking-[0.8px] text-[#50647B] uppercase">
          THỨ HẠNG &amp; VÒNG LOẠI TRỰC TIẾP
        </div>
        <h1 className="text-[24px] font-black text-[#0B1F3A] leading-tight mt-0.5">
          Bảng &amp; Nhánh
        </h1>
      </div>

      {/* Auto-surface Podium at top once m10 & m11 finish */}
      {isFullPodiumReady && <PodiumCard />}

      {/* Group A & B */}
      <StandingsTable group="A" />
      <StandingsTable group="B" />

      <p className="text-[11px] text-[#50647B] px-1 leading-relaxed">
        <strong>Xếp hạng vòng bảng:</strong> 1. Số trận thắng (T) → 2. Hiệu số điểm → 3. Tổng điểm ghi → 4. Đối đầu trực tiếp.
      </p>

      {/* Vertical Playoff Bracket */}
      <BracketVertical />

      {/* Podium preview card at bottom before tournament ends */}
      {!isFullPodiumReady && <PodiumCard />}
    </div>
  );
};
