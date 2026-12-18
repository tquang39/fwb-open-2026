import React, { useState } from 'react';
import { Dices } from 'lucide-react';
import { BracketVertical } from '../components/BracketVertical';
import { GroupDrawModal } from '../components/GroupDrawModal';
import { PodiumCard } from '../components/PodiumCard';
import { StandingsTable } from '../components/StandingsTable';
import { useTournament } from '../context/TournamentContext';
import { computePodium } from '../lib/tournament';

export const BracketPage: React.FC = () => {
  const { db } = useTournament();
  const { isFullPodiumReady } = computePodium(db);
  const [openDraw, setOpenDraw] = useState(false);
  const [drawToast, setDrawToast] = useState<string | null>(null);

  return (
    <div className="px-4 py-3.5 flex flex-col gap-3.5">
      {/* Page Title + Live Draw CTA */}
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="text-[10.5px] font-bold tracking-[0.8px] text-[#50647B] uppercase">
            THỨ HẠNG &amp; VÒNG LOẠI TRỰC TIẾP
          </div>
          <h1 className="text-[24px] font-black text-[#0B1F3A] leading-tight mt-0.5">
            Bảng &amp; Nhánh
          </h1>
        </div>
        <button
          type="button"
          onClick={() => setOpenDraw(true)}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-[10px] bg-[#0B1F3A] text-white text-[12px] font-extrabold shrink-0 active:scale-95 transition-transform"
        >
          <Dices className="w-3.5 h-3.5 text-[#D4AF37]" />
          Bốc thăm bảng
        </button>
      </div>

      {drawToast && (
        <div className="rounded-[10px] bg-[#D7F8E4] border border-[#22C55E]/40 px-3 py-2 text-[12px] font-extrabold text-[#14452F]">
          {drawToast}
        </div>
      )}

      {/* Auto-surface Podium at top once m12-m15 finish */}
      {isFullPodiumReady && <PodiumCard />}

      {/* Group A (4 pairs) & Group B (3 pairs) */}
      <StandingsTable group="A" />
      <StandingsTable group="B" />

      <p className="text-[11px] text-[#50647B] px-1 leading-relaxed">
        <strong>Thể thức:</strong> Nhất &amp; Nhì mỗi bảng vào Bán kết. Hạng 4 A vs Hạng 3 B tranh Phân hạng (thắng gặp Hạng 3 A tranh Hạng 5–6; thua nhận Hạng 7). <strong>Xếp hạng:</strong> Thắng → Hiệu số → Điểm ghi → Đối đầu.
      </p>

      {/* Vertical Playoff Bracket */}
      <BracketVertical />

      {/* Podium preview card at bottom before tournament ends */}
      {!isFullPodiumReady && <PodiumCard />}

      <GroupDrawModal
        open={openDraw}
        onClose={() => setOpenDraw(false)}
        onSaved={() => {
          setDrawToast('Đã cập nhật chia bảng A (4 cặp) & Bảng B (3 cặp) và lịch thi đấu!');
          setTimeout(() => setDrawToast(null), 3500);
        }}
      />
    </div>
  );
};
