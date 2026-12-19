import React, { useState } from 'react';
import { GroupScheduleMatrix } from '../components/GroupScheduleMatrix';
import { HandoffBanner } from '../components/HandoffBanner';
import { LiveCourtCard } from '../components/LiveCourtCard';
import type { CourtViewMode } from '../components/LiveCourtRadarStage';
import { GlassTabs, LiquidSurface } from '../components/liquid-glass';
import { MatchTimeline } from '../components/MatchTimeline';
import { MyScheduleCard } from '../components/MyScheduleCard';
import { PodiumReadyHomeCard } from '../components/PodiumReadyBanner';
import { HeroCourtLinesSvg } from '../components/ShuttleIcon';
import { useTournament } from '../context/TournamentContext';

const COURT_VIEW_STORAGE_KEY = 'fwb_court_view_mode';

function readStoredCourtViewMode(): CourtViewMode {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return '3d';
    const raw = window.localStorage.getItem(COURT_VIEW_STORAGE_KEY);
    return raw === 'radar' ? 'radar' : '3d';
  } catch {
    return '3d';
  }
}

function writeStoredCourtViewMode(mode: CourtViewMode): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(COURT_VIEW_STORAGE_KEY, mode);
  } catch {
    // Ignore storage errors
  }
}

export const LivePage: React.FC = () => {
  const { db } = useTournament();
  const [courtViewMode, setCourtViewMode] = useState<CourtViewMode>(() =>
    readStoredCourtViewMode()
  );

  const handleCourtViewModeChange = (mode: CourtViewMode) => {
    setCourtViewMode(mode);
    writeStoredCourtViewMode(mode);
  };

  const liveCount = (['1', '2'] as const).filter(
    (id) => db.courts[id].screenState === 'in_progress'
  ).length;

  return (
    <div className="px-4 md:px-6 py-3.5 flex flex-col gap-3.5">
      {/* Hero Banner */}
      <LiquidSurface
        as="section"
        variant="dark"
        interactive
        chromaticRim
        className="relative rounded-card px-4 py-4 text-white overflow-hidden"
      >
        <HeroCourtLinesSvg className="absolute right-[-10px] top-[-6px] w-[155px] h-[126px] opacity-90 pointer-events-none" />
        <div className="relative z-10 flex flex-col gap-1">
          <div className="flex items-center gap-2">
            <span className="w-3.5 h-0.5 rounded-full bg-gold" />
            <span className="text-[11px] font-bold text-gold">Giải cầu lông đôi</span>
          </div>
          <h1 className="font-display text-[34px] font-extrabold leading-[1.05] tracking-[0.2px]">
            {db.tournament.slogan}
          </h1>
          <p className="text-[12px] font-semibold text-ink-on-dark mt-0.5">
            Chủ Nhật, 20.12.2026 · {db.courts['1'].name} &amp; {db.courts['2'].name} · 8 cặp (15 VĐV · Lưu đánh 2 cặp)
          </p>
        </div>
      </LiquidSurface>

      {/* Championship Story Card Banner (shown once all podium matches finish) */}
      <PodiumReadyHomeCard />

      {/* Amber Handoff Alert Banner */}
      <HandoffBanner />

      {/* Pinned "Của tôi" Card */}
      <MyScheduleCard />

      {/* Live Courts Section */}
      <section className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between gap-2 px-0.5">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className={`size-2 rounded-full shrink-0 ${
                liveCount > 0 ? 'bg-live animate-live-dot' : 'bg-handoff'
              }`}
              title={
                liveCount > 0 ? `${liveCount} sân đang đấu` : 'Đang chờ trọng tài'
              }
            />
            <h2 className="font-display text-[24px] font-extrabold text-ink leading-none truncate">
              Sân trực tiếp
            </h2>
          </div>

          <GlassTabs<CourtViewMode>
            aria-label="Chế độ xem sân trực tiếp"
            size="sm"
            tone="light"
            value={courtViewMode}
            onValueChange={handleCourtViewModeChange}
            highlightClassName="liquid-glass-pill-white"
            options={[
              { value: '3d', label: 'Sân 3D' },
              { value: 'radar', label: 'Chiến thuật' },
            ]}
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <LiveCourtCard courtId="1" viewMode={courtViewMode} />
          <LiveCourtCard courtId="2" viewMode={courtViewMode} />
        </div>
      </section>

      {/* 8-Round Schedule Timeline */}
      <MatchTimeline />

      {/* Group Stage Rhythm Matrix */}
      <GroupScheduleMatrix />
    </div>
  );
};
