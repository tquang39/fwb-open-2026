import type { Pair, Side, TournamentDB } from '../types/tournament';
import {
  getPlayerCutoutUrl,
  getPlayerInitials,
  getPlayerPhotoUrl,
  loadImageSafe,
} from './playerPhotos';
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

function drawGlassCard(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  opts?: {
    borderColor?: string;
    highlightAlpha?: number;
    fillTop?: string;
    fillBottom?: string;
  }
) {
  const borderColor = opts?.borderColor ?? 'rgba(255, 255, 255, 0.24)';
  const highlightAlpha = opts?.highlightAlpha ?? 0.16;
  const fillTop = opts?.fillTop ?? 'rgba(16, 42, 76, 0.58)';
  const fillBottom = opts?.fillBottom ?? 'rgba(7, 21, 41, 0.78)';

  // Soft ambient drop shadow
  ctx.save();
  ctx.shadowColor = 'rgba(3, 10, 23, 0.65)';
  ctx.shadowBlur = 22;
  ctx.shadowOffsetY = 8;
  roundRect(ctx, x, y, w, h, r);
  const bgGrad = ctx.createLinearGradient(x, y, x, y + h);
  bgGrad.addColorStop(0, fillTop);
  bgGrad.addColorStop(1, fillBottom);
  ctx.fillStyle = bgGrad;
  ctx.fill();
  ctx.restore();

  // Clipped top-left diagonal specular glass sheen + top rim specular stroke
  ctx.save();
  roundRect(ctx, x, y, w, h, r);
  ctx.clip();

  const sheen = ctx.createLinearGradient(x, y, x + w * 0.68, y + h * 0.78);
  sheen.addColorStop(0, `rgba(255, 255, 255, ${highlightAlpha})`);
  sheen.addColorStop(0.42, `rgba(255, 255, 255, ${highlightAlpha * 0.28})`);
  sheen.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(x, y, w, h);

  // Subtle top inner rim specular highlight
  ctx.beginPath();
  ctx.moveTo(x + r, y + 1.5);
  ctx.lineTo(x + w - r, y + 1.5);
  const rimGrad = ctx.createLinearGradient(x, y, x + w, y);
  rimGrad.addColorStop(0, 'rgba(255, 255, 255, 0.12)');
  rimGrad.addColorStop(0.35, 'rgba(255, 255, 255, 0.36)');
  rimGrad.addColorStop(0.8, 'rgba(255, 255, 255, 0.2)');
  rimGrad.addColorStop(1, 'rgba(255, 255, 255, 0.08)');
  ctx.strokeStyle = rimGrad;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();

  // Crisp outer glass border
  roundRect(ctx, x, y, w, h, r);
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawCutoutPortrait(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | null,
  opts: {
    name: string;
    cx: number;
    footY: number;
    maxW: number;
    maxH: number;
    accent: string;
    rimGlowColor: string;
    fadeStart?: number;
    fallbackRadius?: number;
  }
) {
  const {
    name,
    cx,
    footY,
    maxW,
    maxH,
    accent,
    rimGlowColor,
    fadeStart = 0.72,
    fallbackRadius,
  } = opts;

  const iw = img ? img.naturalWidth || img.width : 0;
  const ih = img ? img.naturalHeight || img.height : 0;

  if (img && iw > 0 && ih > 0 && typeof document !== 'undefined') {
    const scale = Math.min(maxW / iw, maxH / ih);
    const dw = Math.max(1, Math.round(iw * scale));
    const dh = Math.max(1, Math.round(ih * scale));
    const dx = Math.round(cx - dw / 2);
    const dy = Math.round(footY - dh);

    const off = document.createElement('canvas');
    off.width = dw;
    off.height = dh;
    const offCtx = off.getContext('2d');
    if (offCtx) {
      offCtx.drawImage(img, 0, 0, dw, dh);
      offCtx.globalCompositeOperation = 'destination-in';
      const maskGrad = offCtx.createLinearGradient(0, 0, 0, dh);
      maskGrad.addColorStop(0, 'rgba(0,0,0,1)');
      maskGrad.addColorStop(Math.max(0, Math.min(0.95, fadeStart)), 'rgba(0,0,0,1)');
      maskGrad.addColorStop(
        Math.min(0.96, fadeStart + 0.16),
        'rgba(0,0,0,0.45)'
      );
      maskGrad.addColorStop(1, 'rgba(0,0,0,0)');
      offCtx.fillStyle = maskGrad;
      offCtx.fillRect(0, 0, dw, dh);

      ctx.save();
      ctx.shadowColor = rimGlowColor;
      ctx.shadowBlur = 28;
      ctx.shadowOffsetY = 6;
      ctx.drawImage(off, dx, dy);
      ctx.restore();
      return;
    }
  }

  // Fallback frosted dark-gold Liquid Glass hero medallion (e.g. Bình, Tuấn Anh)
  const r = fallbackRadius ?? Math.round(Math.min(maxW, maxH) * 0.34);
  const cy = footY - r - Math.round(maxH * 0.14);

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r + 14, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(212, 175, 55, 0.12)';
  ctx.fill();

  ctx.shadowColor = rimGlowColor;
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 6;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  const medGrad = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.35, r * 0.1, cx, cy, r);
  medGrad.addColorStop(0, '#13315C');
  medGrad.addColorStop(0.65, '#0B2040');
  medGrad.addColorStop(1, '#071529');
  ctx.fillStyle = medGrad;
  ctx.fill();
  ctx.restore();

  // Top-left specular sheen inside medallion
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  const shine = ctx.createLinearGradient(cx - r, cy - r, cx + r * 0.5, cy + r * 0.4);
  shine.addColorStop(0, 'rgba(255, 255, 255, 0.22)');
  shine.addColorStop(0.45, 'rgba(255, 255, 255, 0.04)');
  shine.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = shine;
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  ctx.restore();

  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 5;
  ctx.stroke();

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = accent;
  ctx.font = `900 ${Math.round(r * 0.78)}px ${FONT_DISPLAY}`;
  ctx.fillText(getPlayerInitials(name), cx, cy - r * 0.1);

  ctx.fillStyle = '#E2E8F0';
  ctx.font = `800 ${Math.max(18, Math.round(r * 0.24))}px ${FONT_SANS}`;
  ctx.fillText(name, cx, cy + r * 0.44, r * 1.65);
  ctx.restore();
}

function drawCutoutPairOnStage(
  ctx: CanvasRenderingContext2D,
  cutouts: Map<string, HTMLImageElement | null>,
  pair: Pair,
  opts: {
    cx: number;
    footY: number;
    maxW: number;
    maxH: number;
    spread: number;
    accent: string;
    rimGlowColor: string;
    fadeStart?: number;
    fallbackRadius?: number;
  }
) {
  const {
    cx,
    footY,
    maxW,
    maxH,
    spread,
    accent,
    rimGlowColor,
    fadeStart,
    fallbackRadius,
  } = opts;

  // Subtle spotlight contact pool behind the duo
  ctx.save();
  const pool = ctx.createRadialGradient(
    cx,
    footY - Math.round(maxH * 0.2),
    10,
    cx,
    footY - Math.round(maxH * 0.2),
    Math.max(maxW, spread * 1.9)
  );
  pool.addColorStop(0, 'rgba(253, 230, 138, 0.24)');
  pool.addColorStop(0.55, 'rgba(56, 189, 248, 0.08)');
  pool.addColorStop(1, 'rgba(7, 21, 41, 0)');
  ctx.fillStyle = pool;
  ctx.fillRect(
    cx - spread - maxW * 0.7,
    footY - maxH - 40,
    spread * 2 + maxW * 1.4,
    maxH + 60
  );
  ctx.restore();

  drawCutoutPortrait(ctx, cutouts.get(pair.players[0]) ?? null, {
    name: pair.players[0],
    cx: cx - spread,
    footY,
    maxW,
    maxH,
    accent,
    rimGlowColor,
    fadeStart,
    fallbackRadius,
  });

  drawCutoutPortrait(ctx, cutouts.get(pair.players[1]) ?? null, {
    name: pair.players[1],
    cx: cx + spread,
    footY,
    maxW,
    maxH,
    accent,
    rimGlowColor,
    fadeStart,
    fallbackRadius,
  });
}

function drawMetallic3DPodiumStep(
  ctx: CanvasRenderingContext2D,
  cutouts: Map<string, HTMLImageElement | null>,
  opts: {
    x: number;
    y: number;
    w: number;
    h: number;
    topDepth: number;
    rank: 1 | 2 | 3;
    title: string;
    pair: Pair;
    cutoutMaxW: number;
    cutoutMaxH: number;
    cutoutSpread: number;
  }
) {
  const {
    x,
    y,
    w,
    h,
    topDepth,
    rank,
    title,
    pair,
    cutoutMaxW,
    cutoutMaxH,
    cutoutSpread,
  } = opts;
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

  // Soft spotlight glow on the 3D top deck directly beneath the standing pair
  ctx.save();
  const deckGlow = ctx.createRadialGradient(
    cx,
    backY + topDepth * 0.55,
    8,
    cx,
    backY + topDepth * 0.55,
    w * 0.55
  );
  deckGlow.addColorStop(0, 'rgba(255, 255, 255, 0.36)');
  deckGlow.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = deckGlow;
  ctx.fillRect(x, backY - 12, w, topDepth + 24);
  ctx.restore();

  // Standing cutout pair directly on top deck
  const footY = y + 4;
  drawCutoutPairOnStage(ctx, cutouts, pair, {
    cx,
    footY,
    maxW: cutoutMaxW,
    maxH: cutoutMaxH,
    spread: cutoutSpread,
    accent: pal.avatarRim,
    rimGlowColor:
      rank === 1
        ? 'rgba(250, 204, 21, 0.42)'
        : rank === 2
        ? 'rgba(226, 232, 240, 0.34)'
        : 'rgba(245, 158, 11, 0.34)',
    fadeStart: 0.72,
    fallbackRadius: rank === 1 ? 66 : 54,
  });

  if (rank === 1) {
    const crownY = Math.max(468, footY - cutoutMaxH - 28);
    ctx.save();
    ctx.shadowColor = 'rgba(250, 204, 21, 0.65)';
    ctx.shadowBlur = 20;
    drawCrown(ctx, cx, crownY);
    ctx.restore();
  }

  // Sleek frosted dark-navy nameplate ribbon across top front lip covering fade seam
  const plateX = x + 14;
  const plateY = y - 22;
  const plateW = w - 28;
  const plateH = 42;
  drawGlassCard(ctx, plateX, plateY, plateW, plateH, 14, {
    borderColor: pal.avatarRim,
    fillTop: 'rgba(11, 31, 58, 0.92)',
    fillBottom: 'rgba(7, 21, 41, 0.96)',
    highlightAlpha: 0.2,
  });

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `${rank === 1 ? '900 28px' : '800 23px'} ${FONT_DISPLAY}`;
  ctx.fillText(
    formatPairPlayers(pair).toUpperCase(),
    cx,
    plateY + plateH / 2 + 1,
    plateW - 18
  );
  ctx.restore();

  // Embossed Numeral and Title centered on Metallic Face below the nameplate lip
  const numSize = rank === 1 ? 124 : rank === 2 ? 88 : 76;
  const numY = rank === 1 ? y + 168 : rank === 2 ? y + 124 : y + 104;
  ctx.textAlign = 'center';
  ctx.font = `900 ${numSize}px ${FONT_DISPLAY}`;
  ctx.fillStyle = pal.numeralHighlight;
  ctx.fillText(`#${rank}`, cx, numY + 2.5);
  ctx.fillStyle = pal.numeralInk;
  ctx.fillText(`#${rank}`, cx, numY);

  const titleY = rank === 1 ? y + 244 : rank === 2 ? y + 178 : y + 150;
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

    drawGlassCard(ctx, x, y, w, 176, 28, {
      borderColor:
        idx === 0 ? 'rgba(212, 175, 55, 0.45)' : 'rgba(255, 255, 255, 0.26)',
    });

    ctx.textAlign = 'center';
    ctx.fillStyle = idx === 0 ? theme.accent : '#FFFFFF';
    ctx.font = `900 66px ${FONT_DISPLAY}`;
    ctx.fillText(item.val, x + w / 2, y + 88, w - 24);

    ctx.fillStyle = '#B8CCE4';
    ctx.font = `700 21px ${FONT_SANS}`;
    ctx.fillText(item.label, x + w / 2, y + 140, w - 24);
  });
}

function resolvePodiumDisplayPairs(db: TournamentDB): {
  isFullPodiumReady: boolean;
  byRank: Record<1 | 2 | 3 | 4 | 5 | 6 | 7 | 8, Pair>;
} {
  const podium = computePodium(db);
  const allPairs = Object.values(db.pairs).sort((a, b) => a.id.localeCompare(b.id));
  const usedIds = new Set<string>();

  for (const e of podium.entries) {
    if (e.pair) usedIds.add(e.pair.id);
  }

  const remaining = allPairs.filter((p) => !usedIds.has(p.id));
  const byRank = {} as Record<1 | 2 | 3 | 4 | 5 | 6 | 7 | 8, Pair>;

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
  const [logoImg, loadedPhotos, loadedCutouts] = await Promise.all([
    loadImageSafe('/logo-fwb.png'),
    Promise.all(nameList.map((name) => loadImageSafe(getPlayerPhotoUrl(name)))),
    Promise.all(nameList.map((name) => loadImageSafe(getPlayerCutoutUrl(name)))),
  ]);

  const photos = new Map<string, HTMLImageElement | null>();
  const cutouts = new Map<string, HTMLImageElement | null>();
  nameList.forEach((name, idx) => {
    photos.set(name, loadedPhotos[idx] ?? null);
    cutouts.set(name, loadedCutouts[idx] ?? null);
  });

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
    drawMetallic3DPodiumStep(ctx, cutouts, {
      x: 62,
      y: 984,
      w: 296,
      h: 224,
      topDepth: 28,
      rank: 2,
      title: 'Á QUÂN',
      pair: byRank[2],
      cutoutMaxW: 175,
      cutoutMaxH: 255,
      cutoutSpread: 54,
    });

    drawMetallic3DPodiumStep(ctx, cutouts, {
      x: 722,
      y: 1022,
      w: 296,
      h: 186,
      topDepth: 26,
      rank: 3,
      title: 'HẠNG BA',
      pair: byRank[3],
      cutoutMaxW: 170,
      cutoutMaxH: 245,
      cutoutSpread: 54,
    });

    drawMetallic3DPodiumStep(ctx, cutouts, {
      x: 368,
      y: 892,
      w: 344,
      h: 316,
      topDepth: 34,
      rank: 1,
      title: 'VÔ ĐỊCH',
      pair: byRank[1],
      cutoutMaxW: 205,
      cutoutMaxH: 305,
      cutoutSpread: 66,
    });

    ctx.save();
    ctx.shadowColor = 'rgba(3, 10, 23, 0.8)';
    ctx.shadowBlur = 10;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#CBD5E1';
    ctx.font = `800 22px ${FONT_SANS}`;
    ctx.fillText('VINH DANH HẠNG 4 – 8', 540, 1272);
    ctx.restore();

    const honorColors: [string, string][] = [
      ['#0369A1', '#0F766E'],
      ['#4338CA', '#0F766E'],
      ['#0F766E', '#1E40AF'],
      ['#047857', '#1D4ED8'],
      ['#6D28D9', '#0F766E'],
    ];

    ([4, 5, 6, 7, 8] as const).forEach((rank, idx) => {
      const pair = byRank[rank];
      const tierInfo = MEDAL_STRUCTURE.find((t) => t.rank === rank)!;
      const [c1, c2] = honorColors[idx];
      const ry = 1300 + idx * (96 + 14);

      drawGlassCard(ctx, 76, ry, 928, 96, 22, {
        borderColor: 'rgba(212, 175, 55, 0.34)',
      });

      // Left rank pill
      roundRect(ctx, 98, ry + 26, 74, 44, 13);
      ctx.fillStyle = 'rgba(245, 158, 11, 0.18)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(252, 211, 77, 0.35)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = '#FCD34D';
      ctx.font = `900 28px ${FONT_DISPLAY}`;
      ctx.textAlign = 'center';
      ctx.fillText(`#${rank}`, 135, ry + 58);

      drawPlayerAvatar(
        ctx,
        220,
        ry + 48,
        27,
        pair.players[0],
        photos.get(pair.players[0]) ?? null,
        c1,
        c2,
        '#F59E0B',
        2.5
      );
      drawPlayerAvatar(
        ctx,
        258,
        ry + 48,
        27,
        pair.players[1],
        photos.get(pair.players[1]) ?? null,
        c2,
        c1,
        '#F59E0B',
        3
      );

      ctx.textAlign = 'left';
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `900 26px ${FONT_SANS}`;
      ctx.fillText(formatPairPlayers(pair), 312, ry + 45, 540);

      ctx.fillStyle = '#B8CCE4';
      ctx.font = `600 18px ${FONT_SANS}`;
      const shortTitle = tierInfo.title.replace(/\s*\(Hạng \d+\)/, '');
      ctx.fillText(shortTitle, 312, ry + 74, 540);

      // Right bronze medal chip
      roundRect(ctx, 876, ry + 29, 104, 38, 19);
      ctx.fillStyle = 'rgba(245, 158, 11, 0.16)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(252, 211, 77, 0.42)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = '#FCD34D';
      ctx.font = `800 17px ${FONT_SANS}`;
      ctx.textAlign = 'center';
      ctx.fillText('2 HCĐ', 928, ry + 54);
    });

    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(184, 204, 228, 0.65)';
    ctx.font = `700 18px ${FONT_SANS}`;
    ctx.fillText('FWB OPEN 2026  ·  ĐẬP NHAU CUỐI NĂM  ·  20.12.2026', 540, 1882);
    ctx.restore();

    return;
  }

  if (mode === 'pair') {
    const stats = computePairStats(selectedPair.id, db);
    const theme = getTierTheme(stats.tier);
    const rankKey = getMetallicRankKey(stats.tier);
    drawPodiumArenaBackdrop(ctx);
    drawHeader(ctx, theme, logoImg, db, undefined, true);

    const watermarkLabel =
      stats.tier?.rank === 1
        ? 'CHAMPIONS'
        : stats.tier?.rank === 2
        ? 'Á QUÂN'
        : stats.tier?.rank === 3
        ? 'HẠNG BA'
        : 'FWB 2026';

    // Depth watermark behind hero duo
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.font = `900 162px ${FONT_DISPLAY}`;
    ctx.fillText(watermarkLabel, 540, 628, 980);

    ctx.fillStyle = 'rgba(253, 230, 138, 0.16)';
    ctx.font = `900 185px ${FONT_DISPLAY}`;
    ctx.fillText(selectedPair.id, 845, 810, 400);
    ctx.restore();

    // Radial spotlight bloom behind duo
    ctx.save();
    const pairBloom = ctx.createRadialGradient(540, 780, 20, 540, 780, 420);
    pairBloom.addColorStop(0, theme.accentGlow);
    pairBloom.addColorStop(0.55, 'rgba(56, 189, 248, 0.1)');
    pairBloom.addColorStop(1, 'rgba(7, 21, 41, 0)');
    ctx.fillStyle = pairBloom;
    ctx.fillRect(60, 430, 960, 700);
    ctx.restore();

    if (stats.tier?.rank === 1) {
      ctx.save();
      ctx.shadowColor = 'rgba(250, 204, 21, 0.6)';
      ctx.shadowBlur = 18;
      drawCrown(ctx, 540, 488);
      ctx.restore();
    }

    drawCutoutPairOnStage(ctx, cutouts, selectedPair, {
      cx: 540,
      footY: 1126,
      maxW: 430,
      maxH: 575,
      spread: 175,
      accent: theme.accent,
      rimGlowColor: theme.accentGlow,
      fadeStart: 0.72,
      fallbackRadius: 155,
    });

    // 3D Metallic Plinth for Pair Name, Rank & Playoff Summary
    const { pal } = drawMetallic3DBox(ctx, {
      x: 84,
      y: 1084,
      w: 912,
      h: 196,
      topDepth: 22,
      rankKey,
    });

    ctx.textAlign = 'center';
    ctx.font = `900 66px ${FONT_DISPLAY}`;
    ctx.fillStyle = pal.numeralHighlight;
    ctx.fillText(formatPairPlayers(selectedPair).toUpperCase(), 540, 1160.5, 860);
    ctx.fillStyle = pal.numeralInk;
    ctx.fillText(formatPairPlayers(selectedPair).toUpperCase(), 540, 1158, 860);

    ctx.fillStyle = pal.titleInk;
    ctx.font = `900 25px ${FONT_SANS}`;
    ctx.fillText(theme.rankText, 540, 1202, 840);

    roundRect(ctx, 190, 1222, 700, 42, 21);
    ctx.fillStyle = 'rgba(7, 21, 41, 0.9)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#E2E8F0';
    ctx.font = `700 20px ${FONT_SANS}`;
    ctx.fillText(
      `${selectedPair.id} · BẢNG ${selectedPair.group}  ·  ${stats.playoffSummary}`,
      540,
      1250,
      660
    );

    const diffLabel =
      stats.pointDiff > 0 ? `+${stats.pointDiff}` : String(stats.pointDiff);
    drawStats(
      ctx,
      1352,
      [
        { val: `${stats.wins}/${stats.played}`, label: 'TRẬN THẮNG' },
        { val: String(stats.pointsFor), label: 'ĐIỂM GHI' },
        { val: diffLabel, label: 'HIỆU SỐ' },
      ],
      theme
    );

    drawGlassCard(ctx, 90, 1572, 900, 92, 26, {
      borderColor: 'rgba(212, 175, 55, 0.34)',
    });
    ctx.textAlign = 'center';
    ctx.fillStyle = '#E2E8F0';
    ctx.font = `700 24px ${FONT_SANS}`;
    ctx.fillText(
      stats.longestStreak > 0
        ? `Chuỗi điểm dài nhất: +${stats.longestStreak} điểm liên tiếp`
        : 'FRIENDS WITH BADMINTON  ·  20.12.2026',
      540,
      1626,
      820
    );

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

  // Layer 1: Depth-Layered Giant Metallic Typography BEHIND the Player
  const upperName = targetName.toUpperCase();
  const depthFontSize =
    upperName.length <= 5 ? 225 : upperName.length <= 7 ? 185 : 150;

  const metalTextGrad = ctx.createLinearGradient(0, 480, 0, 720);
  if (rankKey === 2) {
    metalTextGrad.addColorStop(0, '#FFFFFF');
    metalTextGrad.addColorStop(0.5, '#CBD5E1');
    metalTextGrad.addColorStop(1, '#64748B');
  } else if (rankKey === 3) {
    metalTextGrad.addColorStop(0, '#FFEDD5');
    metalTextGrad.addColorStop(0.5, '#F59E0B');
    metalTextGrad.addColorStop(1, '#92400E');
  } else {
    metalTextGrad.addColorStop(0, '#FFFBEB');
    metalTextGrad.addColorStop(0.5, theme.accent);
    metalTextGrad.addColorStop(1, '#9A6B12');
  }

  ctx.save();
  ctx.shadowColor = theme.accentGlow;
  ctx.shadowBlur = 32;
  ctx.textAlign = 'center';
  ctx.fillStyle = metalTextGrad;
  ctx.font = `900 ${depthFontSize}px ${FONT_DISPLAY}`;
  ctx.fillText(upperName, 540, 682, 940);

  const depthRankLabel = stats.tier ? `#${stats.tier.rank}` : ownerPair.id;
  ctx.font = `900 156px ${FONT_DISPLAY}`;
  ctx.fillText(depthRankLabel, 838, 868, 360);
  ctx.restore();

  // Soft radial spotlight aura behind solo player
  ctx.save();
  const soloBloom = ctx.createRadialGradient(540, 800, 20, 540, 800, 380);
  soloBloom.addColorStop(0, theme.accentGlow);
  soloBloom.addColorStop(0.55, 'rgba(56, 189, 248, 0.12)');
  soloBloom.addColorStop(1, 'rgba(7, 21, 41, 0)');
  ctx.fillStyle = soloBloom;
  ctx.fillRect(100, 440, 880, 860);
  ctx.restore();

  if (stats.tier?.rank === 1) {
    ctx.save();
    ctx.shadowColor = 'rgba(250, 204, 21, 0.6)';
    ctx.shadowBlur = 18;
    drawCrown(ctx, 540, 474);
    ctx.restore();
  }

  // Layer 2: Hero Cutout Portrait IN FRONT of Giant Typography
  drawCutoutPortrait(ctx, cutouts.get(targetName) ?? null, {
    name: targetName,
    cx: 540,
    footY: 1320,
    maxW: 700,
    maxH: 740,
    accent: theme.accent,
    rimGlowColor: theme.accentGlow,
    fadeStart: 0.72,
    fallbackRadius: 195,
  });

  // Layer 3: Floating Partner Glass Pill
  drawGlassCard(ctx, 574, 1176, 416, 84, 42, {
    borderColor: theme.accent,
    fillTop: 'rgba(16, 42, 76, 0.8)',
    fillBottom: 'rgba(7, 21, 41, 0.92)',
  });

  drawPlayerAvatar(
    ctx,
    620,
    1218,
    30,
    partnerName,
    photos.get(partnerName) ?? null,
    '#1D4ED8',
    '#0F766E',
    theme.accent,
    4
  );

  ctx.textAlign = 'left';
  ctx.fillStyle = '#B8CCE4';
  ctx.font = `700 18px ${FONT_SANS}`;
  ctx.fillText(`ĐỒNG ĐỘI · ${ownerPair.id}`, 664, 1210, 300);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `900 26px ${FONT_SANS}`;
  ctx.fillText(partnerName, 664, 1242, 300);

  // Layer 4: 3D Metallic Rank Bar
  const { pal } = drawMetallic3DBox(ctx, {
    x: 90,
    y: 1296,
    w: 900,
    h: 86,
    topDepth: 16,
    rankKey,
  });

  ctx.textAlign = 'center';
  ctx.font = `900 28px ${FONT_SANS}`;
  ctx.fillStyle = pal.numeralHighlight;
  ctx.fillText(theme.rankText, 540, 1352, 820);
  ctx.fillStyle = pal.numeralInk;
  ctx.fillText(theme.rankText, 540, 1350, 820);

  // Layer 5: 3 Liquid Glass Stat Cards
  drawStats(
    ctx,
    1446,
    [
      { val: `${stats.wins}/${stats.played}`, label: 'TRẬN THẮNG' },
      { val: String(stats.pointsFor), label: 'TỔNG ĐIỂM' },
      { val: `${refMatches} TRẬN`, label: 'TRỌNG TÀI' },
    ],
    theme
  );

  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(184, 204, 228, 0.72)';
  ctx.font = `700 20px ${FONT_SANS}`;
  ctx.fillText(
    `FWB OPEN 2026  ·  CẶP ${ownerPair.id} (${formatPairPlayers(ownerPair)})`,
    540,
    1690,
    900
  );
  ctx.restore();
}
