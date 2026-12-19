import React, { useEffect, useRef, useState } from 'react';
import { Award, Camera, ChevronDown, ChevronUp, Trophy } from 'lucide-react';
import { useTournament } from '../context/TournamentContext';
import { gsap, prefersReducedMotion, useGSAP } from '../lib/motion';
import { MEDAL_STRUCTURE } from '../lib/seed';
import { computePodium } from '../lib/tournament';
import { StoryCardModal } from './StoryCardModal';

export const PodiumCard: React.FC = () => {
  const { db } = useTournament();
  const { isFullPodiumReady, entries } = computePodium(db);
  const [expandedPreview, setExpandedPreview] = useState(false);
  const [openStoryModal, setOpenStoryModal] = useState(false);
  const [logoError, setLogoError] = useState(false);
  const firedRef = useRef(false);
  const podiumRef = useRef<HTMLElement>(null);

  // Lazy-load canvas-confetti only when final podium is unlocked
  useEffect(() => {
    if (isFullPodiumReady && !firedRef.current) {
      firedRef.current = true;
      if (prefersReducedMotion()) return;
      import('canvas-confetti')
        .then(({ default: confetti }) => {
          confetti({
            particleCount: 90,
            spread: 70,
            origin: { y: 0.3 },
            colors: ['#D4AF37', '#22C55E', '#0B1F3A', '#FFFFFF'],
          });
        })
        .catch(() => {
          // Ignore confetti errors in non-DOM test environments
        });
    }
    if (!isFullPodiumReady) {
      firedRef.current = false;
    }
  }, [isFullPodiumReady]);

  // Moment 4: Podium Timeline stagger entrance
  useGSAP(
    () => {
      if (!isFullPodiumReady || prefersReducedMotion()) return;
      const rows = podiumRef.current?.querySelectorAll('.podium-row');
      if (!rows || rows.length === 0) return;

      const tl = gsap.timeline({
        defaults: { duration: 0.38, ease: 'power3.out' },
      });
      tl.fromTo(
        rows,
        { y: 14, opacity: 0 },
        { y: 0, opacity: 1, stagger: 0.06, clearProps: 'transform,opacity' }
      );
    },
    { scope: podiumRef, dependencies: [isFullPodiumReady] }
  );

  if (isFullPodiumReady) {
    return (
      <>
        <section
          ref={podiumRef}
          className="bg-navy-950 border-2 border-gold rounded-card p-4 text-white shadow-md"
        >
          <div className="flex items-center gap-3 pb-3 border-b border-navy-700">
            <div
              className={`size-[52px] rounded-full flex items-center justify-center overflow-hidden bg-navy-900 shrink-0 ${
                logoError ? 'border-2 border-gold' : ''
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
                <span className="font-display font-extrabold text-[15px] text-gold">FWB</span>
              )}
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-[11px] font-bold text-gold">
                Vinh danh chung cuộc · 8 thứ hạng
              </div>
              <h2 className="font-display text-[24px] font-extrabold leading-tight">
                Bục Trao Giải FWB Open 2026
              </h2>
            </div>
            <Trophy className="w-6 h-6 text-gold shrink-0" />
          </div>

          <div className="mt-3 flex flex-col gap-2">
            {entries.map(({ tier, displayName }) => {
              const badgeStyle =
                tier.medal === 'Vàng'
                  ? 'bg-gold text-navy-950'
                  : tier.medal === 'Bạc'
                  ? 'bg-surface-tint text-ink'
                  : 'bg-handoff-bg text-handoff-ink';

              return (
                <div
                  key={tier.rank}
                  className={`podium-row rounded-control p-2.5 flex items-center justify-between gap-2 ${
                    tier.rank === 1
                      ? 'bg-navy-800 border border-gold/70'
                      : 'bg-navy-900 border border-navy-700'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`px-2 py-1 rounded-chip text-[11px] font-extrabold shrink-0 ${badgeStyle}`}
                    >
                      #{tier.rank} · 2 {tier.medal}
                    </span>
                    <div className="min-w-0">
                      <div className="text-[13px] font-extrabold text-white truncate">
                        {displayName}
                      </div>
                      <div className="text-[11.5px] font-medium text-ink-on-dark truncate">
                        {tier.title}
                      </div>
                    </div>
                  </div>
                  <Award
                    className={`w-4 h-4 shrink-0 ${
                      tier.rank === 1 ? 'text-gold' : 'text-ink-on-dark'
                    }`}
                  />
                </div>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setOpenStoryModal(true)}
            className="w-full min-h-[46px] mt-3.5 px-4 py-2.5 rounded-control bg-gold text-navy-950 text-[13px] font-extrabold inline-flex items-center justify-center gap-2 active:scale-[0.99] transition-transform"
          >
            <Camera className="w-4 h-4" />
            Xuất ảnh kỷ niệm 9:16 (Bục giải · Cặp đôi · Cá nhân)
          </button>
        </section>

        <StoryCardModal
          open={openStoryModal}
          onClose={() => setOpenStoryModal(false)}
          initialMode="podium"
        />
      </>
    );
  }

  return (
    <>
      <section className="bg-gold-bg border border-gold-border rounded-card overflow-hidden">
        <button
          type="button"
          onClick={() => setExpandedPreview((prev) => !prev)}
          aria-expanded={expandedPreview}
          className="w-full min-h-[56px] p-3.5 flex items-center justify-between gap-2 text-left"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="size-10 rounded-control bg-gold-chip border border-gold-border text-gold-ink flex items-center justify-center shrink-0">
              <Trophy className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-[15px] font-extrabold text-ink">Bục trao giải</div>
              <div className="text-[12px] text-ink-muted truncate">
                Trao giải theo 8 thứ hạng chung cuộc
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <span className="px-2.5 py-1.5 rounded-chip bg-gold-chip text-gold-ink text-[11px] font-extrabold">
              8 cặp · 8 hạng
            </span>
            {expandedPreview ? (
              <ChevronUp className="w-4 h-4 text-gold-ink" />
            ) : (
              <ChevronDown className="w-4 h-4 text-gold-ink" />
            )}
          </div>
        </button>

        {expandedPreview && (
          <div className="px-3.5 pb-3.5 pt-1 border-t border-gold-border/60 flex flex-col gap-1.5">
            {MEDAL_STRUCTURE.map((tier) => (
              <div
                key={tier.rank}
                className="flex items-center justify-between gap-2 text-[12px] py-1"
              >
                <span className="font-bold text-ink">
                  Hạng {tier.rank}: {tier.title}
                </span>
                <span className="shrink-0 font-extrabold text-gold-ink">
                  2 {tier.medal}
                </span>
              </div>
            ))}

            <button
              type="button"
              onClick={() => setOpenStoryModal(true)}
              className="w-full min-h-[42px] mt-2 px-3.5 py-2 rounded-control bg-navy-950 text-white text-[12.5px] font-extrabold inline-flex items-center justify-center gap-2 active:scale-[0.99] transition-transform"
            >
              <Camera className="w-4 h-4 text-gold" />
              Xem &amp; Xuất thử ảnh kỷ niệm 9:16
            </button>
          </div>
        )}
      </section>

      <StoryCardModal
        open={openStoryModal}
        onClose={() => setOpenStoryModal(false)}
        initialMode="podium"
      />
    </>
  );
};
