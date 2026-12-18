import type { Pair, Side, TournamentDB } from '../types/tournament';
import { getPlayerInitials, getPlayerPhotoUrl, loadImageSafe } from './playerPhotos';
import { MEDAL_STRUCTURE, type MedalTier } from './seed';
import {
  computePodium,
  computeRefCounts,
  formatPairPlayers,
  getMatchTotalPoints,
  resolvePair,
} from './tournament';

export type StoryCardMode = 'podium' | 'pair' | 'solo';

export interface PairStoryStats {
  played: number;
  wins: number;
  pointsFor: number;
  pointsAgainst: number;
  pointDiff: number;
  longestStreak: number;
  playoffSummary: string;
  tier: MedalTier | null;
}

const FONT_SANS = "'Be Vietnam Pro', system-ui, -apple-system, sans-serif";
const FONT_DISPLAY = "'Barlow Condensed', 'Be Vietnam Pro', system-ui, sans-serif";

interface TierTheme {
  accent: string;
  accentSoft: string;
  accentGlow: string;
  rankText: string;
}

function getTierTheme(tier: MedalTier | null): TierTheme {
  if (!tier) {
    return {
      accent: '#D4AF37',
      accentSoft: 'rgba(212, 175, 55, 0.22)',
      accentGlow: 'rgba(212, 175, 55, 0.32)',
      rankText: 'ĐỘI HÌNH THI ĐẤU FWB OPEN 2026',
    };
  }
  if (tier.medal === 'Vàng') {
    return {
      accent: '#D4AF37',
      accentSoft: 'rgba(212, 175, 55, 0.24)',
      accentGlow: 'rgba(212, 175, 55, 0.38)',
      rankText: `HẠNG ${tier.rank} · ${tier.title.toUpperCase()}`,
    };
  }
  if (tier.medal === 'Bạc') {
    return {
      accent: '#CBD5E1',
      accentSoft: 'rgba(203, 213, 225, 0.22)',
      accentGlow: 'rgba(203, 213, 225, 0.30)',
      rankText: `HẠNG ${tier.rank} · ${tier.title.toUpperCase()}`,
    };
  }
  return {
    accent: '#F59E0B',
    accentSoft: 'rgba(245, 158, 11, 0.22)',
    accentGlow: 'rgba(245, 158, 11, 0.30)',
    rankText: `HẠNG ${tier.rank} · ${tier.title.toUpperCase()}`,
  };
}

export function computePairStats(pairId: string, db: TournamentDB): PairStoryStats {
  const allMatches = Object.values(db.matches).sort((a, b) => a.round - b.round);
  let played = 0;
  let wins = 0;
  let pointsFor = 0;
  let pointsAgainst = 0;
  let longestStreak = 0;
  const playoffParts: string[] = [];

  for (const m of allMatches) {
    if (m.status !== 'finished') continue;
    const resA = resolvePair(m.pairASource, db);
    const resB = resolvePair(m.pairBSource, db);
    let mySide: Side | null = null;
    if (resA.pair?.id === pairId) mySide = 'A';
    else if (resB.pair?.id === pairId) mySide = 'B';
    if (!mySide) continue;

    played += 1;
    if (m.winnerSide === mySide) wins += 1;

    const pts = getMatchTotalPoints(m);
    const myPts = mySide === 'A' ? pts.a : pts.b;
    const oppPts = mySide === 'A' ? pts.b : pts.a;
    pointsFor += myPts;
    pointsAgainst += oppPts;

    for (const s of m.sets ?? []) {
      let cur = 0;
      for (const winner of s.pointHistory ?? []) {
        if (winner === mySide) {
          cur += 1;
          if (cur > longestStreak) longestStreak = cur;
        } else {
          cur = 0;
        }
      }
    }

    if (m.round >= 6) {
      const shortTag =
        m.stage === 'semi_1'
          ? 'BK1'
          : m.stage === 'semi_2'
          ? 'BK2'
          : m.stage === 'final'
          ? 'CK'
          : m.stage === 'placement_34'
          ? 'H3'
          : m.stage === 'placement_56'
          ? 'H5'
          : 'PH';
      playoffParts.push(`${shortTag} ${myPts}–${oppPts}`);
    }
  }

  const podium = computePodium(db);
  const foundEntry = podium.entries.find((e) => e.pair?.id === pairId) ?? null;

  return {
    played,
    wins,
    pointsFor,
    pointsAgainst,
    pointDiff: pointsFor - pointsAgainst,
    longestStreak,
    playoffSummary:
      playoffParts.length > 0
        ? playoffParts.join('  ·  ')
        : played > 0
        ? `Vòng bảng · ${wins}/${played} trận thắng`
        : 'Chờ kết quả thi đấu ngày 20.12.2026',
    tier: foundEntry?.tier ?? null,
  };
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/**
 * Draws an image with object-cover cropping biased toward faces (verticalBias = 0.22).
 */
function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
  verticalBias = 0.22
) {
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  if (!iw || !ih) return;

  const imgRatio = iw / ih;
  const boxRatio = dw / dh;

  let sx = 0;
  let sy = 0;
  let sw = iw;
  let sh = ih;

  if (imgRatio > boxRatio) {
    sw = ih * boxRatio;
    sx = (iw - sw) * 0.5;
  } else {
    sh = iw / boxRatio;
    sy = (ih - sh) * verticalBias;
  }

  ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
}

function drawPlayerAvatar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  playerName: string,
  img: HTMLImageElement | null,
  bg1: string,
  bg2: string,
  accent: string,
  borderWidth = 7
) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius + 12, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  ctx.fill();

  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.clip();

  if (img) {
    drawCoverImage(ctx, img, cx - radius, cy - radius, radius * 2, radius * 2, 0.22);
  } else {
    const grad = ctx.createLinearGradient(cx - radius, cy - radius, cx + radius, cy + radius);
    grad.addColorStop(0, bg1);
    grad.addColorStop(1, bg2);
    ctx.fillStyle = grad;
    ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);

    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    ctx.arc(cx, cy - radius * 0.16, radius * 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(cx, cy + radius * 0.72, radius * 0.58, radius * 0.48, 0, Math.PI, 0, false);
    ctx.fill();

    const label = getPlayerInitials(playerName);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `900 ${Math.round(radius * 0.62)}px ${FONT_DISPLAY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, cx, cy + 4);
  }
  ctx.restore();

  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.strokeStyle = accent;
  ctx.lineWidth = borderWidth;
  ctx.stroke();
}

function drawCrown(ctx: CanvasRenderingContext2D, cx: number, cy: number) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.beginPath();
  ctx.moveTo(-34, 16);
  ctx.lineTo(-40, -14);
  ctx.lineTo(-16, 2);
  ctx.lineTo(0, -22);
  ctx.lineTo(16, 2);
  ctx.lineTo(40, -14);
  ctx.lineTo(34, 16);
  ctx.closePath();
  ctx.fillStyle = '#D4AF37';
  ctx.fill();
  ctx.strokeStyle = '#FEF3C7';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();
}

function drawHeader(
  ctx: CanvasRenderingContext2D,
  theme: TierTheme,
  logoImg: HTMLImageElement | null,
  db: TournamentDB,
  customSub?: string,
  withShadow = false
) {
  ctx.save();
  if (withShadow) {
    ctx.shadowColor = 'rgba(3, 10, 23, 0.78)';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 4;
  }

  ctx.save();
  ctx.beginPath();
  ctx.arc(540, 174, 52, 0, Math.PI * 2);
  ctx.fillStyle = '#0B1F3A';
  ctx.fill();
  ctx.clip();
  if (logoImg) {
    drawCoverImage(ctx, logoImg, 488, 122, 104, 104, 0.5);
  } else {
    ctx.fillStyle = theme.accent;
    ctx.font = `900 34px ${FONT_DISPLAY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('FWB', 540, 176);
  }
  ctx.restore();

  ctx.beginPath();
  ctx.arc(540, 174, 52, 0, Math.PI * 2);
  ctx.strokeStyle = theme.accent;
  ctx.lineWidth = 5;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#B8CCE4';
  ctx.font = `700 24px ${FONT_SANS}`;
  ctx.fillText(db.tournament.subtitle, 540, 270);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = `900 74px ${FONT_DISPLAY}`;
  ctx.fillText(db.tournament.title, 540, 348);

  ctx.fillStyle = theme.accent;
  ctx.font = `700 28px ${FONT_SANS}`;
  ctx.fillText(customSub || `${db.tournament.slogan}  ·  20.12.2026`, 540, 402);
  ctx.restore();
}

function createSeededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function drawFlyingShuttlecock(ctx: CanvasRenderingContext2D) {
  ctx.save();

  // Sweeping golden-amber light trail entering from top-right edge toward (892, 316)
  ctx.globalCompositeOperation = 'lighter';

  const drawRibbon = (width: number, color: string, alpha: number) => {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.moveTo(1088, 92);
    ctx.bezierCurveTo(1022, 138, 962, 224, 902, 304);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.restore();
  };

  drawRibbon(48, 'rgba(245, 158, 11, 0.16)', 1);
  drawRibbon(24, 'rgba(251, 191, 36, 0.34)', 1);
  drawRibbon(10, 'rgba(254, 240, 138, 0.72)', 1);
  drawRibbon(4, 'rgba(255, 255, 255, 0.92)', 1);

  // Secondary thin speed wisps around trail
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(1085, 68);
  ctx.quadraticCurveTo(1002, 128, 928, 252);
  ctx.strokeStyle = 'rgba(253, 224, 71, 0.42)';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(1085, 126);
  ctx.quadraticCurveTo(1018, 182, 938, 292);
  ctx.strokeStyle = 'rgba(245, 158, 11, 0.35)';
  ctx.lineWidth = 2.5;
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.restore();

  // Golden spark motes along the trail
  const sparks: [number, number, number, number][] = [
    [1048, 116, 4.5, 0.85],
    [1018, 152, 3.2, 0.75],
    [994, 140, 2.5, 0.65],
    [972, 198, 4.0, 0.85],
    [956, 238, 2.8, 0.75],
    [940, 212, 2.2, 0.6],
    [926, 272, 3.5, 0.9],
    [978, 256, 2.4, 0.55],
    [1036, 174, 2.6, 0.65],
  ];
  for (const [sx, sy, sr, sa] of sparks) {
    const sg = ctx.createRadialGradient(sx, sy, 0, sx, sy, sr * 2.8);
    sg.addColorStop(0, `rgba(255, 252, 220, ${sa})`);
    sg.addColorStop(0.45, `rgba(251, 191, 36, ${sa * 0.75})`);
    sg.addColorStop(1, 'rgba(245, 158, 11, 0)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.arc(sx, sy, sr * 2.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Soft golden aura around shuttlecock head
  const aura = ctx.createRadialGradient(892, 316, 4, 892, 316, 62);
  aura.addColorStop(0, 'rgba(254, 240, 138, 0.55)');
  aura.addColorStop(0.5, 'rgba(245, 158, 11, 0.18)');
  aura.addColorStop(1, 'rgba(245, 158, 11, 0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(892, 316, 62, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();

  // Illustrated white feathered shuttlecock tilted along flight vector (cork leading down-left, feathers trailing up-right)
  ctx.save();
  ctx.translate(888, 320);
  ctx.rotate((44 * Math.PI) / 180);

  // Feather skirt (centered on +Y axis pointing behind cork when rotated)
  const featherAngles = [-0.42, -0.28, -0.14, 0, 0.14, 0.28, 0.42];
  for (const ang of featherAngles) {
    ctx.save();
    ctx.rotate(ang);
    ctx.beginPath();
    ctx.moveTo(-4, -10);
    ctx.lineTo(-9, -62);
    ctx.quadraticCurveTo(0, -70, 9, -62);
    ctx.lineTo(4, -10);
    ctx.closePath();
    const fg = ctx.createLinearGradient(0, -10, 0, -68);
    fg.addColorStop(0, '#E2E8F0');
    fg.addColorStop(0.45, '#FFFFFF');
    fg.addColorStop(1, '#FEF9C3');
    ctx.fillStyle = fg;
    ctx.fill();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.55)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Quill rib
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.lineTo(0, -64);
    ctx.strokeStyle = 'rgba(203, 213, 225, 0.85)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  }

  // Cross-string binding ring on feather skirt
  ctx.beginPath();
  ctx.arc(0, 6, 30, -Math.PI * 0.72, -Math.PI * 0.28);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Cork collar (navy + gold band)
  ctx.beginPath();
  ctx.roundRect(-12, -13, 24, 9, 3);
  ctx.fillStyle = '#0F294D';
  ctx.fill();
  ctx.strokeStyle = '#FBBF24';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Rounded white/cream cork tip
  ctx.beginPath();
  ctx.arc(0, -4, 12, 0, Math.PI, false);
  ctx.closePath();
  const corkGrad = ctx.createRadialGradient(-4, 2, 2, 0, 0, 14);
  corkGrad.addColorStop(0, '#FFFFFF');
  corkGrad.addColorStop(0.65, '#F1F5F9');
  corkGrad.addColorStop(1, '#CBD5E1');
  ctx.fillStyle = corkGrad;
  ctx.fill();

  ctx.restore();
}

function drawPodiumArenaBackdrop(ctx: CanvasRenderingContext2D) {
  // 1. Deep night arena backdrop (navy -> midnight -> dark floor horizon)
  const sky = ctx.createLinearGradient(0, 0, 0, 880);
  sky.addColorStop(0, '#030A17');
  sky.addColorStop(0.45, '#091C3A');
  sky.addColorStop(1, '#07152B');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 1080, 880);

  // Subtle arena ceiling girder silhouette
  ctx.save();
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.06)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 56);
  ctx.quadraticCurveTo(540, 18, 1080, 56);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, 96);
  ctx.quadraticCurveTo(540, 54, 1080, 96);
  ctx.stroke();
  ctx.restore();

  // 2. Volumetric stadium spotlights from overhead floodlight rigs
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const beamConfigs = [
    { sx: 135, tx: 460, topW: 44, botW: 360, color: 'rgba(147, 197, 253, 0.13)' },
    { sx: 375, tx: 540, topW: 52, botW: 340, color: 'rgba(254, 243, 199, 0.14)' },
    { sx: 705, tx: 540, topW: 52, botW: 340, color: 'rgba(254, 243, 199, 0.14)' },
    { sx: 945, tx: 620, topW: 44, botW: 360, color: 'rgba(147, 197, 253, 0.13)' },
  ];

  for (const b of beamConfigs) {
    const beamGrad = ctx.createLinearGradient(b.sx, 0, b.tx, 1080);
    beamGrad.addColorStop(0, b.color);
    beamGrad.addColorStop(0.55, b.color.replace(/0\.\d+\)$/, '0.06)'));
    beamGrad.addColorStop(1, 'rgba(11, 31, 58, 0)');
    ctx.fillStyle = beamGrad;
    ctx.beginPath();
    ctx.moveTo(b.sx - b.topW / 2, 0);
    ctx.lineTo(b.sx + b.topW / 2, 0);
    ctx.lineTo(b.tx + b.botW / 2, 1120);
    ctx.lineTo(b.tx - b.botW / 2, 1120);
    ctx.closePath();
    ctx.fill();

    // Overhead floodlight fixture glow
    const fixtureGlow = ctx.createRadialGradient(b.sx, 14, 4, b.sx, 18, 125);
    fixtureGlow.addColorStop(0, 'rgba(255, 255, 255, 0.72)');
    fixtureGlow.addColorStop(0.28, 'rgba(254, 243, 199, 0.25)');
    fixtureGlow.addColorStop(1, 'rgba(11, 31, 58, 0)');
    ctx.fillStyle = fixtureGlow;
    ctx.beginPath();
    ctx.arc(b.sx, 18, 125, 0, Math.PI * 2);
    ctx.fill();
  }

  // Central golden halo behind 1st place
  const centerHalo = ctx.createRadialGradient(540, 740, 20, 540, 740, 480);
  centerHalo.addColorStop(0, 'rgba(212, 175, 55, 0.22)');
  centerHalo.addColorStop(0.45, 'rgba(59, 130, 246, 0.10)');
  centerHalo.addColorStop(1, 'rgba(7, 21, 43, 0)');
  ctx.fillStyle = centerHalo;
  ctx.fillRect(0, 260, 1080, 960);
  ctx.restore();

  // 3. Distant tiered stands silhouette & bokeh crowd lights (y = 500..845)
  ctx.save();
  ctx.fillStyle = 'rgba(4, 12, 26, 0.55)';
  ctx.fillRect(0, 560, 1080, 300);

  const rand = createSeededRandom(20261220);
  const bokehPalette = [
    [253, 230, 138], // warm gold
    [245, 158, 11],  // amber gold
    [96, 165, 250],  // arena blue
    [255, 255, 255], // crisp white
  ];

  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 58; i++) {
    const bx = 24 + rand() * 1032;
    const by = 505 + rand() * 320;
    const br = 7 + rand() * 21;
    const alpha = 0.08 + rand() * 0.22;
    const [r, g, b] = bokehPalette[Math.floor(rand() * bokehPalette.length)];

    const bg = ctx.createRadialGradient(bx, by, br * 0.15, bx, by, br);
    bg.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${alpha})`);
    bg.addColorStop(0.65, `rgba(${r}, ${g}, ${b}, ${alpha * 0.45})`);
    bg.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // 4. Subtle badminton net behind podium (x = 76..1004, y = 708..855)
  ctx.save();
  const netLeft = 76;
  const netRight = 1004;
  const netTop = 708;
  const netBottom = 852;

  // Net mesh
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.075)';
  ctx.lineWidth = 1.2;
  for (let nx = netLeft; nx <= netRight; nx += 16) {
    ctx.beginPath();
    ctx.moveTo(nx, netTop + 6);
    ctx.lineTo(nx, netBottom);
    ctx.stroke();
  }
  for (let ny = netTop + 14; ny <= netBottom; ny += 14) {
    ctx.beginPath();
    ctx.moveTo(netLeft, ny);
    ctx.lineTo(netRight, ny);
    ctx.stroke();
  }

  // Net top white tape
  const tapeGrad = ctx.createLinearGradient(netLeft, netTop, netRight, netTop);
  tapeGrad.addColorStop(0, 'rgba(255, 255, 255, 0.12)');
  tapeGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0.34)');
  tapeGrad.addColorStop(1, 'rgba(255, 255, 255, 0.12)');
  ctx.fillStyle = tapeGrad;
  ctx.fillRect(netLeft, netTop, netRight - netLeft, 7);

  // Subtle net posts
  ctx.fillStyle = 'rgba(148, 163, 184, 0.38)';
  ctx.fillRect(netLeft - 4, netTop - 8, 7, netBottom - netTop + 18);
  ctx.fillRect(netRight - 3, netTop - 8, 7, netBottom - netTop + 18);
  ctx.restore();

  // 5. Blue indoor badminton court floor (y = 856..1920)
  const floorGrad = ctx.createLinearGradient(0, 856, 0, 1920);
  floorGrad.addColorStop(0, '#0D3870');
  floorGrad.addColorStop(0.28, '#0E3A75');
  floorGrad.addColorStop(0.58, '#0A2650');
  floorGrad.addColorStop(1, '#06142B');
  ctx.fillStyle = floorGrad;
  ctx.fillRect(0, 856, 1080, 1064);

  // Horizon glow seam between arena and court floor
  const horizonGlow = ctx.createLinearGradient(0, 848, 0, 880);
  horizonGlow.addColorStop(0, 'rgba(147, 197, 253, 0)');
  horizonGlow.addColorStop(0.4, 'rgba(147, 197, 253, 0.25)');
  horizonGlow.addColorStop(1, 'rgba(14, 58, 117, 0)');
  ctx.fillStyle = horizonGlow;
  ctx.fillRect(0, 848, 1080, 32);

  // Glossy spotlight reflection pool on the court floor under podium
  ctx.save();
  const floorPool = ctx.createRadialGradient(540, 1140, 30, 540, 1140, 560);
  floorPool.addColorStop(0, 'rgba(253, 224, 71, 0.16)');
  floorPool.addColorStop(0.35, 'rgba(56, 189, 248, 0.18)');
  floorPool.addColorStop(1, 'rgba(10, 38, 80, 0)');
  ctx.fillStyle = floorPool;
  ctx.fillRect(0, 856, 1080, 720);
  ctx.restore();

  // Perspective white badminton court lines converging toward (540, 740)
  ctx.save();
  const vx = 540;
  const vy = 740;
  const projectX = (xBottom: number, yTarget: number) => {
    const t = (yTarget - vy) / (1920 - vy);
    return vx + (xBottom - vx) * t;
  };

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.lineWidth = 3.5;

  // Longitudinal court lines (doubles outer, singles inner, center service line)
  for (const bx of [-160, -40, 540, 1120, 1240]) {
    ctx.beginPath();
    ctx.moveTo(projectX(bx, 858), 858);
    ctx.lineTo(bx, 1920);
    ctx.stroke();
  }

  // Horizontal court service / boundary lines
  for (const cy of [930, 1045, 1255, 1660, 1810]) {
    const lx = projectX(-160, cy);
    const rx = projectX(1240, cy);
    ctx.beginPath();
    ctx.moveTo(lx, cy);
    ctx.lineTo(rx, cy);
    ctx.stroke();
  }
  ctx.restore();

  // 6. Flying white shuttlecock + golden light trail on top right
  drawFlyingShuttlecock(ctx);

  // 7. Bottom readability scrim for Rankings 4–7 & footer
  const bottomScrim = ctx.createLinearGradient(0, 1255, 0, 1920);
  bottomScrim.addColorStop(0, 'rgba(6, 20, 43, 0)');
  bottomScrim.addColorStop(0.22, 'rgba(5, 15, 34, 0.72)');
  bottomScrim.addColorStop(0.6, 'rgba(4, 12, 28, 0.88)');
  bottomScrim.addColorStop(1, 'rgba(3, 10, 23, 0.94)');
  ctx.fillStyle = bottomScrim;
  ctx.fillRect(0, 1255, 1080, 665);
}

interface MetallicPalette {
  topLight: string;
  topDark: string;
  bevel: string;
  faceTop: string;
  faceMid: string;
  faceLow: string;
  faceDeep: string;
  sideLight: string;
  sideDark: string;
  numeralInk: string;
  numeralHighlight: string;
  titleInk: string;
  avatarRim: string;
  reflectionTint: string;
}

const METALLIC_PALETTES: Record<1 | 2 | 3, MetallicPalette> = {
  1: {
    topLight: '#FFF8D6',
    topDark: '#D9A726',
    bevel: '#FFFBEB',
    faceTop: '#FDE68A',
    faceMid: '#E4B334',
    faceLow: '#B87E10',
    faceDeep: '#7C4F06',
    sideLight: '#B77F11',
    sideDark: '#694104',
    numeralInk: '#091830',
    numeralHighlight: 'rgba(255, 251, 224, 0.65)',
    titleInk: '#071529',
    avatarRim: '#FACC15',
    reflectionTint: 'rgba(234, 179, 8, 0.28)',
  },
  2: {
    topLight: '#FFFFFF',
    topDark: '#94A3B8',
    bevel: '#F8FAFC',
    faceTop: '#F1F5F9',
    faceMid: '#CBD5E1',
    faceLow: '#8395AB',
    faceDeep: '#475569',
    sideLight: '#7C8DA4',
    sideDark: '#3B485B',
    numeralInk: '#091830',
    numeralHighlight: 'rgba(255, 255, 255, 0.72)',
    titleInk: '#091830',
    avatarRim: '#E2E8F0',
    reflectionTint: 'rgba(203, 213, 225, 0.24)',
  },
  3: {
    topLight: '#FFE6CD',
    topDark: '#A85C24',
    bevel: '#FFEDD5',
    faceTop: '#F7BE86',
    faceMid: '#CC7E3B',
    faceLow: '#934C1B',
    faceDeep: '#5C2C0C',
    sideLight: '#8E4919',
    sideDark: '#4D2308',
    numeralInk: '#1A0B03',
    numeralHighlight: 'rgba(255, 234, 213, 0.55)',
    titleInk: '#1A0B03',
    avatarRim: '#F59E0B',
    reflectionTint: 'rgba(217, 119, 6, 0.24)',
  },
};

function getMetallicRankKey(tier: MedalTier | null): 1 | 2 | 3 {
  if (!tier || tier.medal === 'Vàng') return 1;
  if (tier.medal === 'Bạc') return 2;
  return 3;
}

/**
 * Draws a 3D perspective metallic block with floor reflection, top deck, optional side wall, and glossy front face.
 */
function drawMetallic3DBox(
  ctx: CanvasRenderingContext2D,
  opts: {
    x: number;
    y: number;
    w: number;
    h: number;
    topDepth: number;
    rankKey: 1 | 2 | 3;
    sideMode?: 'none' | 'right' | 'left';
  }
) {
  const { x, y, w, h, topDepth, rankKey, sideMode = 'none' } = opts;
  const pal = METALLIC_PALETTES[rankKey];
  const cx = x + w / 2;
  const baseY = y + h;
  const backY = y - topDepth;
  const backLeftX =
    sideMode === 'right' ? x + 30 : sideMode === 'left' ? x - 12 : x + 20;
  const backRightX =
    sideMode === 'right' ? x + w + 12 : sideMode === 'left' ? x + w - 30 : x + w - 20;

  // 1. Floor reflection fading downward on the glossy blue court
  ctx.save();
  const reflGrad = ctx.createLinearGradient(0, baseY, 0, baseY + 72);
  reflGrad.addColorStop(0, pal.reflectionTint);
  reflGrad.addColorStop(1, 'rgba(10, 38, 80, 0)');
  ctx.fillStyle = reflGrad;
  ctx.beginPath();
  ctx.moveTo(x, baseY);
  ctx.lineTo(x + w, baseY);
  ctx.lineTo(x + w + 8, baseY + 72);
  ctx.lineTo(x - 8, baseY + 72);
  ctx.closePath();
  ctx.fill();

  const contactShadow = ctx.createLinearGradient(0, baseY - 2, 0, baseY + 14);
  contactShadow.addColorStop(0, 'rgba(2, 6, 16, 0.72)');
  contactShadow.addColorStop(1, 'rgba(2, 6, 16, 0)');
  ctx.fillStyle = contactShadow;
  ctx.fillRect(x - 10, baseY - 2, w + 20, 16);
  ctx.restore();

  // 2. Optional inner 3D side wall
  if (sideMode === 'right') {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x + w, y);
    ctx.lineTo(backRightX, backY);
    ctx.lineTo(backRightX, baseY - Math.round(topDepth * 0.55));
    ctx.lineTo(x + w, baseY);
    ctx.closePath();
    const sg = ctx.createLinearGradient(x + w, y, backRightX, baseY);
    sg.addColorStop(0, pal.sideLight);
    sg.addColorStop(1, pal.sideDark);
    ctx.fillStyle = sg;
    ctx.fill();
    ctx.restore();
  } else if (sideMode === 'left') {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(backLeftX, backY);
    ctx.lineTo(backLeftX, baseY - Math.round(topDepth * 0.55));
    ctx.lineTo(x, baseY);
    ctx.closePath();
    const sg = ctx.createLinearGradient(x, y, backLeftX, baseY);
    sg.addColorStop(0, pal.sideLight);
    sg.addColorStop(1, pal.sideDark);
    ctx.fillStyle = sg;
    ctx.fill();
    ctx.restore();
  }

  // 3. 3D Top Deck Surface
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(backLeftX, backY);
  ctx.lineTo(backRightX, backY);
  ctx.lineTo(x + w, y);
  ctx.closePath();
  const topGrad = ctx.createLinearGradient(cx, backY, cx, y);
  topGrad.addColorStop(0, pal.topDark);
  topGrad.addColorStop(0.55, pal.topLight);
  topGrad.addColorStop(1, pal.bevel);
  ctx.fillStyle = topGrad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();

  // 4. Glossy Metallic Front Face
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();

  const faceGrad = ctx.createLinearGradient(x, y, x + w * 0.18, y + h);
  faceGrad.addColorStop(0, pal.faceTop);
  faceGrad.addColorStop(0.28, pal.faceMid);
  faceGrad.addColorStop(0.7, pal.faceLow);
  faceGrad.addColorStop(1, pal.faceDeep);
  ctx.fillStyle = faceGrad;
  ctx.fillRect(x, y, w, h);

  const sheen = ctx.createLinearGradient(x - 40, y, x + w, y + h * 0.85);
  sheen.addColorStop(0, 'rgba(255,255,255,0)');
  sheen.addColorStop(0.32, 'rgba(255,255,255,0.08)');
  sheen.addColorStop(0.46, 'rgba(255,255,255,0.34)');
  sheen.addColorStop(0.58, 'rgba(255,255,255,0.06)');
  sheen.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(x, y, w, h);

  const edgeShade = ctx.createLinearGradient(x, y, x + w, y);
  edgeShade.addColorStop(0, 'rgba(7, 21, 41, 0.22)');
  edgeShade.addColorStop(0.12, 'rgba(7, 21, 41, 0)');
  edgeShade.addColorStop(0.88, 'rgba(7, 21, 41, 0)');
  edgeShade.addColorStop(1, 'rgba(7, 21, 41, 0.22)');
  ctx.fillStyle = edgeShade;
  ctx.fillRect(x, y, w, h);

  ctx.fillStyle = pal.bevel;
  ctx.fillRect(x, y, w, 3.5);
  ctx.restore();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.26)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x + 0.75, y + 0.75, w - 1.5, h - 1.5);

  return { pal, backY };
}

function drawMetallic3DPodiumStep(
  ctx: CanvasRenderingContext2D,
  photos: Map<string, HTMLImageElement | null>,
  opts: {
    x: number;
    y: number;
    w: number;
    h: number;
    topDepth: number;
    rank: 1 | 2 | 3;
    title: string;
    pair: Pair;
    bg1: string;
    bg2: string;
    rAvatar: number;
  }
) {
  const { x, y, w, h, topDepth, rank, title, pair, bg1, bg2, rAvatar } = opts;
  const cx = x + w / 2;
  const { pal, backY } = drawMetallic3DBox(ctx, {
    x,
    y,
    w,
    h,
    topDepth,
    rankKey: rank,
    sideMode: rank === 2 ? 'right' : rank === 3 ? 'left' : 'none',
  });

  // Crown, Pair Avatars, and Pair Name above the 3D top deck
  const avatarY = backY - rAvatar - 68;
  if (rank === 1) {
    ctx.save();
    ctx.shadowColor = 'rgba(250, 204, 21, 0.55)';
    ctx.shadowBlur = 18;
    drawCrown(ctx, cx, avatarY - rAvatar - 40);
    ctx.restore();
  }

  const offset = rAvatar * 0.66;
  ctx.save();
  ctx.shadowColor = 'rgba(3, 10, 23, 0.72)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 6;
  drawPlayerAvatar(
    ctx,
    cx - offset,
    avatarY,
    rAvatar,
    pair.players[0],
    photos.get(pair.players[0]) ?? null,
    bg1,
    bg2,
    pal.avatarRim,
    rank === 1 ? 7 : 6
  );
  drawPlayerAvatar(
    ctx,
    cx + offset,
    avatarY,
    rAvatar,
    pair.players[1],
    photos.get(pair.players[1]) ?? null,
    bg2,
    bg1,
    pal.avatarRim,
    rank === 1 ? 7 : 6
  );
  ctx.restore();

  ctx.save();
  ctx.shadowColor = 'rgba(3, 10, 23, 0.85)';
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 3;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `${rank === 1 ? '900 34px' : '800 28px'} ${FONT_DISPLAY}`;
  ctx.fillText(formatPairPlayers(pair).toUpperCase(), cx, backY - 24, w + 12);
  ctx.restore();

  // Embossed Numeral and Title centered on Metallic Face
  const numSize = rank === 1 ? 136 : rank === 2 ? 94 : 80;
  const numY = rank === 1 ? y + 158 : rank === 2 ? y + 114 : y + 92;
  ctx.textAlign = 'center';
  ctx.font = `900 ${numSize}px ${FONT_DISPLAY}`;
  ctx.fillStyle = pal.numeralHighlight;
  ctx.fillText(String(rank), cx, numY + 2.5);
  ctx.fillStyle = pal.numeralInk;
  ctx.fillText(String(rank), cx, numY);

  const titleY = rank === 1 ? y + 234 : rank === 2 ? y + 170 : y + 142;
  ctx.fillStyle = pal.titleInk;
  ctx.font = `900 ${rank === 1 ? 30 : rank === 2 ? 25 : 23}px ${FONT_SANS}`;
  ctx.fillText(title, cx, titleY, w - 24);
}

function drawStats(
  ctx: CanvasRenderingContext2D,
  y: number,
  items: { val: string; label: string }[],
  theme: TierTheme
) {
  const gap = 24;
  const w = (900 - gap * 2) / 3;
  const startX = 90;
  items.forEach((item, idx) => {
    const x = startX + idx * (w + gap);

    ctx.save();
    ctx.shadowColor = 'rgba(3, 10, 23, 0.72)';
    ctx.shadowBlur = 16;
    ctx.shadowOffsetY = 6;
    roundRect(ctx, x, y, w, 170, 26);
    ctx.fillStyle = 'rgba(7, 21, 41, 0.78)';
    ctx.fill();
    ctx.restore();

    roundRect(ctx, x, y, w, 170, 26);
    ctx.strokeStyle = 'rgba(212, 175, 55, 0.32)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = idx === 0 ? theme.accent : '#FFFFFF';
    ctx.font = `900 66px ${FONT_DISPLAY}`;
    ctx.fillText(item.val, x + w / 2, y + 84, w - 24);

    ctx.fillStyle = '#9FB7D4';
    ctx.font = `700 21px ${FONT_SANS}`;
    ctx.fillText(item.label, x + w / 2, y + 136, w - 24);
  });
}

function resolvePodiumDisplayPairs(db: TournamentDB): {
  isFullPodiumReady: boolean;
  byRank: Record<1 | 2 | 3 | 4 | 5 | 6 | 7, Pair>;
} {
  const podium = computePodium(db);
  const allPairs = Object.values(db.pairs).sort((a, b) => a.id.localeCompare(b.id));
  const usedIds = new Set<string>();

  for (const e of podium.entries) {
    if (e.pair) usedIds.add(e.pair.id);
  }

  const remaining = allPairs.filter((p) => !usedIds.has(p.id));
  const byRank = {} as Record<1 | 2 | 3 | 4 | 5 | 6 | 7, Pair>;

  for (const e of podium.entries) {
    if (e.pair) {
      byRank[e.tier.rank] = e.pair;
    } else {
      const next = remaining.shift() ?? allPairs[0];
      byRank[e.tier.rank] = next;
    }
  }

  return { isFullPodiumReady: podium.isFullPodiumReady, byRank };
}

export async function renderStoryCardToCanvas(
  canvas: HTMLCanvasElement,
  options: {
    mode: StoryCardMode;
    db: TournamentDB;
    pairId?: string;
    playerName?: string;
  }
): Promise<void> {
  const { mode, db } = options;
  canvas.width = 1080;
  canvas.height = 1920;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  try {
    await document.fonts?.ready;
  } catch {
    // Proceed cleanly if FontFaceSet check fails
  }

  const pairsList = Object.values(db.pairs).sort((a, b) => a.id.localeCompare(b.id));
  const selectedPair =
    (options.pairId ? db.pairs[options.pairId] : null) ?? pairsList[0];

  const playerNamesToLoad = new Set<string>();
  if (mode === 'podium') {
    for (const p of pairsList) {
      playerNamesToLoad.add(p.players[0]);
      playerNamesToLoad.add(p.players[1]);
    }
  } else if (mode === 'pair' && selectedPair) {
    playerNamesToLoad.add(selectedPair.players[0]);
    playerNamesToLoad.add(selectedPair.players[1]);
  } else if (mode === 'solo') {
    const targetName = options.playerName ?? selectedPair.players[0];
    const ownerPair =
      pairsList.find((p) => p.players.includes(targetName)) ?? selectedPair;
    playerNamesToLoad.add(ownerPair.players[0]);
    playerNamesToLoad.add(ownerPair.players[1]);
  }

  const nameList = Array.from(playerNamesToLoad);
  const [logoImg, ...loadedPhotos] = await Promise.all([
    loadImageSafe('/logo-fwb.png'),
    ...nameList.map((name) => loadImageSafe(getPlayerPhotoUrl(name))),
  ]);

  const photos = new Map<string, HTMLImageElement | null>();
  nameList.forEach((name, idx) => photos.set(name, loadedPhotos[idx] ?? null));

  if (mode === 'podium') {
    const goldTheme = getTierTheme(MEDAL_STRUCTURE[0]);
    const { isFullPodiumReady, byRank } = resolvePodiumDisplayPairs(db);
    drawPodiumArenaBackdrop(ctx);
    drawHeader(
      ctx,
      goldTheme,
      logoImg,
      db,
      isFullPodiumReady
        ? 'BỤC TRAO GIẢI CHUNG CUỘC  ·  20.12.2026'
        : 'XEM TRƯỚC BỤC TRAO GIẢI  ·  20.12.2026',
      true
    );

    // Draw 2nd (silver left) & 3rd (bronze right) before 1st (tall gold center)
    drawMetallic3DPodiumStep(ctx, photos, {
      x: 72,
      y: 992,
      w: 286,
      h: 226,
      topDepth: 28,
      rank: 2,
      title: 'Á QUÂN',
      pair: byRank[2],
      bg1: '#334155',
      bg2: '#1E3A8A',
      rAvatar: 60,
    });

    drawMetallic3DPodiumStep(ctx, photos, {
      x: 722,
      y: 1034,
      w: 286,
      h: 184,
      topDepth: 26,
      rank: 3,
      title: 'HẠNG BA',
      pair: byRank[3],
      bg1: '#92400E',
      bg2: '#0F766E',
      rAvatar: 60,
    });

    drawMetallic3DPodiumStep(ctx, photos, {
      x: 372,
      y: 892,
      w: 336,
      h: 326,
      topDepth: 34,
      rank: 1,
      title: 'VÔ ĐỊCH',
      pair: byRank[1],
      bg1: '#1D4ED8',
      bg2: '#0F766E',
      rAvatar: 74,
    });

    ctx.save();
    ctx.shadowColor = 'rgba(3, 10, 23, 0.8)';
    ctx.shadowBlur = 10;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#CBD5E1';
    ctx.font = `800 22px ${FONT_SANS}`;
    ctx.fillText('VINH DANH HẠNG 4 – 7', 540, 1300);
    ctx.restore();

    const honorColors: [string, string][] = [
      ['#0369A1', '#0F766E'],
      ['#4338CA', '#0F766E'],
      ['#0F766E', '#1E40AF'],
      ['#047857', '#1D4ED8'],
    ];

    ([4, 5, 6, 7] as const).forEach((rank, idx) => {
      const pair = byRank[rank];
      const tierInfo = MEDAL_STRUCTURE.find((t) => t.rank === rank)!;
      const [c1, c2] = honorColors[idx];
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const cx = 76 + col * (448 + 32);
      const cy = 1332 + row * (182 + 22);
      const cw = 448;
      const ch = 182;

      roundRect(ctx, cx, cy, cw, ch, 26);
      ctx.fillStyle = 'rgba(7, 21, 41, 0.74)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(212, 175, 55, 0.28)';
      ctx.lineWidth = 2;
      ctx.stroke();

      roundRect(ctx, cx + 22, cy + 20, 112, 34, 10);
      ctx.fillStyle = 'rgba(245, 158, 11, 0.20)';
      ctx.fill();
      ctx.fillStyle = '#FCD34D';
      ctx.font = `800 18px ${FONT_SANS}`;
      ctx.textAlign = 'center';
      ctx.fillText(`HẠNG ${rank}`, cx + 78, cy + 43);

      drawPlayerAvatar(
        ctx,
        cx + 54,
        cy + 112,
        34,
        pair.players[0],
        photos.get(pair.players[0]) ?? null,
        c1,
        c2,
        '#F59E0B',
        3
      );
      drawPlayerAvatar(
        ctx,
        cx + 100,
        cy + 112,
        34,
        pair.players[1],
        photos.get(pair.players[1]) ?? null,
        c2,
        c1,
        '#F59E0B',
        3
      );

      ctx.textAlign = 'left';
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `900 28px ${FONT_SANS}`;
      ctx.fillText(formatPairPlayers(pair), cx + 152, cy + 106, cw - 172);

      ctx.fillStyle = '#C1D0E1';
      ctx.font = `600 18px ${FONT_SANS}`;
      const shortTitle = tierInfo.title.replace(/\s*\(Hạng \d+\)/, '');
      ctx.fillText(shortTitle, cx + 152, cy + 140, cw - 172);
    });

    return;
  }

  if (mode === 'pair') {
    const stats = computePairStats(selectedPair.id, db);
    const theme = getTierTheme(stats.tier);
    const rankKey = getMetallicRankKey(stats.tier);
    drawPodiumArenaBackdrop(ctx);
    drawHeader(ctx, theme, logoImg, db, undefined, true);

    if (stats.tier?.rank === 1) {
      ctx.save();
      ctx.shadowColor = 'rgba(250, 204, 21, 0.55)';
      ctx.shadowBlur = 18;
      drawCrown(ctx, 540, 494);
      ctx.restore();
    }

    ctx.save();
    ctx.shadowColor = 'rgba(3, 10, 23, 0.78)';
    ctx.shadowBlur = 22;
    ctx.shadowOffsetY = 8;
    drawPlayerAvatar(
      ctx,
      392,
      706,
      166,
      selectedPair.players[0],
      photos.get(selectedPair.players[0]) ?? null,
      '#1D4ED8',
      '#0F766E',
      theme.accent,
      8
    );
    drawPlayerAvatar(
      ctx,
      688,
      706,
      166,
      selectedPair.players[1],
      photos.get(selectedPair.players[1]) ?? null,
      '#0F766E',
      '#1E3A8A',
      theme.accent,
      8
    );
    ctx.restore();

    ctx.save();
    ctx.shadowColor = 'rgba(3, 10, 23, 0.85)';
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 4;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `900 72px ${FONT_DISPLAY}`;
    ctx.fillText(formatPairPlayers(selectedPair).toUpperCase(), 540, 956, 920);
    ctx.restore();

    roundRect(ctx, 422, 988, 236, 48, 24);
    ctx.fillStyle = 'rgba(7, 21, 41, 0.78)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(212, 175, 55, 0.38)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#E2E8F0';
    ctx.font = `800 23px ${FONT_SANS}`;
    ctx.fillText(`CẶP ${selectedPair.id} · BẢNG ${selectedPair.group}`, 540, 1020);

    // 3D Metallic Plinth for Pair Ranking & Summary
    const { pal } = drawMetallic3DBox(ctx, {
      x: 90,
      y: 1106,
      w: 900,
      h: 168,
      topDepth: 20,
      rankKey,
    });

    ctx.textAlign = 'center';
    ctx.font = `900 44px ${FONT_DISPLAY}`;
    ctx.fillStyle = pal.numeralHighlight;
    ctx.fillText(theme.rankText, 540, 1178.5, 840);
    ctx.fillStyle = pal.numeralInk;
    ctx.fillText(theme.rankText, 540, 1176, 840);

    roundRect(ctx, 210, 1204, 660, 44, 22);
    ctx.fillStyle = 'rgba(7, 21, 41, 0.88)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#E2E8F0';
    ctx.font = `700 22px ${FONT_SANS}`;
    ctx.fillText(stats.playoffSummary, 540, 1234, 620);

    const diffLabel =
      stats.pointDiff > 0 ? `+${stats.pointDiff}` : String(stats.pointDiff);
    drawStats(
      ctx,
      1348,
      [
        { val: `${stats.wins}/${stats.played}`, label: 'TRẬN THẮNG' },
        { val: String(stats.pointsFor), label: 'ĐIỂM GHI' },
        { val: diffLabel, label: 'HIỆU SỐ' },
      ],
      theme
    );

    if (stats.longestStreak > 0) {
      roundRect(ctx, 140, 1564, 800, 92, 24);
      ctx.fillStyle = 'rgba(7, 21, 41, 0.74)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(212, 175, 55, 0.28)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.textAlign = 'center';
      ctx.fillStyle = '#E2E8F0';
      ctx.font = `700 24px ${FONT_SANS}`;
      ctx.fillText(
        `Chuỗi điểm dài nhất: +${stats.longestStreak} điểm liên tiếp`,
        540,
        1618,
        740
      );
    }

    return;
  }

  // mode === 'solo'
  const targetName = options.playerName ?? selectedPair.players[0];
  const ownerPair =
    pairsList.find((p) => p.players.includes(targetName)) ?? selectedPair;
  const partnerName =
    ownerPair.players[0] === targetName ? ownerPair.players[1] : ownerPair.players[0];

  const stats = computePairStats(ownerPair.id, db);
  const theme = getTierTheme(stats.tier);
  const rankKey = getMetallicRankKey(stats.tier);
  const refCounts = computeRefCounts(db.matches);
  const refMatches = refCounts[targetName] ?? 0;

  drawPodiumArenaBackdrop(ctx);
  drawHeader(ctx, theme, logoImg, db, undefined, true);

  if (stats.tier?.rank === 1) {
    ctx.save();
    ctx.shadowColor = 'rgba(250, 204, 21, 0.55)';
    ctx.shadowBlur = 18;
    drawCrown(ctx, 540, 444);
    ctx.restore();
  }

  const px = 260;
  const py = 472;
  const pw = 560;
  const ph = 618;

  ctx.save();
  ctx.shadowColor = 'rgba(3, 10, 23, 0.82)';
  ctx.shadowBlur = 28;
  ctx.shadowOffsetY = 10;
  roundRect(ctx, px, py, pw, ph, 40);
  ctx.fillStyle = '#071529';
  ctx.fill();
  ctx.restore();

  ctx.save();
  roundRect(ctx, px, py, pw, ph, 40);
  ctx.clip();

  const mainPhoto = photos.get(targetName) ?? null;
  if (mainPhoto) {
    drawCoverImage(ctx, mainPhoto, px, py, pw, ph, 0.2);
  } else {
    const pg = ctx.createLinearGradient(px, py, px + pw, py + ph);
    pg.addColorStop(0, '#1E3A8A');
    pg.addColorStop(1, '#0F766E');
    ctx.fillStyle = pg;
    ctx.fillRect(px, py, pw, ph);

    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    ctx.arc(540, py + 225, 122, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(540, py + 600, 250, 205, 0, Math.PI, 0, false);
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.font = `900 146px ${FONT_DISPLAY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(getPlayerInitials(targetName), 540, py + ph * 0.44);
  }

  const fade = ctx.createLinearGradient(0, py + ph - 170, 0, py + ph);
  fade.addColorStop(0, 'rgba(7,21,41,0)');
  fade.addColorStop(1, 'rgba(7,21,41,0.78)');
  ctx.fillStyle = fade;
  ctx.fillRect(px, py + ph - 170, pw, 170);
  ctx.restore();

  roundRect(ctx, px, py, pw, ph, 40);
  ctx.strokeStyle = theme.accent;
  ctx.lineWidth = 6;
  ctx.stroke();

  // Partner badge bottom-right of portrait
  ctx.save();
  ctx.shadowColor = 'rgba(3, 10, 23, 0.78)';
  ctx.shadowBlur = 16;
  ctx.shadowOffsetY = 5;
  roundRect(ctx, 540, py + ph - 52, 326, 86, 43);
  ctx.fillStyle = 'rgba(7, 21, 41, 0.92)';
  ctx.fill();
  ctx.restore();

  roundRect(ctx, 540, py + ph - 52, 326, 86, 43);
  ctx.strokeStyle = theme.accent;
  ctx.lineWidth = 3;
  ctx.stroke();

  drawPlayerAvatar(
    ctx,
    586,
    py + ph - 9,
    32,
    partnerName,
    photos.get(partnerName) ?? null,
    '#1D4ED8',
    '#0F766E',
    theme.accent,
    4
  );

  ctx.textAlign = 'left';
  ctx.fillStyle = '#9FB7D4';
  ctx.font = `700 19px ${FONT_SANS}`;
  ctx.fillText(`ĐỒNG ĐỘI · ${ownerPair.id}`, 634, py + ph - 17);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `900 26px ${FONT_SANS}`;
  ctx.fillText(partnerName, 634, py + ph + 17, 210);

  ctx.save();
  ctx.shadowColor = 'rgba(3, 10, 23, 0.85)';
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 4;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `900 88px ${FONT_DISPLAY}`;
  ctx.fillText(targetName.toUpperCase(), 540, 1208, 860);
  ctx.restore();

  // Sleek 3D Metallic Rank Bar
  const { pal } = drawMetallic3DBox(ctx, {
    x: 130,
    y: 1258,
    w: 820,
    h: 74,
    topDepth: 14,
    rankKey,
  });

  ctx.textAlign = 'center';
  ctx.font = `900 28px ${FONT_SANS}`;
  ctx.fillStyle = pal.numeralHighlight;
  ctx.fillText(theme.rankText, 540, 1307, 780);
  ctx.fillStyle = pal.numeralInk;
  ctx.fillText(theme.rankText, 540, 1305, 780);

  drawStats(
    ctx,
    1404,
    [
      { val: `${stats.wins}/${stats.played}`, label: 'TRẬN THẮNG' },
      { val: String(stats.pointsFor), label: 'TỔNG ĐIỂM' },
      { val: `${refMatches} TRẬN`, label: 'TRỌNG TÀI' },
    ],
    theme
  );
}
