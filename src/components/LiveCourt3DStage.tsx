import React, { useId, useRef } from 'react';
import type { CourtBox } from '../lib/badminton';
import { gsap, prefersReducedMotion, useGSAP } from '../lib/motion';
import type { ResolvedPairResult } from '../lib/tournament';
import type { CourtId, CourtScreenState, Side } from '../types/tournament';
import { ShuttleIcon } from './ShuttleIcon';

export interface LiveCourt3DStageProps {
  courtId: CourtId;
  screenState: CourtScreenState;
  leftSide: Side;
  rightSide: Side;
  leftPair: ResolvedPairResult;
  rightPair: ResolvedPairResult;
  scoreLeft: number;
  scoreRight: number;
  servingSide: Side | null;
  serverBox: CourtBox | null;
  serverNameLeft: string | null;
  serverNameRight: string | null;
  matchPointSide: Side | null;
  lastScoringSide: Side | null;
  pointTrigger: number;
}

const CX = 180;
const CY = 114;
const UX = 88;
const UY = -32;
const VX = 42;
const VY = 24;
const NET_HEIGHT = 34;

function iso(u: number, v: number, z = 0): [number, number] {
  return [CX + u * UX + v * VX, CY + u * UY + v * VY - z];
}

function poly(pts: [number, number][]): string {
  return pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
}

function lineProps(u1: number, v1: number, u2: number, v2: number) {
  const [x1, y1] = iso(u1, v1);
  const [x2, y2] = iso(u2, v2);
  return { x1: x1.toFixed(1), y1: y1.toFixed(1), x2: x2.toFixed(1), y2: y2.toFixed(1) };
}

function getShortServerName(fullName: string | null): string | null {
  if (!fullName) return null;
  const parts = fullName.trim().split(/\s+/);
  return parts[parts.length - 1] ?? fullName;
}

export const LiveCourt3DStage: React.FC<LiveCourt3DStageProps> = ({
  screenState,
  leftSide,
  rightSide,
  leftPair,
  rightPair,
  scoreLeft,
  scoreRight,
  servingSide,
  serverBox,
  serverNameLeft,
  serverNameRight,
  matchPointSide,
  lastScoringSide,
  pointTrigger,
}) => {
  const rawUid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const spotlightId = `spotlight-${rawUid}`;
  const matGradId = `matGrad-${rawUid}`;
  const serveGlowId = `serveGlow-${rawUid}`;
  const netMeshId = `netMesh-${rawUid}`;
  const trailL2RGradId = `trailL2R-${rawUid}`;
  const trailR2LGradId = `trailR2L-${rawUid}`;
  const shuttleGlowId = `shuttleGlow-${rawUid}`;

  const stageRef = useRef<HTMLDivElement>(null);
  const shuttleRef = useRef<SVGGElement>(null);
  const shadowRef = useRef<SVGEllipseElement>(null);
  const pathL2RRef = useRef<SVGPathElement>(null);
  const pathR2LRef = useRef<SVGPathElement>(null);
  const trailL2RRef = useRef<SVGPathElement>(null);
  const trailR2LRef = useRef<SVGPathElement>(null);
  const flashLeftRef = useRef<SVGPolygonElement>(null);
  const flashRightRef = useRef<SVGPolygonElement>(null);
  const rippleRef = useRef<SVGEllipseElement>(null);
  const scoreLeftRef = useRef<HTMLDivElement>(null);
  const scoreRightRef = useRef<HTMLDivElement>(null);

  const prevPointTriggerRef = useRef<number>(pointTrigger);

  // Continuous live rally / handoff shuttle flight loop
  useGSAP(
    () => {
      const shuttle = shuttleRef.current;
      const shadow = shadowRef.current;
      const pathL2R = pathL2RRef.current;
      const pathR2L = pathR2LRef.current;
      const trailL2R = trailL2RRef.current;
      const trailR2L = trailR2LRef.current;

      if (!shuttle || !shadow || !pathL2R || !pathR2L || !trailL2R || !trailR2L) return;

      gsap.killTweensOf([shuttle, shadow, trailL2R, trailR2L]);

      if (prefersReducedMotion()) {
        gsap.set(shuttle, { x: 180, y: 58, rotation: -12, opacity: screenState === 'completed' ? 0.45 : 0.95 });
        gsap.set(shadow, { cx: 180, cy: 112, opacity: 0.25 });
        gsap.set([trailL2R, trailR2L], { opacity: 0 });
        return;
      }

      if (screenState === 'in_progress') {
        gsap.set(shuttle, { opacity: 1 });
        gsap.set(shadow, { opacity: 0.34 });
        gsap.set(trailL2R, { strokeDashoffset: 34, opacity: 0 });
        gsap.set(trailR2L, { strokeDashoffset: 34, opacity: 0 });

        const tl = gsap.timeline({ repeat: -1, repeatDelay: 0.25 });

        // Leg 1: Left -> Right over net
        tl.set(trailL2R, { strokeDashoffset: 34, opacity: 0 })
          .to(
            shuttle,
            {
              duration: 1.32,
              ease: 'power1.inOut',
              motionPath: {
                path: pathL2R,
                align: pathL2R,
                alignOrigin: [0.5, 0.5],
                autoRotate: true,
              },
            },
            0
          )
          .to(
            shadow,
            {
              duration: 1.32,
              ease: 'power1.inOut',
              attr: { cx: 244, cy: 84, rx: 8.5, ry: 4.5 },
            },
            0
          )
          .to(trailL2R, { opacity: 0.92, duration: 0.16, ease: 'power1.out' }, 0.04)
          .to(trailL2R, { strokeDashoffset: -102, duration: 1.24, ease: 'power1.inOut' }, 0.04)
          .to(trailL2R, { opacity: 0, duration: 0.25, ease: 'power1.in' }, 1.08)

          // Brief pause on contact before return stroke
          .to({}, { duration: 0.18 })

          // Leg 2: Right -> Left back over net
          .set(trailR2L, { strokeDashoffset: 34, opacity: 0 })
          .to(
            shuttle,
            {
              duration: 1.32,
              ease: 'power1.inOut',
              motionPath: {
                path: pathR2L,
                align: pathR2L,
                alignOrigin: [0.5, 0.5],
                autoRotate: true,
              },
            },
            '+=0'
          )
          .to(
            shadow,
            {
              duration: 1.32,
              ease: 'power1.inOut',
              attr: { cx: 118, cy: 130, rx: 9.5, ry: 5 },
            },
            '<'
          )
          .to(trailR2L, { opacity: 0.92, duration: 0.16, ease: 'power1.out' }, '<0.04')
          .to(trailR2L, { strokeDashoffset: -102, duration: 1.24, ease: 'power1.inOut' }, '<')
          .to(trailR2L, { opacity: 0, duration: 0.25, ease: 'power1.in' }, '>-0.24');

        const handleVisibility = () => {
          if (document.hidden) tl.pause();
          else tl.resume();
        };
        document.addEventListener('visibilitychange', handleVisibility);
        return () => {
          document.removeEventListener('visibilitychange', handleVisibility);
          tl.kill();
        };
      }

      if (screenState === 'handoff') {
        gsap.set([trailL2R, trailR2L], { opacity: 0 });
        gsap.set(shuttle, { x: 180, y: 66, rotation: -18, opacity: 0.95 });
        gsap.set(shadow, { attr: { cx: 180, cy: 114, rx: 9, ry: 4.8 }, opacity: 0.26 });

        const hoverTl = gsap.timeline({ repeat: -1, yoyo: true });
        hoverTl
          .to(shuttle, { y: 58, duration: 1.35, ease: 'sine.inOut' }, 0)
          .to(shadow, { opacity: 0.16, attr: { rx: 7.5, ry: 4 }, duration: 1.35, ease: 'sine.inOut' }, 0);

        const handleVisibility = () => {
          if (document.hidden) hoverTl.pause();
          else hoverTl.resume();
        };
        document.addEventListener('visibilitychange', handleVisibility);
        return () => {
          document.removeEventListener('visibilitychange', handleVisibility);
          hoverTl.kill();
        };
      }

      // waiting or completed
      gsap.set([trailL2R, trailR2L], { opacity: 0 });
      gsap.set(shuttle, {
        x: 180,
        y: 72,
        rotation: -14,
        opacity: screenState === 'completed' ? 0.55 : 0.78,
      });
      gsap.set(shadow, { attr: { cx: 180, cy: 115, rx: 8.5, ry: 4.2 }, opacity: 0.2 });
    },
    { scope: stageRef, dependencies: [screenState] }
  );

  // Score burst + half-court flash + landing ripple on point scored
  useGSAP(
    () => {
      const prev = prevPointTriggerRef.current;
      prevPointTriggerRef.current = pointTrigger;

      if (pointTrigger <= prev || !lastScoringSide || prefersReducedMotion()) return;

      const scoredLeft = lastScoringSide === leftSide;
      const flashEl = scoredLeft ? flashLeftRef.current : flashRightRef.current;
      const scoreEl = scoredLeft ? scoreLeftRef.current : scoreRightRef.current;
      const rippleEl = rippleRef.current;

      if (flashEl) {
        gsap.fromTo(
          flashEl,
          { opacity: 0.62 },
          { opacity: 0, duration: 0.8, ease: 'power2.out' }
        );
      }

      if (scoreEl) {
        gsap.fromTo(
          scoreEl,
          { scale: 1.24 },
          { scale: 1, duration: 0.32, ease: 'back.out(2)', clearProps: 'transform' }
        );
      }

      if (rippleEl) {
        // Impact lands on opponent's half
        const [rx, ry] = scoredLeft ? iso(0.55, -0.15) : iso(-0.55, 0.15);
        gsap.fromTo(
          rippleEl,
          {
            attr: { cx: rx, cy: ry, rx: 6, ry: 3.2 },
            opacity: 0.88,
          },
          {
            attr: { cx: rx, cy: ry, rx: 28, ry: 15 },
            opacity: 0,
            duration: 0.68,
            ease: 'power2.out',
          }
        );
      }
    },
    { scope: stageRef, dependencies: [pointTrigger, lastScoringSide, leftSide] }
  );

  // Geometry coordinates
  const apronPts = [iso(-1.14, -1.18), iso(1.14, -1.18), iso(1.14, 1.18), iso(-1.14, 1.18)];
  const shadowPts = apronPts.map(([x, y]): [number, number] => [x, y + 9]);
  const bevelLeftPts = [
    iso(-1.14, 1.18, 0),
    iso(1.14, 1.18, 0),
    iso(1.14, 1.18, -6),
    iso(-1.14, 1.18, -6),
  ];
  const bevelRightPts = [
    iso(1.14, -1.18, 0),
    iso(1.14, 1.18, 0),
    iso(1.14, 1.18, -6),
    iso(1.14, -1.18, -6),
  ];

  const leftHalfPts = [iso(-1, -1), iso(0, -1), iso(0, 1), iso(-1, 1)];
  const rightHalfPts = [iso(0, -1), iso(1, -1), iso(1, 1), iso(0, 1)];

  // Determine active serving quadrant polygon
  let serveBoxPts: [number, number][] | null = null;
  if (screenState === 'in_progress' && servingSide && serverBox) {
    const servingLeft = servingSide === leftSide;
    if (servingLeft) {
      // Facing +u: Right box = v [0, 1], Left box = v [-1, 0]
      const [vMin, vMax] = serverBox === 'right' ? [0, 1] : [-1, 0];
      serveBoxPts = [iso(-1, vMin), iso(-0.3, vMin), iso(-0.3, vMax), iso(-1, vMax)];
    } else {
      // Facing -u: Right box = v [-1, 0], Left box = v [0, 1]
      const [vMin, vMax] = serverBox === 'right' ? [-1, 0] : [0, 1];
      serveBoxPts = [iso(0.3, vMin), iso(1, vMin), iso(1, vMax), iso(0.3, vMax)];
    }
  }

  // Net posts & mesh polygon
  const netFarBase = iso(0, -1.06, 0);
  const netFarTop = iso(0, -1.06, NET_HEIGHT);
  const netNearBase = iso(0, 1.06, 0);
  const netNearTop = iso(0, 1.06, NET_HEIGHT);
  const netMeshPts = [netFarTop, netNearTop, netNearBase, netFarBase];
  const netRibbonFar = iso(0, -1.06, NET_HEIGHT - 4);
  const netRibbonNear = iso(0, 1.06, NET_HEIGHT - 4);

  const spotlightColor =
    screenState === 'in_progress'
      ? '#22c55e'
      : screenState === 'handoff'
      ? '#f59e0b'
      : screenState === 'completed'
      ? '#d4af37'
      : '#3b82f6';

  const leftServing = servingSide === leftSide;
  const rightServing = servingSide === rightSide;
  const shortServerLeft = getShortServerName(serverNameLeft);
  const shortServerRight = getShortServerName(serverNameRight);

  return (
    <div
      ref={stageRef}
      className="relative h-[168px] sm:h-[180px] w-full overflow-hidden bg-gradient-to-b from-navy-900/70 via-navy-950 to-navy-950 select-none"
    >
      {/* Subtle Stadium Radial Backdrop */}
      <svg
        viewBox="0 0 360 192"
        preserveAspectRatio="xMidYMid meet"
        className="w-full h-full block"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id={spotlightId} cx="50%" cy="54%" r="54%">
            <stop offset="0%" stopColor={spotlightColor} stopOpacity="0.28" />
            <stop offset="55%" stopColor={spotlightColor} stopOpacity="0.08" />
            <stop offset="100%" stopColor="#0b1f3a" stopOpacity="0" />
          </radialGradient>

          <linearGradient id={matGradId} x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#125b3d" />
            <stop offset="50%" stopColor="#197852" />
            <stop offset="100%" stopColor="#219366" />
          </linearGradient>

          <radialGradient id={serveGlowId} cx="50%" cy="50%" r="70%">
            <stop offset="0%" stopColor="#4ade80" stopOpacity="0.46" />
            <stop offset="100%" stopColor="#22c55e" stopOpacity="0.08" />
          </radialGradient>

          <pattern id={netMeshId} width="5" height="5" patternUnits="userSpaceOnUse">
            <path
              d="M 0 0 L 5 5 M 5 0 L 0 5"
              stroke="#e2e8f0"
              strokeOpacity="0.34"
              strokeWidth="0.65"
            />
          </pattern>

          <linearGradient id={trailL2RGradId} x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#d4af37" stopOpacity="0.1" />
            <stop offset="55%" stopColor="#facc15" stopOpacity="0.7" />
            <stop offset="100%" stopColor="#fef9c3" stopOpacity="1" />
          </linearGradient>

          <linearGradient id={trailR2LGradId} x1="100%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#d4af37" stopOpacity="0.1" />
            <stop offset="55%" stopColor="#facc15" stopOpacity="0.7" />
            <stop offset="100%" stopColor="#fef9c3" stopOpacity="1" />
          </linearGradient>

          <radialGradient id={shuttleGlowId} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#fef9c3" stopOpacity="0.65" />
            <stop offset="65%" stopColor="#fde047" stopOpacity="0.2" />
            <stop offset="100%" stopColor="#fde047" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Stadium Ambient Halo */}
        <ellipse cx="180" cy="106" rx="164" ry="86" fill={`url(#${spotlightId})`} />

        {/* Drop shadow */}
        <polygon points={poly(shadowPts)} fill="#020813" fillOpacity="0.55" />

        {/* 3D Bevel Sides */}
        <polygon points={poly(bevelLeftPts)} fill="#0c3c29" />
        <polygon points={poly(bevelRightPts)} fill="#082e20" />

        {/* Outer Emerald Court Mat */}
        <polygon
          points={poly(apronPts)}
          fill={`url(#${matGradId})`}
          stroke="#2fa778"
          strokeOpacity="0.38"
          strokeWidth="0.9"
        />

        {/* Serving Box Spotlight (subtle glowing quadrant) */}
        {serveBoxPts && <polygon points={poly(serveBoxPts)} fill={`url(#${serveGlowId})`} />}

        {/* BWF Doubles Court Lines */}
        <g stroke="#e6fbf1" strokeOpacity="0.82" strokeWidth="1.15" strokeLinecap="round">
          {/* Outer doubles boundary */}
          <polygon points={poly([iso(-1, -1), iso(1, -1), iso(1, 1), iso(-1, 1)])} fill="none" />
          {/* Singles sidelines */}
          <line {...lineProps(-1, -0.84, 1, -0.84)} strokeOpacity="0.58" />
          <line {...lineProps(-1, 0.84, 1, 0.84)} strokeOpacity="0.58" />
          {/* Doubles long service lines */}
          <line {...lineProps(-0.88, -1, -0.88, 1)} strokeOpacity="0.62" />
          <line {...lineProps(0.88, -1, 0.88, 1)} strokeOpacity="0.62" />
          {/* Short service lines */}
          <line {...lineProps(-0.3, -1, -0.3, 1)} />
          <line {...lineProps(0.3, -1, 0.3, 1)} />
          {/* Center service lines */}
          <line {...lineProps(-1, 0, -0.3, 0)} />
          <line {...lineProps(0.3, 0, 1, 0)} />
          {/* Net baseline tick */}
          <line {...lineProps(0, -1, 0, 1)} strokeOpacity="0.4" strokeDasharray="2 2" />
        </g>

        {/* Score Celebration Flashes & Impact Ripple */}
        <polygon ref={flashLeftRef} points={poly(leftHalfPts)} fill="#4ade80" opacity={0} />
        <polygon ref={flashRightRef} points={poly(rightHalfPts)} fill="#4ade80" opacity={0} />
        <ellipse
          ref={rippleRef}
          cx="180"
          cy="114"
          rx="10"
          ry="5"
          fill="none"
          stroke="#fde047"
          strokeWidth="1.8"
          opacity={0}
        />

        {/* Shuttle Floor Shadow */}
        <ellipse
          ref={shadowRef}
          cx="118"
          cy="130"
          rx="9"
          ry="4.8"
          fill="#04150e"
          opacity={0.28}
        />

        {/* 3D Stadium Net */}
        <g>
          {/* Net mesh */}
          <polygon points={poly(netMeshPts)} fill={`url(#${netMeshId})`} />
          {/* White top net tape */}
          <polygon
            points={poly([netFarTop, netNearTop, netRibbonNear, netRibbonFar])}
            fill="#f8fafc"
            fillOpacity="0.92"
          />
          <line
            x1={netFarTop[0]}
            y1={netFarTop[1]}
            x2={netNearTop[0]}
            y2={netNearTop[1]}
            stroke="#ffffff"
            strokeWidth="2.1"
            strokeLinecap="round"
          />
          {/* Far post */}
          <line
            x1={netFarBase[0]}
            y1={netFarBase[1]}
            x2={netFarTop[0]}
            y2={netFarTop[1]}
            stroke="#cbd5e1"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <circle cx={netFarBase[0]} cy={netFarBase[1]} r="2" fill="#0f172a" stroke="#94a3b8" strokeWidth="1" />
          {/* Near post */}
          <line
            x1={netNearBase[0]}
            y1={netNearBase[1]}
            x2={netNearTop[0]}
            y2={netNearTop[1]}
            stroke="#e2e8f0"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <circle cx={netNearBase[0]} cy={netNearBase[1]} r="2.2" fill="#0f172a" stroke="#cbd5e1" strokeWidth="1" />
        </g>

        {/* Flight Paths (Guides + Golden Trails) */}
        <path
          ref={pathL2RRef}
          d="M 118 122 Q 178 4 244 76"
          fill="none"
          stroke="none"
        />
        <path
          ref={pathR2LRef}
          d="M 244 76 Q 180 6 118 122"
          fill="none"
          stroke="none"
        />

        <path
          ref={trailL2RRef}
          d="M 118 122 Q 178 4 244 76"
          fill="none"
          stroke={`url(#${trailL2RGradId})`}
          strokeWidth="3.2"
          strokeLinecap="round"
          pathLength={100}
          strokeDasharray="34 100"
          strokeDashoffset="34"
          opacity={0}
        />
        <path
          ref={trailR2LRef}
          d="M 244 76 Q 180 6 118 122"
          fill="none"
          stroke={`url(#${trailR2LGradId})`}
          strokeWidth="3.2"
          strokeLinecap="round"
          pathLength={100}
          strokeDasharray="34 100"
          strokeDashoffset="34"
          opacity={0}
        />

        {/* Vector Flying Shuttlecock (centered at 0,0, oriented +X for MotionPath autoRotate) */}
        <g ref={shuttleRef} transform="translate(180, 62)">
          <circle cx="0" cy="0" r="14" fill={`url(#${shuttleGlowId})`} />
          {/* Feather skirt */}
          <polygon
            points="2,-3.2 -9.5,-6.4 -7.8,0 -9.5,6.4 2,3.2"
            fill="#f8fafc"
            stroke="#cbd5e1"
            strokeWidth="0.7"
            strokeLinejoin="round"
          />
          <line x1="-8.5" y1="-3" x2="2" y2="-1.2" stroke="#94a3b8" strokeWidth="0.6" />
          <line x1="-8.5" y1="3" x2="2" y2="1.2" stroke="#94a3b8" strokeWidth="0.6" />
          <line x1="-7.8" y1="0" x2="2" y2="0" stroke="#94a3b8" strokeWidth="0.6" />
          {/* Gold collar band */}
          <line x1="2" y1="-3.1" x2="2" y2="3.1" stroke="#d4af37" strokeWidth="1.2" strokeLinecap="round" />
          {/* Cork tip */}
          <path
            d="M 2,-3.2 A 4.2,3.2 0 0 1 2,3.2 Z"
            fill="#fef3c7"
            stroke="#d4af37"
            strokeWidth="0.8"
          />
        </g>
      </svg>

      {/* Left Frosted Glass Score Panel */}
      <div
        className={`absolute left-0 top-1/2 -translate-y-1/2 w-[104px] sm:w-[118px] rounded-r-[16px] border border-l-0 px-2.5 py-2 backdrop-blur-[14px] shadow-[inset_0_1px_0_rgba(255,255,255,0.26),0_8px_20px_rgba(0,0,0,0.28)] transition-colors ${
          matchPointSide === leftSide
            ? 'bg-navy-950/76 border-gold/85'
            : leftServing
            ? 'bg-navy-950/72 border-live/65'
            : 'bg-navy-950/64 border-white/18'
        }`}
      >
        <div className="min-w-0">
          {leftPair.pair ? (
            <div className="text-[11.5px] sm:text-[12.5px] font-bold text-white leading-[1.2]">
              <div className="truncate">{leftPair.pair.players[0]}</div>
              <div className="truncate">{leftPair.pair.players[1]}</div>
            </div>
          ) : (
            <div className="text-[11.5px] font-extrabold text-ink-on-dark leading-tight line-clamp-2">
              {leftPair.placeholder}
            </div>
          )}
        </div>

        <div
          ref={scoreLeftRef}
          className={`font-display text-[38px] sm:text-[44px] font-extrabold tabular-nums leading-none mt-1.5 ${
            leftServing ? 'text-live-dark-ink' : 'text-white'
          }`}
        >
          {String(scoreLeft).padStart(2, '0')}
        </div>

        <div className="mt-1 flex items-center gap-1 text-[10.5px] font-bold">
          {leftServing ? (
            <span className="inline-flex items-center gap-1 text-live-dark-ink truncate">
              <ShuttleIcon className="w-3 h-3 shrink-0" />
              <span className="truncate">{shortServerLeft ?? 'Đang giao'}</span>
            </span>
          ) : (
            <span className="text-ink-on-dark-muted truncate">
              {screenState === 'in_progress' ? 'Đỡ giao' : leftPair.pair?.id ?? 'Đội A'}
            </span>
          )}
        </div>
      </div>

      {/* Right Frosted Glass Score Panel */}
      <div
        className={`absolute right-0 top-1/2 -translate-y-1/2 w-[104px] sm:w-[118px] rounded-l-[16px] border border-r-0 px-2.5 py-2 text-right backdrop-blur-[14px] shadow-[inset_0_1px_0_rgba(255,255,255,0.26),0_8px_20px_rgba(0,0,0,0.28)] transition-colors ${
          matchPointSide === rightSide
            ? 'bg-navy-950/76 border-gold/85'
            : rightServing
            ? 'bg-navy-950/72 border-live/65'
            : 'bg-navy-950/64 border-white/18'
        }`}
      >
        <div className="min-w-0">
          {rightPair.pair ? (
            <div className="text-[11.5px] sm:text-[12.5px] font-bold text-white leading-[1.2]">
              <div className="truncate">{rightPair.pair.players[0]}</div>
              <div className="truncate">{rightPair.pair.players[1]}</div>
            </div>
          ) : (
            <div className="text-[11.5px] font-extrabold text-ink-on-dark leading-tight line-clamp-2">
              {rightPair.placeholder}
            </div>
          )}
        </div>

        <div
          ref={scoreRightRef}
          className={`font-display text-[38px] sm:text-[44px] font-extrabold tabular-nums leading-none mt-1.5 ${
            rightServing ? 'text-live-dark-ink' : 'text-white'
          }`}
        >
          {String(scoreRight).padStart(2, '0')}
        </div>

        <div className="mt-1 flex items-center justify-end gap-1 text-[10.5px] font-bold">
          {rightServing ? (
            <span className="inline-flex items-center gap-1 text-live-dark-ink truncate">
              <span className="truncate">{shortServerRight ?? 'Đang giao'}</span>
              <ShuttleIcon className="w-3 h-3 shrink-0" />
            </span>
          ) : (
            <span className="text-ink-on-dark-muted truncate">
              {screenState === 'in_progress' ? 'Đỡ giao' : rightPair.pair?.id ?? 'Đội B'}
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
