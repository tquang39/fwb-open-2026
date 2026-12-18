import React, { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Sparkles, Trophy, X } from 'lucide-react';
import type { MatchStatus } from '../types/tournament';
import { useTournament } from '../context/TournamentContext';
import {
  buildCelebrationPayload,
  diffFinishedMatches,
  type CelebrationPayload,
} from '../lib/celebration';
import {
  playVictorySound,
  triggerVictoryVibration,
} from '../lib/celebrationAudio';
import { gsap, prefersReducedMotion, useGSAP } from '../lib/motion';
import { getPlayerCutoutUrl, getPlayerInitials } from '../lib/playerPhotos';
import { GlassButton, GlassLayer } from './liquid-glass';

const SEEN_FINISHED_STORAGE_KEY = 'fwb_seen_finished_matches';

function readSeenFinishedFromSession(): Set<string> {
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) {
      return new Set();
    }
    const raw = window.sessionStorage.getItem(SEEN_FINISHED_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return new Set(parsed.filter((v): v is string => typeof v === 'string'));
    }
    return new Set();
  } catch {
    return new Set();
  }
}

function writeSeenFinishedToSession(ids: Set<string>): void {
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) return;
    window.sessionStorage.setItem(
      SEEN_FINISHED_STORAGE_KEY,
      JSON.stringify(Array.from(ids))
    );
  } catch {
    // Ignore storage quota errors
  }
}

const CUTOUT_FADE_STYLE: React.CSSProperties = {
  WebkitMaskImage:
    'linear-gradient(to bottom, black 64%, rgba(0,0,0,0.55) 84%, transparent 100%)',
  maskImage:
    'linear-gradient(to bottom, black 64%, rgba(0,0,0,0.55) 84%, transparent 100%)',
};

const HeroCutoutPortrait: React.FC<{
  name: string;
  position: 'left' | 'right';
}> = ({ name, position }) => {
  const cutoutUrl = getPlayerCutoutUrl(name);
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [name, cutoutUrl]);

  const showImg = Boolean(cutoutUrl) && !imgError;
  const overlapClass = position === 'left' ? '-mr-5' : '-ml-5';

  if (showImg && cutoutUrl) {
    return (
      <div
        className={`relative flex items-end justify-center shrink-0 ${overlapClass}`}
      >
        <img
          src={cutoutUrl}
          alt={name}
          onError={() => setImgError(true)}
          style={CUTOUT_FADE_STYLE}
          className="h-[178px] sm:h-[192px] w-auto max-w-[185px] object-contain object-bottom select-none pointer-events-none drop-shadow-[0_10px_20px_rgba(0,0,0,0.55)]"
        />
      </div>
    );
  }

  return (
    <div
      className={`size-[116px] sm:size-[124px] mb-6 rounded-full bg-gradient-to-b from-navy-800/95 to-navy-950/95 border-2 border-gold/65 shadow-[0_12px_28px_rgba(0,0,0,0.5),inset_0_1px_2px_rgba(255,255,255,0.25)] flex flex-col items-center justify-center gap-0.5 shrink-0 ${overlapClass}`}
      title={name}
    >
      <span className="font-display font-extrabold text-[34px] text-gold leading-none select-none">
        {getPlayerInitials(name)}
      </span>
      <span className="text-[11px] font-bold text-white/80 leading-tight truncate max-w-[92px]">
        {name}
      </span>
    </div>
  );
};

export interface MatchWinnerModalProps {
  payload: CelebrationPayload | null;
  onClose: () => void;
  forceSound?: boolean;
  autoDismissMs?: number;
}

export const MatchWinnerModal: React.FC<MatchWinnerModalProps> = ({
  payload,
  onClose,
  forceSound = false,
  autoDismissMs = 6000,
}) => {
  const cardRef = useRef<HTMLDivElement>(null);
  const progressRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!payload) return;

    playVictorySound(payload.intensity, forceSound);
    triggerVictoryVibration(payload.intensity);

    let extraBurstTimer: number | null = null;

    if (!prefersReducedMotion()) {
      import('canvas-confetti')
        .then(({ default: confetti }) => {
          if (payload.intensity === 'championship') {
            confetti({
              particleCount: 65,
              spread: 75,
              origin: { x: 0.3, y: 0.4 },
              colors: ['#D4AF37', '#FDE68A', '#22C55E', '#FFFFFF'],
            });
            extraBurstTimer = window.setTimeout(() => {
              confetti({
                particleCount: 65,
                spread: 75,
                origin: { x: 0.7, y: 0.4 },
                colors: ['#D4AF37', '#FDE68A', '#22C55E', '#FFFFFF'],
              });
            }, 220);
          } else if (payload.intensity === 'major') {
            confetti({
              particleCount: 75,
              spread: 75,
              origin: { y: 0.38 },
              colors: ['#D4AF37', '#22C55E', '#FFFFFF', '#F59E0B'],
            });
          } else {
            confetti({
              particleCount: 45,
              spread: 62,
              origin: { y: 0.42 },
              colors: ['#D4AF37', '#22C55E', '#FFFFFF'],
            });
          }
        })
        .catch(() => {
          // Ignore confetti failures
        });
    }

    const dismissTimer = window.setTimeout(() => {
      onCloseRef.current();
    }, autoDismissMs);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onCloseRef.current();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.clearTimeout(dismissTimer);
      if (extraBurstTimer !== null) {
        window.clearTimeout(extraBurstTimer);
      }
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [payload, forceSound, autoDismissMs]);

  useGSAP(
    () => {
      if (!payload) return;

      const remeasureGlass = () => {
        if (!cardRef.current) return;
        cardRef.current
          .querySelectorAll('[data-glass-host]')
          .forEach((el) => el.dispatchEvent(new Event('glass-measure')));
      };

      if (progressRef.current) {
        gsap.fromTo(
          progressRef.current,
          { scaleX: 1, transformOrigin: 'left center' },
          {
            scaleX: 0,
            duration: autoDismissMs / 1000,
            ease: 'none',
          }
        );
      }

      if (!prefersReducedMotion() && cardRef.current) {
        const tl = gsap.timeline({ onComplete: remeasureGlass });
        tl.fromTo(
          cardRef.current,
          { scale: 0.88, y: 20, opacity: 0 },
          {
            scale: 1,
            y: 0,
            opacity: 1,
            duration: 0.34,
            ease: 'back.out(1.4)',
          }
        )
          .to(cardRef.current, { x: -5, duration: 0.055, ease: 'power1.inOut' })
          .to(cardRef.current, { x: 5, duration: 0.065, ease: 'power1.inOut' })
          .to(cardRef.current, { x: -3, duration: 0.055, ease: 'power1.inOut' })
          .to(cardRef.current, { x: 3, duration: 0.055, ease: 'power1.inOut' })
          .to(cardRef.current, {
            x: 0,
            duration: 0.05,
            ease: 'power1.out',
            clearProps: 'transform,opacity',
          });
      } else {
        const fallbackTimer = window.setTimeout(remeasureGlass, 420);
        return () => window.clearTimeout(fallbackTimer);
      }
    },
    { scope: cardRef, dependencies: [payload?.id] }
  );

  if (!payload) return null;

  const autoDismissSec = Math.max(1, Math.round(autoDismissMs / 1000));
  const spotlightClass =
    payload.intensity === 'championship'
      ? 'bg-gradient-to-b from-gold/55 via-amber-400/25 to-transparent'
      : payload.intensity === 'major'
      ? 'bg-gradient-to-b from-gold/45 via-live/20 to-transparent'
      : 'bg-gradient-to-b from-gold/38 via-live/18 to-transparent';

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-navy-950/55 backdrop-blur-[5px] flex items-center justify-center p-4 pt-16"
    >
      <div
        ref={cardRef}
        role="dialog"
        aria-modal="true"
        aria-label="Thông báo kết quả trận đấu"
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-[364px]"
      >
        {/* Ambient stadium spotlight aura behind cutouts */}
        <div
          aria-hidden
          className={`pointer-events-none absolute -top-10 left-1/2 -translate-x-1/2 w-[280px] h-[180px] rounded-full blur-2xl ${spotlightClass}`}
        />

        {/* Pop-out hero cutout row protruding above the curved glass card */}
        <div className="relative z-20 -mb-[92px] sm:-mb-[98px] px-3 flex items-end justify-center pointer-events-none">
          {payload.winnerPair ? (
            payload.winnerPair.players.map((playerName, idx) => (
              <HeroCutoutPortrait
                key={`${playerName}-${idx}`}
                name={playerName}
                position={idx === 0 ? 'left' : 'right'}
              />
            ))
          ) : (
            <div className="size-24 mb-5 rounded-full bg-gradient-to-b from-[#F5D77A] via-[#D4AF37] to-[#B58E22] text-navy-950 flex items-center justify-center shadow-[0_12px_28px_rgba(212,175,55,0.45)]">
              <Trophy className="w-11 h-11" />
            </div>
          )}
        </div>

        {/* Main Liquid Glass card */}
        <div
          data-glass-host
          className="relative z-10 isolate rounded-[28px] overflow-hidden text-white border border-gold/55 bg-navy-950/76 backdrop-blur-xl shadow-[0_24px_60px_rgba(4,12,28,0.72),inset_0_1px_1px_rgba(255,255,255,0.26)]"
        >
          <GlassLayer
            material="clear"
            swell={false}
            pull={false}
            blur={14}
            tint={0.7}
            optics={{
              tintColor: '#0B1F3A',
              borderColor: '#D4AF37',
              borderAlpha: payload.intensity === 'championship' ? 0.72 : 0.5,
              borderWidth: 1.5,
              bendMode: 'bezel',
              refraction: 1.8,
              dispersion: 0.45,
              rimShine: 0.85,
              saturation: 1.35,
              shadowFlush: true,
            }}
          />

          <div className="relative z-30 pt-[88px] sm:pt-[94px] px-5 pb-4 flex flex-col items-center text-center">
            {/* Floating pill row */}
            <div className="w-full flex items-center justify-between gap-2 mb-3">
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/10 backdrop-blur-md border border-white/20 text-[11px] font-bold text-white/95 shadow-[inset_0_1px_0_rgba(255,255,255,0.22)] truncate">
                {payload.courtName} · {payload.matchLabel}
              </span>
              <GlassButton
                size="sm"
                material="clear"
                tint={0.25}
                pull={false}
                onClick={onClose}
                aria-label="Đóng thông báo kết quả"
                className="!size-9 !px-0 rounded-full text-white border border-white/25 bg-white/12"
              >
                <X className="w-4 h-4" />
              </GlassButton>
            </div>

            {/* Metallic gold achievement pill */}
            <div className="inline-flex items-center gap-1.5 bg-gradient-to-b from-[#F5D77A] via-[#D4AF37] to-[#B58E22] text-navy-950 font-extrabold text-[11.5px] tracking-wide uppercase px-4 py-1.5 rounded-full shadow-[0_6px_18px_rgba(212,175,55,0.38),inset_0_1px_0_rgba(255,255,255,0.6)]">
              <Trophy className="w-3.5 h-3.5 shrink-0" />
              <span>{payload.badgeText}</span>
            </div>

            {/* Winner pair name */}
            <h2 className="font-display text-[30px] sm:text-[32px] font-extrabold leading-tight mt-2 text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.45)]">
              {payload.winnerName}
            </h2>

            {/* Personalized congrats badge */}
            {payload.isUserWinner && payload.myPlayerName && (
              <div className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-live/20 border border-live/45 px-2.5 py-0.5 text-[12px] font-extrabold text-live-dark-ink">
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                <span>Chúc mừng {payload.myPlayerName}!</span>
              </div>
            )}

            {/* Liquid Glass scoreboard capsule */}
            <div
              data-glass-host
              className="relative isolate mt-3.5 w-full rounded-[28px] px-5 py-3.5 border border-white/25 bg-white/8 shadow-[0_10px_28px_rgba(0,0,0,0.32),inset_0_1px_1px_rgba(255,255,255,0.28)] overflow-hidden"
            >
              <GlassLayer
                material="clear"
                swell={false}
                pull={false}
                blur={6}
                tint={0.28}
                optics={{
                  tintColor: '#102A4C',
                  borderColor: '#FFFFFF',
                  borderAlpha: 0.3,
                  borderWidth: 1,
                  bendMode: 'bezel',
                  refraction: 1.65,
                  dispersion: 0.35,
                  rimShine: 0.92,
                  saturation: 1.25,
                }}
              />
              <div className="relative z-20">
                <div className="font-display text-[40px] font-extrabold leading-none tabular-nums">
                  <span className="text-gold">{payload.winnerScore}</span>
                  <span className="text-white/45 mx-2.5">–</span>
                  <span className="text-white/90">{payload.loserScore}</span>
                </div>
                <div className="text-[12.5px] font-semibold text-white/80 mt-1.5">
                  Thắng cặp {payload.loserName}
                </div>
              </div>
            </div>

            {/* Glowing gold 6-second countdown bar */}
            <div className="mt-4 w-full h-[5px] rounded-full bg-white/12 overflow-hidden">
              <div
                ref={progressRef}
                className="h-full w-full rounded-full bg-gradient-to-r from-[#B58E22] via-gold to-[#FDE68A] shadow-[0_0_10px_rgba(212,175,55,0.75)]"
              />
            </div>

            {/* Bottom row */}
            <div className="mt-3 w-full flex items-center justify-between gap-2">
              <span className="text-[11.5px] font-semibold text-white/65">
                Tự đóng sau {autoDismissSec}s
              </span>
              <GlassButton
                size="sm"
                material="clear"
                tint={0.3}
                onClick={onClose}
                className="!h-9 !px-5 rounded-full text-white font-extrabold border border-white/25 bg-white/14"
              >
                Đóng
              </GlassButton>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

/**
 * Watches real-time tournament state and shows queued MatchWinnerModal popups
 * on spectator/player devices whenever a match newly finishes.
 */
export const MatchWinnerPopup: React.FC = () => {
  const location = useLocation();
  const { db, loading, myPlayer, isRefereeKiosk, heldCourtId } =
    useTournament();

  const isSuppressed =
    isRefereeKiosk ||
    heldCourtId !== null ||
    location.pathname.startsWith('/referee') ||
    location.pathname.startsWith('/admin');

  const initializedRef = useRef(false);
  const prevStatusesRef = useRef<Record<string, MatchStatus>>({});
  const seenFinishedRef = useRef<Set<string>>(readSeenFinishedFromSession());

  const [queue, setQueue] = useState<CelebrationPayload[]>([]);

  useEffect(() => {
    if (isSuppressed) {
      setQueue([]);
    }
  }, [isSuppressed]);

  useEffect(() => {
    if (loading) return;

    if (!initializedRef.current) {
      const nextStatuses: Record<string, MatchStatus> = {};
      const syncedSeen = new Set(seenFinishedRef.current);
      const allMatches = Object.values(db.matches);

      for (const m of allMatches) {
        nextStatuses[m.id] = m.status;
        if (m.status === 'finished') {
          syncedSeen.add(m.id);
        } else {
          syncedSeen.delete(m.id);
        }
      }

      prevStatusesRef.current = nextStatuses;
      seenFinishedRef.current = syncedSeen;
      writeSeenFinishedToSession(syncedSeen);
      initializedRef.current = true;
      return;
    }

    const { newlyFinished, nextStatuses, nextSeenFinished } =
      diffFinishedMatches(
        db.matches,
        prevStatusesRef.current,
        seenFinishedRef.current
      );

    prevStatusesRef.current = nextStatuses;
    seenFinishedRef.current = nextSeenFinished;
    writeSeenFinishedToSession(nextSeenFinished);

    if (!isSuppressed && newlyFinished.length > 0) {
      const payloads = newlyFinished
        .map((m) => buildCelebrationPayload(m, db, myPlayer))
        .filter((item): item is CelebrationPayload => item !== null);

      if (payloads.length > 0) {
        setQueue((prev) => {
          const existingIds = new Set(prev.map((p) => p.id));
          const appended = payloads.filter((p) => !existingIds.has(p.id));
          return appended.length > 0 ? [...prev, ...appended] : prev;
        });
      }
    }
  }, [loading, db, isSuppressed, myPlayer]);

  return (
    <MatchWinnerModal
      payload={isSuppressed ? null : (queue[0] ?? null)}
      onClose={() => setQueue((prev) => prev.slice(1))}
    />
  );
};
