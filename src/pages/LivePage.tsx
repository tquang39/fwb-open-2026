import React from 'react';
import { HandoffBanner } from '../components/HandoffBanner';
import { LiveCourtCard } from '../components/LiveCourtCard';
import { MatchTimeline } from '../components/MatchTimeline';
import { MyScheduleCard } from '../components/MyScheduleCard';
import { HeroCourtLinesSvg } from '../components/ShuttleIcon';
import { useTournament } from '../context/TournamentContext';

export const LivePage: React.FC = () => {
  const { db } = useTournament();

  const liveCount = (['1', '2'] as const).filter(
    (id) => db.courts[id].screenState === 'in_progress'
  ).length;

  return (
    <div className="px-4 py-3 flex flex-col gap-3">
      {/* Hero Banner (Figma 01) */}
      <section className="relative bg-[#0B1F3A] rounded-[13px] px-4 py-3.5 text-white overflow-hidden">
        <HeroCourtLinesSvg className="absolute right-[-10px] top-[-6px] w-[155px] h-[126px] opacity-90 pointer-events-none" />
        <div className="relative z-10 flex flex-col gap-1">
          <div className="flex items-center gap-2">
            <span className="w-[14px] h-[2px] rounded-full bg-[#D4AF37]" />
            <span className="text-[10px] font-black tracking-[0.9px] text-[#D4AF37] uppercase">
              GIẢI CẦU LÔNG ĐÔI
            </span>
          </div>
          <h1 className="text-[26px] font-black leading-[1.1] tracking-[-0.3px]">
            {db.tournament.slogan}
          </h1>
          <p className="text-[12px] font-semibold text-[#C1D0E1] mt-0.5">
            Chủ Nhật, 20.12.2026 · {db.courts['1'].name} &amp; {db.courts['2'].name} · 14 người chơi (7 cặp)
          </p>
        </div>
      </section>

      {/* Amber Handoff Alert Banner */}
      <HandoffBanner />

      {/* Pinned "Của tôi" Card */}
      <MyScheduleCard />

      {/* Live Courts Section */}
      <section className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between px-0.5">
          <h2 className="text-[20px] font-black text-[#0B1F3A] leading-none">Sân Live</h2>
          <div className="inline-flex items-center gap-1.5 text-[11.5px] font-bold text-[#216646]">
            <span
              className={`size-[7px] rounded-full ${
                liveCount > 0 ? 'bg-[#22C55E] animate-live-dot' : 'bg-[#F59E0B]'
              }`}
            />
            <span>
              {liveCount > 0 ? `${liveCount} sân đang đấu` : 'Đang chờ nhận máy'}
            </span>
          </div>
        </div>

        <LiveCourtCard courtId="1" />
        <LiveCourtCard courtId="2" />
      </section>

      {/* 6-Round Schedule Timeline */}
      <MatchTimeline />
    </div>
  );
};
