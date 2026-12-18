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
import { getPlayerInitials, getPlayerPhotoUrl } from '../lib/playerPhotos';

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

const AvatarCircle: React.FC<{ name: string }> = ({ name }) => {
  const photoUrl = getPlayerPhotoUrl(name);
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [name, photoUrl]);

  const showImg = Boolean(photoUrl) && !imgError;

  return (
    <div
      className="size-[76px] rounded-full ring-2 ring-gold shadow-lg overflow-hidden bg-navy-800 flex items-center justify-center shrink-0"
      title={name}
    >
      {showImg && photoUrl ? (
        <img
          src={photoUrl}
          alt={name}
          onError={() => setImgError(true)}
          className="size-full object-cover object-top"
        />
      ) : (
        <span className="font-display font-extrabold text-[22px] text-gold select-none">
          {getPlayerInitials(name)}
        </span>
      )}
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
        const tl = gsap.timeline();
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
      }
    },
    { scope: cardRef, dependencies: [payload?.id] }
  );

  if (!payload) return null;

  const autoDismissSec = Math.max(1, Math.round(autoDismissMs / 1000));

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-navy-950/70 backdrop-blur-[3px] flex items-center justify-center p-4"
    >
      <div
        ref={cardRef}
        role="dialog"
        aria-modal="true"
        aria-label="Thông báo kết quả trận đấu"
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-[380px] bg-navy-950 border-2 border-gold rounded-card text-white shadow-2xl overflow-hidden"
      >
        <div className="h-1 w-full bg-gradient-to-r from-gold/40 via-gold to-gold/40" />

        {/* Top header strip */}
        <div className="px-4 pt-3 pb-1 flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 border border-white/12 text-[11px] font-bold text-ink-on-dark truncate">
            {payload.courtName} · {payload.matchLabel}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng thông báo kết quả"
            className="size-9 rounded-full bg-white/10 hover:bg-white/20 text-white/85 flex items-center justify-center shrink-0 transition-colors active:scale-95"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Center celebration body */}
        <div className="px-5 pt-3 pb-4 flex flex-col items-center text-center">
          <div className="flex items-center justify-center -space-x-3 mb-3">
            {payload.winnerPair ? (
              payload.winnerPair.players.map((playerName, idx) => (
                <AvatarCircle key={`${playerName}-${idx}`} name={playerName} />
              ))
            ) : (
              <div className="size-16 rounded-full bg-gold text-navy-950 flex items-center justify-center shadow-lg">
                <Trophy className="w-8 h-8" />
              </div>
            )}
          </div>

          <div className="inline-flex items-center gap-1.5 bg-gold text-navy-950 font-extrabold text-[11px] tracking-wide uppercase px-3 py-1 rounded-full shadow-sm">
            <Trophy className="w-3.5 h-3.5 shrink-0" />
            <span>{payload.badgeText}</span>
          </div>

          <h2 className="font-display text-[28px] font-extrabold leading-tight mt-2 text-white">
            {payload.winnerName}
          </h2>

          {payload.isUserWinner && payload.myPlayerName && (
            <div className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-live/20 border border-live/40 px-2.5 py-0.5 text-[12px] font-extrabold text-live-dark-ink">
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span>Chúc mừng {payload.myPlayerName}!</span>
            </div>
          )}

          <div className="mt-3.5 w-full rounded-control bg-navy-900 border border-navy-700 px-4 py-2.5">
            <div className="font-display text-[32px] font-extrabold leading-none tabular-nums">
              <span className="text-gold">{payload.winnerScore}</span>
              <span className="text-white/40 mx-2">–</span>
              <span className="text-white/75">{payload.loserScore}</span>
            </div>
            <div className="text-[12px] font-semibold text-ink-on-dark mt-1">
              Thắng cặp {payload.loserName}
            </div>
          </div>

          <div className="mt-4 w-full flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-white/60">
              Tự đóng sau {autoDismissSec} giây
            </span>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[38px] px-4 rounded-control bg-white/12 hover:bg-white/20 text-white text-[12.5px] font-extrabold transition-colors active:scale-95"
            >
              Đóng
            </button>
          </div>
        </div>

        {/* Auto-dismiss countdown bar */}
        <div className="h-1 w-full bg-white/10">
          <div ref={progressRef} className="h-full w-full bg-gold" />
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
