import React, { useState } from 'react';
import { Dices } from 'lucide-react';
import { BracketVertical } from '../components/BracketVertical';
import { GroupDrawModal } from '../components/GroupDrawModal';
import { GlassButton } from '../components/liquid-glass';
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
    <div className="px-4 md:px-6 py-4 flex flex-col gap-4">
      {/* Page Title + Live Draw CTA */}
      <div className="flex items-center justify-between gap-2">
        <div>
          <h1 className="font-display text-[30px] font-extrabold text-ink leading-none">
            Bảng &amp; Nhánh đấu
          </h1>
          <p className="text-[12px] font-medium text-ink-muted mt-1">
            Thứ hạng vòng bảng &amp; vòng loại trực tiếp
          </p>
        </div>
        <GlassButton
          size="md"
          material="tinted"
          icon={<Dices className="text-gold" />}
          iconPosition="start"
          onClick={() => setOpenDraw(true)}
          className="rounded-control bg-navy-950 text-white font-extrabold"
        >
          Bốc thăm bảng
        </GlassButton>
      </div>

      {drawToast && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-control bg-live-mint border border-live/40 px-3.5 py-2.5 text-[12.5px] font-extrabold text-live-ink"
        >
          {drawToast}
        </div>
      )}

      {/* Auto-surface Podium at top once m14-m17 finish */}
      {isFullPodiumReady && <PodiumCard />}

      {/* Group A (4 pairs) & Group B (4 pairs) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <StandingsTable group="A" />
        <StandingsTable group="B" />
      </div>

      <p className="text-[12px] text-ink-muted px-0.5 leading-relaxed">
        <strong>Thể thức:</strong> Nhất &amp; Nhì mỗi bảng vào Bán kết. Hạng 3 A gặp Hạng 3 B tranh Hạng 5–6; Hạng 4 A gặp Hạng 4 B tranh Hạng 7–8. <strong>Xếp hạng Bảng B:</strong> % thắng → Hiệu số/trận → Điểm ghi/trận → Đối đầu (nếu 2 cặp của Lưu cùng Top 2, ưu tiên cặp hạng cao hơn vào BK).
      </p>

      {/* Vertical Playoff Bracket */}
      <BracketVertical />

      {/* Podium preview card at bottom before tournament ends */}
      {!isFullPodiumReady && <PodiumCard />}

      <GroupDrawModal
        open={openDraw}
        onClose={() => setOpenDraw(false)}
        onSaved={() => {
          setDrawToast('Đã cập nhật chia bảng A (4 cặp) & Bảng B (4 cặp) và lịch thi đấu!');
          setTimeout(() => setDrawToast(null), 3500);
        }}
      />
    </div>
  );
};
