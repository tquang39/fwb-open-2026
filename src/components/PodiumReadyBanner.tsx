import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Camera, Sparkles, Trophy, User, Users, X } from 'lucide-react';
import { useTournament } from '../context/TournamentContext';
import { gsap, prefersReducedMotion, useGSAP } from '../lib/motion';
import type { StoryCardMode } from '../lib/storyCard';
import { computePodium, type PodiumEntry } from '../lib/tournament';
import { StoryCardModal } from './StoryCardModal';

const DISMISS_KEY = 'fwb2026_podium_toast_dismissed';

function readDismissed(): boolean {
  try {
    return typeof localStorage !== 'undefined' && localStorage.getItem(DISMISS_KEY) === '1';
  } catch {
    return false;
  }
}

function writeDismissed(dismissed: boolean): void {
  try {
    if (typeof localStorage === 'undefined') return;
    if (dismissed) localStorage.setItem(DISMISS_KEY, '1');
    else localStorage.removeItem(DISMISS_KEY);
  } catch {
    // Ignore storage quota or sandbox errors
  }
}

function getPodiumSummary(entries: PodiumEntry[], myPlayer: string | null) {
  const myEntry = myPlayer
    ? entries.find((e) => e.pair?.players.includes(myPlayer)) ?? null
    : null;
  const championName = entries.find((e) => e.tier.rank === 1)?.displayName ?? '';
  return { myEntry, championName };
}

/**
 * Floating push notification toast displayed across main app tabs when the tournament finishes.
 */
export const PodiumReadyPushToast: React.FC = () => {
  const { db, myPlayer, loading } = useTournament();
  const { isFullPodiumReady, entries } = useMemo(() => computePodium(db), [db]);
  const { myEntry, championName } = useMemo(
    () => getPodiumSummary(entries, myPlayer),
    [entries, myPlayer]
  );

  const [dismissed, setDismissed] = useState<boolean>(() => readDismissed());
  const [openModal, setOpenModal] = useState(false);
  const toastRef = useRef<HTMLDivElement>(null);
  const confettiFiredRef = useRef(false);

  // Reset dismissed flag if tournament is not yet finished (e.g. after organizer reset)
  useEffect(() => {
    if (loading) return;
    if (!isFullPodiumReady) {
      writeDismissed(false);
      setDismissed(false);
      confettiFiredRef.current = false;
    }
  }, [loading, isFullPodiumReady]);

  const showToast = !loading && isFullPodiumReady && !dismissed;

  useEffect(() => {
    if (!showToast || confettiFiredRef.current) return;
    confettiFiredRef.current = true;
    if (prefersReducedMotion()) return;

    import('canvas-confetti')
      .then(({ default: confetti }) => {
        confetti({
          particleCount: 80,
          spread: 70,
          origin: { y: 0.18 },
          colors: ['#D4AF37', '#22C55E', '#0B1F3A', '#FFFFFF'],
        });
      })
      .catch(() => {
        // Ignore confetti failures in non-DOM environments
      });
  }, [showToast]);

  useGSAP(
    () => {
      if (!showToast || prefersReducedMotion() || !toastRef.current) return;
      gsap.fromTo(
        toastRef.current,
        { y: -24, opacity: 0, scale: 0.97 },
        { y: 0, opacity: 1, scale: 1, duration: 0.42, ease: 'power3.out', clearProps: 'transform,opacity' }
      );
    },
    { scope: toastRef, dependencies: [showToast] }
  );

  const handleDismiss = () => {
    writeDismissed(true);
    setDismissed(true);
  };

  const handleOpenNow = () => {
    writeDismissed(true);
    setDismissed(true);
    setOpenModal(true);
  };

  return (
    <>
      {showToast && (
        <div
          ref={toastRef}
          role="status"
          aria-live="polite"
          className="fixed top-[68px] left-1/2 -translate-x-1/2 w-[calc(100%-24px)] max-w-[436px] md:max-w-[540px] z-40"
        >
          <div className="bg-navy-950/95 backdrop-blur-md border-2 border-gold rounded-card p-3.5 text-white shadow-2xl flex items-start gap-3">
            <div className="size-10 rounded-control bg-gold text-navy-950 flex items-center justify-center shrink-0 mt-0.5">
              <Trophy className="w-5 h-5" />
            </div>

            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-gold">
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                <span>Giải đấu đã khép lại · Đã có ảnh kỷ niệm!</span>
              </div>
              <p className="text-[12.5px] font-bold text-white/95 leading-snug mt-0.5">
                {myEntry
                  ? `Chúc mừng ${myPlayer} (Hạng ${myEntry.tier.rank} · ${myEntry.tier.title})! Tải ảnh 9:16 của bạn ngay.`
                  : `Chúc mừng Vô Địch: ${championName}! Bấm để tải ảnh 9:16 ngay.`}
              </p>

              <div className="mt-2.5 flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleOpenNow}
                  className="min-h-[36px] px-3.5 py-1.5 rounded-control bg-gold text-navy-950 text-[12px] font-extrabold inline-flex items-center gap-1.5 active:scale-[0.98] transition-transform"
                >
                  <Camera className="w-3.5 h-3.5" />
                  Tải ảnh ngay
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={handleDismiss}
              aria-label="Đóng thông báo"
              className="size-8 rounded-full bg-white/10 hover:bg-white/20 text-white/80 flex items-center justify-center shrink-0 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      <StoryCardModal
        open={openModal}
        onClose={() => setOpenModal(false)}
        initialMode="podium"
        initialPlayerName={myPlayer}
        initialPairId={myEntry?.pair?.id ?? null}
      />
    </>
  );
};

/**
 * Persistent championship download card pinned on the main LivePage once the podium is finalized.
 */
export const PodiumReadyHomeCard: React.FC = () => {
  const { db, myPlayer } = useTournament();
  const { isFullPodiumReady, entries } = useMemo(() => computePodium(db), [db]);
  const { myEntry, championName } = useMemo(
    () => getPodiumSummary(entries, myPlayer),
    [entries, myPlayer]
  );

  const [openModal, setOpenModal] = useState(false);
  const [modalMode, setModalMode] = useState<StoryCardMode>('podium');

  if (!isFullPodiumReady) return null;

  const openWithMode = (mode: StoryCardMode) => {
    setModalMode(mode);
    setOpenModal(true);
  };

  return (
    <>
      <section className="bg-navy-950 border-2 border-gold rounded-card p-4 text-white shadow-md">
        <div className="flex items-start gap-3">
          <div className="size-11 rounded-control bg-gold text-navy-950 flex items-center justify-center shrink-0">
            <Trophy className="w-6 h-6" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-gold tracking-wide uppercase">
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span>Giải đấu đã kết thúc · Đã có bục trao giải</span>
            </div>
            <h2 className="font-display text-[24px] font-extrabold leading-tight mt-0.5">
              Tải ảnh kỷ niệm 9:16 của bạn
            </h2>
            <p className="text-[12.5px] font-semibold text-ink-on-dark mt-1">
              {myEntry
                ? `Chúc mừng ${myPlayer} đạt Hạng ${myEntry.tier.rank} (${myEntry.tier.title}). Chọn mẫu để lưu ảnh ngay!`
                : `Vô Địch FWB Open 2026: ${championName}. Chọn mẫu bên dưới để tải ảnh ngay!`}
            </p>
          </div>
        </div>

        <div className="mt-3.5 flex flex-col gap-2">
          <button
            type="button"
            onClick={() => openWithMode('podium')}
            className="w-full min-h-[44px] px-4 py-2.5 rounded-control bg-gold text-navy-950 text-[13px] font-extrabold inline-flex items-center justify-center gap-2 active:scale-[0.99] transition-transform"
          >
            <Camera className="w-4 h-4" />
            Tải ảnh Bục giải
          </button>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => openWithMode('pair')}
              className="min-h-[40px] px-3 py-2 rounded-control bg-navy-800 border border-navy-600 text-white text-[12.5px] font-bold inline-flex items-center justify-center gap-1.5 active:scale-[0.99] transition-transform"
            >
              <Users className="w-4 h-4 text-gold" />
              Ảnh Cặp đôi
            </button>
            <button
              type="button"
              onClick={() => openWithMode('solo')}
              className="min-h-[40px] px-3 py-2 rounded-control bg-navy-800 border border-navy-600 text-white text-[12.5px] font-bold inline-flex items-center justify-center gap-1.5 active:scale-[0.99] transition-transform"
            >
              <User className="w-4 h-4 text-gold" />
              Ảnh Cá nhân
            </button>
          </div>
        </div>
      </section>

      <StoryCardModal
        open={openModal}
        onClose={() => setOpenModal(false)}
        initialMode={modalMode}
        initialPlayerName={myPlayer}
        initialPairId={myEntry?.pair?.id ?? null}
      />
    </>
  );
};
