import React, { useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { Award, ChevronDown, ChevronUp, Trophy } from 'lucide-react';
import { useTournament } from '../context/TournamentContext';
import { MEDAL_STRUCTURE } from '../lib/seed';
import { computePodium } from '../lib/tournament';

export const PodiumCard: React.FC = () => {
  const { db } = useTournament();
  const { isFullPodiumReady, entries } = computePodium(db);
  const [expandedPreview, setExpandedPreview] = useState(false);
  const [logoError, setLogoError] = useState(false);
  const firedRef = useRef(false);

  useEffect(() => {
    if (isFullPodiumReady && !firedRef.current) {
      firedRef.current = true;
      try {
        confetti({
          particleCount: 90,
          spread: 70,
          origin: { y: 0.3 },
          colors: ['#D4AF37', '#22C55E', '#0B1F3A', '#FFFFFF'],
        });
      } catch {
        // Ignore confetti errors in non-DOM test environments
      }
    }
    if (!isFullPodiumReady) {
      firedRef.current = false;
    }
  }, [isFullPodiumReady]);

  if (isFullPodiumReady) {
    return (
      <section className="bg-[#0B1F3A] border-2 border-[#D4AF37] rounded-[16px] p-4 text-white shadow-md">
        <div className="flex items-center gap-3 pb-3 border-b border-[#1C3B5F]">
          <div
            className={`size-[52px] rounded-full flex items-center justify-center overflow-hidden bg-[#102A4C] shrink-0 ${
              logoError ? 'border-2 border-[#D4AF37]' : ''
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
              <span className="font-black text-[13px] text-[#D4AF37]">FWB</span>
            )}
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-[10px] font-black tracking-[0.9px] text-[#D4AF37] uppercase">
              VINH DANH CHUNG CUỘC · 14 HUY CHƯƠNG
            </div>
            <h2 className="text-[18px] font-black leading-tight">
              Bục Trao Giải FWB Open 2026
            </h2>
          </div>
          <Trophy className="w-6 h-6 text-[#D4AF37] shrink-0" />
        </div>

        <div className="mt-3 flex flex-col gap-2">
          {entries.map(({ tier, displayName }) => {
            const badgeStyle =
              tier.medal === 'Vàng'
                ? 'bg-[#D4AF37] text-[#0B1F3A]'
                : tier.medal === 'Bạc'
                ? 'bg-[#DCE7F5] text-[#0B1F3A]'
                : 'bg-[#FFEDCC] text-[#714100]';

            return (
              <div
                key={tier.rank}
                className={`rounded-[11px] p-2.5 flex items-center justify-between gap-2 ${
                  tier.rank === 1
                    ? 'bg-[#173453] border border-[#D4AF37]/70'
                    : 'bg-[#102A4C] border border-[#1C3B5F]'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`px-2 py-1 rounded-[7px] text-[10.5px] font-black shrink-0 ${badgeStyle}`}
                  >
                    #{tier.rank} · 2 {tier.medal}
                  </span>
                  <div className="min-w-0">
                    <div className="text-[13px] font-extrabold text-white truncate">
                      {displayName}
                    </div>
                    <div className="text-[11px] font-semibold text-[#C1D0E1] truncate">
                      {tier.title}
                    </div>
                  </div>
                </div>
                <Award
                  className={`w-4 h-4 shrink-0 ${
                    tier.rank === 1 ? 'text-[#D4AF37]' : 'text-[#C1D0E1]'
                  }`}
                />
              </div>
            );
          })}
        </div>
      </section>
    );
  }

  return (
    <section className="bg-[#FFFAE9] border border-[#F6DF8D] rounded-[13px] overflow-hidden">
      <button
        type="button"
        onClick={() => setExpandedPreview((prev) => !prev)}
        className="w-full p-3.5 flex items-center justify-between gap-2 text-left"
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="size-10 rounded-[10px] bg-[#FFF0C5] border border-[#F6DF8D] text-[#9B710C] flex items-center justify-center shrink-0">
            <Trophy className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-[15px] font-black text-[#0B1F3A]">Podium</div>
            <div className="text-[11.5px] text-[#50647B] truncate">
              Trao huy chương theo thứ hạng
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <span className="px-2.5 py-1.5 rounded-[8px] bg-[#FFF0C5] text-[#493500] text-[10px] font-black tracking-[0.4px]">
            7 CẶP / 14 HUY CHƯƠNG
          </span>
          {expandedPreview ? (
            <ChevronUp className="w-4 h-4 text-[#493500]" />
          ) : (
            <ChevronDown className="w-4 h-4 text-[#493500]" />
          )}
        </div>
      </button>

      {expandedPreview && (
        <div className="px-3.5 pb-3.5 pt-1 border-t border-[#F6DF8D]/60 flex flex-col gap-1.5">
          {MEDAL_STRUCTURE.map((tier) => (
            <div
              key={tier.rank}
              className="flex items-center justify-between gap-2 text-[11.5px] py-1"
            >
              <span className="font-extrabold text-[#0B1F3A]">
                Hạng {tier.rank}: {tier.title}
              </span>
              <span className="shrink-0 font-bold text-[#493500]">
                2 {tier.medal}
              </span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
};
