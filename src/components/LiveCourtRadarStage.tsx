import React, { useLayoutEffect, useMemo, useRef } from 'react';
import type { CourtId, CourtScreenState, Side } from '../types/tournament';
import type { ReplayedSetState } from '../lib/badminton';
import { gsap, prefersReducedMotion, useGSAP } from '../lib/motion';
import type { ResolvedPairResult } from '../lib/tournament';

export type CourtViewMode = '3d' | 'radar';

export interface LiveCourtRadarStageProps {
  courtId: CourtId;
  screenState: CourtScreenState;
  leftSide: Side;
  rightSide: Side;
  leftPair: ResolvedPairResult;
  rightPair: ResolvedPairResult;
  scoreLeft: number;
  scoreRight: number;
  replayed: ReplayedSetState | null;
  matchPointSide: Side | null;
  lastScoringSide: Side | null;
  pointTrigger: number;
}

type BoxSlot = 'left-top' | 'left-bottom' | 'right-top' | 'right-bottom';

interface BoxCoord {
  rx: number;
  ry: number;
  rw: number;
  rh: number;
  cx: number;
  cy: number;
  leftPct: string;
  topPct: string;
}

const BOX_COORDS: Record<BoxSlot, BoxCoord> = {
  // Left half (facing right toward net): top = Left/Odd, bottom = Right/Even
  'left-top': {
    rx: 34,
    ry: 14,
    rw: 102,
    rh: 84,
    cx: 85,
    cy: 56,
    leftPct: '23.6%',
    topPct: '28.6%',
  },
  'left-bottom': {
    rx: 34,
    ry: 98,
    rw: 102,
    rh: 84,
    cx: 85,
    cy: 140,
    leftPct: '23.6%',
    topPct: '71.4%',
  },
  // Right half (facing left toward net): top = Right/Even, bottom = Left/Odd
  'right-top': {
    rx: 224,
    ry: 14,
    rw: 102,
    rh: 84,
    cx: 275,
    cy: 56,
    leftPct: '76.4%',
    topPct: '28.6%',
  },
  'right-bottom': {
    rx: 224,
    ry: 98,
    rw: 102,
    rh: 84,
    cx: 275,
    cy: 140,
    leftPct: '76.4%',
    topPct: '71.4%',
  },
};

function resolveBoxSlot(
  side: Side,
  leftSide: Side,
  box: 'right' | 'left'
): BoxSlot {
  if (side === leftSide) {
    return box === 'right' ? 'left-bottom' : 'left-top';
  }
  return box === 'right' ? 'right-top' : 'right-bottom';
}

function getPlayerShortLabel(
  resolved: ResolvedPairResult,
  idx: 0 | 1,
  side: Side
): string {
  if (resolved.pair) {
    return resolved.pair.players[idx];
  }
  return `${resolved.placeholder || `Đội ${side}`} ${idx + 1}`;
}

export const LiveCourtRadarStage: React.FC<LiveCourtRadarStageProps> = ({
  courtId,
  screenState,
  leftSide,
  rightSide,
  leftPair,
  rightPair,
  scoreLeft,
  scoreRight,
  replayed,
  matchPointSide,
  lastScoringSide,
  pointTrigger,
}) => {
  const stageRef = useRef<HTMLDivElement>(null);
  const courtRef = useRef<HTMLDivElement>(null);
  const shuttleRef = useRef<SVGGElement>(null);
  const flashLeftRef = useRef<SVGRectElement>(null);
  const flashRightRef = useRef<SVGRectElement>(null);
  const scoreLeftRef = useRef<HTMLSpanElement>(null);
  const scoreRightRef = useRef<HTMLSpanElement>(null);
  const prevPositionsRef = useRef<Map<string, { x: number; y: number }>>(
    new Map()
  );
  const prevTriggerRef = useRef<number>(pointTrigger);
  const isInitialMountRef = useRef<boolean>(true);

  const isLive = screenState === 'in_progress';
  const showServeOverlay = isLive && replayed !== null;

  const posA: [0 | 1, 0 | 1] = replayed?.positions.A ?? [0, 1];
  const posB: [0 | 1, 0 | 1] = replayed?.positions.B ?? [0, 1];

  const serverSlot: BoxSlot | null =
    showServeOverlay && replayed
      ? resolveBoxSlot(replayed.servingSide, leftSide, replayed.serverBox)
      : null;

  const receiverSlot: BoxSlot | null =
    showServeOverlay && replayed
      ? resolveBoxSlot(replayed.receivingSide, leftSide, replayed.serverBox)
      : null;

  const players = useMemo(() => {
    const resolveForSide = (side: Side) => {
      const pairRes = side === leftSide ? leftPair : rightPair;
      const [rightIdx, leftIdx] = side === 'A' ? posA : posB;
      const rightSlot = resolveBoxSlot(side, leftSide, 'right');
      const leftSlot = resolveBoxSlot(side, leftSide, 'left');

      return [
        {
          key: `${side}-${rightIdx}`,
          side,
          playerIdx: rightIdx,
          name: getPlayerShortLabel(pairRes, rightIdx, side),
          slot: rightSlot,
          coord: BOX_COORDS[rightSlot],
          isServer:
            showServeOverlay &&
            replayed?.servingSide === side &&
            replayed.serverPlayerIdx === rightIdx,
          isReceiver:
            showServeOverlay &&
            replayed?.receivingSide === side &&
            replayed.receiverPlayerIdx === rightIdx,
        },
        {
          key: `${side}-${leftIdx}`,
          side,
          playerIdx: leftIdx,
          name: getPlayerShortLabel(pairRes, leftIdx, side),
          slot: leftSlot,
          coord: BOX_COORDS[leftSlot],
          isServer:
            showServeOverlay &&
            replayed?.servingSide === side &&
            replayed.serverPlayerIdx === leftIdx,
          isReceiver:
            showServeOverlay &&
            replayed?.receivingSide === side &&
            replayed.receiverPlayerIdx === leftIdx,
        },
      ];
    };

    return [...resolveForSide(leftSide), ...resolveForSide(rightSide)].sort(
      (a, b) => a.key.localeCompare(b.key)
    );
  }, [
    leftSide,
    rightSide,
    leftPair,
    rightPair,
    posA,
    posB,
    replayed,
    showServeOverlay,
  ]);

  const positionsKey = `${leftSide}:${posA.join('')}:${posB.join('')}`;

  const arcPathId = `radar-arc-${courtId}`;
  const matGradId = `radar-mat-${courtId}`;
  const serveGlowId = `radar-serve-glow-${courtId}`;

  const arcPathD = useMemo(() => {
    if (!serverSlot || !receiverSlot) return '';
    const s = BOX_COORDS[serverSlot];
    const r = BOX_COORDS[receiverSlot];
    const midX = 180;
    const midY = Math.round((s.cy + r.cy) / 2) - 24;
    return `M ${s.cx} ${s.cy} Q ${midX} ${midY} ${r.cx} ${r.cy}`;
  }, [serverSlot, receiverSlot]);

  // Smooth FLIP slide animation whenever players swap service boxes or sides flip
  useLayoutEffect(() => {
    const container = courtRef.current;
    if (!container) return;

    const cRect = container.getBoundingClientRect();
    const els = Array.from(
      container.querySelectorAll<HTMLElement>('[data-radar-player]')
    );

    const nextPositions = new Map<string, { x: number; y: number }>();
    for (const el of els) {
      const key = el.dataset.radarPlayer;
      if (!key) continue;
      const r = el.getBoundingClientRect();
      nextPositions.set(key, {
        x: r.left - cRect.left + r.width / 2,
        y: r.top - cRect.top + r.height / 2,
      });
    }

    if (!isInitialMountRef.current && !prefersReducedMotion()) {
      for (const el of els) {
        const key = el.dataset.radarPlayer;
        if (!key) continue;
        const prev = prevPositionsRef.current.get(key);
        const next = nextPositions.get(key);
        if (!prev || !next) continue;
        const dx = prev.x - next.x;
        const dy = prev.y - next.y;
        if (Math.hypot(dx, dy) > 2) {
          gsap.fromTo(
            el,
            { x: dx, y: dy },
            {
              x: 0,
              y: 0,
              duration: 0.45,
              ease: 'power3.out',
              clearProps: 'transform',
            }
          );
        }
      }
    }

    prevPositionsRef.current = nextPositions;
    isInitialMountRef.current = false;
  }, [positionsKey]);

  // Continuous shuttlecock flight along diagonal serve trajectory
  useGSAP(
    () => {
      if (
        !showServeOverlay ||
        !arcPathD ||
        !shuttleRef.current ||
        prefersReducedMotion()
      ) {
        return;
      }

      const pathEl = stageRef.current?.querySelector<SVGPathElement>(
        `#${CSS.escape(arcPathId)}`
      );
      if (!pathEl) return;

      const tween = gsap.to(shuttleRef.current, {
        duration: 1.35,
        repeat: -1,
        repeatDelay: 0.55,
        ease: 'power1.inOut',
        motionPath: {
          path: pathEl,
          align: pathEl,
          alignOrigin: [0.5, 0.5],
          autoRotate: true,
        },
      });

      const handleVisibility = () => {
        if (document.hidden) tween.pause();
        else tween.resume();
      };
      document.addEventListener('visibilitychange', handleVisibility);

      return () => {
        document.removeEventListener('visibilitychange', handleVisibility);
        tween.kill();
      };
    },
    { scope: stageRef, dependencies: [showServeOverlay, arcPathD] }
  );

  // Point-scored court flash & score number pop
  useGSAP(
    () => {
      if (pointTrigger === prevTriggerRef.current) return;
      prevTriggerRef.current = pointTrigger;
      if (prefersReducedMotion() || !lastScoringSide) return;

      const scoredOnLeft = lastScoringSide === leftSide;
      const flashEl = scoredOnLeft ? flashLeftRef.current : flashRightRef.current;
      const scoreEl = scoredOnLeft ? scoreLeftRef.current : scoreRightRef.current;

      if (flashEl) {
        gsap.fromTo(
          flashEl,
          { opacity: 0.36 },
          { opacity: 0, duration: 0.55, ease: 'power2.out' }
        );
      }

      if (scoreEl) {
        gsap.fromTo(
          scoreEl,
          { scale: 1.28 },
          {
            scale: 1,
            duration: 0.32,
            ease: 'back.out(1.7)',
            clearProps: 'transform',
          }
        );
      }
    },
    { scope: stageRef, dependencies: [pointTrigger, lastScoringSide, leftSide] }
  );

  const highlightLeft =
    (showServeOverlay && replayed?.servingSide === leftSide) ||
    matchPointSide === leftSide;
  const highlightRight =
    (showServeOverlay && replayed?.servingSide === rightSide) ||
    matchPointSide === rightSide;

  return (
    <div ref={stageRef} className="w-full">
      {/* Compact Top Scoreboard Strip */}
      <div className="px-3.5 pt-2.5 pb-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <span className="shrink-0 px-1.5 py-0.5 rounded bg-white/10 border border-white/12 text-[10px] font-extrabold text-ink-on-dark leading-none">
            {leftPair.pair?.id ?? leftSide}
          </span>
          <span className="text-[12px] font-bold text-white truncate">
            {leftPair.displayName}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0 px-1">
          <span
            ref={scoreLeftRef}
            className={`font-display text-[28px] font-extrabold tabular-nums leading-none inline-block ${
              highlightLeft ? 'text-gold' : 'text-white'
            }`}
          >
            {String(scoreLeft).padStart(2, '0')}
          </span>
          <span className="text-[10px] font-extrabold text-white/40 uppercase tracking-wide">
            VS
          </span>
          <span
            ref={scoreRightRef}
            className={`font-display text-[28px] font-extrabold tabular-nums leading-none inline-block ${
              highlightRight ? 'text-gold' : 'text-white'
            }`}
          >
            {String(scoreRight).padStart(2, '0')}
          </span>
        </div>

        <div className="flex items-center justify-end gap-2 min-w-0 flex-1">
          <span className="text-[12px] font-bold text-white truncate text-right">
            {rightPair.displayName}
          </span>
          <span className="shrink-0 px-1.5 py-0.5 rounded bg-white/10 border border-white/12 text-[10px] font-extrabold text-ink-on-dark leading-none">
            {rightPair.pair?.id ?? rightSide}
          </span>
        </div>
      </div>

      {/* Top-Down Emerald Badminton Court Radar */}
      <div className="px-3 pb-3">
        <div
          ref={courtRef}
          className="relative w-full aspect-[360/196] rounded-[12px] overflow-hidden shadow-inner border border-white/10"
        >
          <svg
            viewBox="0 0 360 196"
            className="w-full h-full block"
            role="img"
            aria-label="Sơ đồ sân cầu lông chiến thuật từ trên xuống"
          >
            <defs>
              <linearGradient id={matGradId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#178658" />
                <stop offset="100%" stopColor="#136E48" />
              </linearGradient>
              <radialGradient id={serveGlowId} cx="50%" cy="50%" r="65%">
                <stop offset="0%" stopColor="rgba(245, 215, 122, 0.42)" />
                <stop offset="100%" stopColor="rgba(212, 175, 55, 0.14)" />
              </radialGradient>
            </defs>

            {/* Emerald Mat Background */}
            <rect
              x="0"
              y="0"
              width="360"
              height="196"
              rx="10"
              fill={`url(#${matGradId})`}
            />

            {/* Point Scored Half Flash Overlays */}
            <rect
              ref={flashLeftRef}
              x="16"
              y="14"
              width="164"
              height="168"
              fill="#FDE68A"
              opacity="0"
            />
            <rect
              ref={flashRightRef}
              x="180"
              y="14"
              width="164"
              height="168"
              fill="#FDE68A"
              opacity="0"
            />

            {/* Highlighted Active Serving Box */}
            {serverSlot && (
              <rect
                x={BOX_COORDS[serverSlot].rx}
                y={BOX_COORDS[serverSlot].ry}
                width={BOX_COORDS[serverSlot].rw}
                height={BOX_COORDS[serverSlot].rh}
                fill={`url(#${serveGlowId})`}
                stroke="#F5D77A"
                strokeWidth="1.8"
              />
            )}

            {/* BWF Doubles Court Lines */}
            <g
              fill="none"
              stroke="rgba(255, 255, 255, 0.72)"
              strokeWidth="1.35"
            >
              {/* Outer doubles boundary */}
              <rect x="16" y="14" width="328" height="168" />
              {/* Singles sidelines */}
              <line x1="16" y1="26" x2="344" y2="26" />
              <line x1="16" y1="170" x2="344" y2="170" />
              {/* Doubles long service lines */}
              <line x1="34" y1="14" x2="34" y2="182" />
              <line x1="326" y1="14" x2="326" y2="182" />
              {/* Short service lines */}
              <line x1="136" y1="14" x2="136" y2="182" />
              <line x1="224" y1="14" x2="224" y2="182" />
              {/* Center service lines (left & right halves) */}
              <line x1="16" y1="98" x2="136" y2="98" />
              <line x1="224" y1="98" x2="344" y2="98" />
            </g>

            {/* Net Shadow + Bright Solid White Center Net */}
            <line
              x1="181.5"
              y1="6"
              x2="181.5"
              y2="190"
              stroke="rgba(0, 0, 0, 0.25)"
              strokeWidth="3"
            />
            <line
              x1="180"
              y1="6"
              x2="180"
              y2="190"
              stroke="#FFFFFF"
              strokeWidth="2.6"
              strokeLinecap="round"
            />
            <circle cx="180" cy="10" r="2.6" fill="#E2E8F0" />
            <circle cx="180" cy="186" r="2.6" fill="#E2E8F0" />

            {/* Diagonal Serve Trajectory Arc */}
            {showServeOverlay && arcPathD && (
              <>
                <path
                  id={arcPathId}
                  d={arcPathD}
                  fill="none"
                  stroke="#F5D77A"
                  strokeWidth="1.8"
                  strokeDasharray="5 4"
                  strokeLinecap="round"
                  opacity="0.9"
                />

                {/* Animated Mini White Shuttlecock */}
                <g ref={shuttleRef} opacity="0.98">
                  <path
                    d="M -7 -4 L 0 -1 L -7 2 Z"
                    fill="#FFFFFF"
                    stroke="rgba(15, 23, 42, 0.35)"
                    strokeWidth="0.6"
                  />
                  <circle cx="1" cy="-1" r="2.4" fill="#FDE68A" />
                </g>
              </>
            )}
          </svg>

          {/* 4 Player Position Markers (animated smoothly via GSAP FLIP) */}
          <div className="absolute inset-0 pointer-events-none">
            {players.map((p) => (
              <div
                key={p.key}
                data-radar-player={p.key}
                style={{
                  left: p.coord.leftPct,
                  top: p.coord.topPct,
                }}
                className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center gap-0.5 max-w-[92px]"
              >
                {p.isServer ? (
                  <span className="size-4 rounded-full bg-gradient-to-b from-[#FDE68A] to-[#D4AF37] ring-4 ring-gold/30 shadow-[0_0_12px_rgba(212,175,55,0.85)]" />
                ) : p.isReceiver ? (
                  <span className="size-3.5 rounded-full bg-white ring-2 ring-gold shadow-md" />
                ) : (
                  <span className="size-3 rounded-full bg-white/95 shadow" />
                )}

                <span
                  className={`text-[11px] leading-tight truncate max-w-[88px] drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)] ${
                    p.isServer
                      ? 'font-extrabold text-white'
                      : p.isReceiver
                      ? 'font-bold text-white'
                      : 'font-bold text-white/90'
                  }`}
                >
                  {p.name}
                </span>

                {p.isServer && (
                  <span className="px-1.5 py-[1px] rounded-full bg-navy-950/75 border border-gold/70 text-[8.5px] font-extrabold text-gold uppercase tracking-wider leading-none">
                    GIAO
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
