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
  pillBg: string;
  pillInk: string;
  rankText: string;
  medalText: string;
  medalSolo: string;
}

function getTierTheme(tier: MedalTier | null): TierTheme {
  if (!tier) {
    return {
      accent: '#D4AF37',
      accentSoft: 'rgba(212, 175, 55, 0.22)',
      accentGlow: 'rgba(212, 175, 55, 0.32)',
      pillBg: '#D4AF37',
      pillInk: '#0B1F3A',
      rankText: 'ĐỘI HÌNH THI ĐẤU FWB OPEN 2026',
      medalText: 'ĐANG TRANH TÀI · 14 HUY CHƯƠNG',
      medalSolo: 'VĐV FWB OPEN 2026',
    };
  }
  if (tier.medal === 'Vàng') {
    return {
      accent: '#D4AF37',
      accentSoft: 'rgba(212, 175, 55, 0.24)',
      accentGlow: 'rgba(212, 175, 55, 0.38)',
      pillBg: '#D4AF37',
      pillInk: '#0B1F3A',
      rankText: `HẠNG ${tier.rank} · ${tier.title.toUpperCase()}`,
      medalText: '2 HUY CHƯƠNG VÀNG',
      medalSolo: `HUY CHƯƠNG VÀNG · HẠNG ${tier.rank}`,
    };
  }
  if (tier.medal === 'Bạc') {
    return {
      accent: '#CBD5E1',
      accentSoft: 'rgba(203, 213, 225, 0.22)',
      accentGlow: 'rgba(203, 213, 225, 0.30)',
      pillBg: '#E2E8F0',
      pillInk: '#0B1F3A',
      rankText: `HẠNG ${tier.rank} · ${tier.title.toUpperCase()}`,
      medalText: '2 HUY CHƯƠNG BẠC',
      medalSolo: `HUY CHƯƠNG BẠC · HẠNG ${tier.rank}`,
    };
  }
  return {
    accent: '#F59E0B',
    accentSoft: 'rgba(245, 158, 11, 0.22)',
    accentGlow: 'rgba(245, 158, 11, 0.30)',
    pillBg: '#FDE68A',
    pillInk: '#493500',
    rankText: `HẠNG ${tier.rank} · ${tier.title.toUpperCase()}`,
    medalText: '2 HUY CHƯƠNG ĐỒNG',
    medalSolo: `HUY CHƯƠNG ĐỒNG · HẠNG ${tier.rank}`,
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

function roundTopRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.arcTo(x + w, y, x + w, y + r, r);
  ctx.lineTo(x + w, y + h);
  ctx.lineTo(x, y + h);
  ctx.lineTo(x, y + r);
  ctx.arcTo(x, y, x + r, y, r);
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

function drawCourtBackdrop(ctx: CanvasRenderingContext2D, theme: TierTheme) {
  const bg = ctx.createLinearGradient(0, 0, 1080, 1920);
  bg.addColorStop(0, '#071529');
  bg.addColorStop(0.45, '#0E2747');
  bg.addColorStop(1, '#08182E');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1080, 1920);

  const g1 = ctx.createRadialGradient(540, 560, 40, 540, 560, 620);
  g1.addColorStop(0, theme.accentGlow);
  g1.addColorStop(1, 'rgba(11,31,58,0)');
  ctx.fillStyle = g1;
  ctx.fillRect(0, 0, 1080, 1200);

  const g2 = ctx.createRadialGradient(180, 1620, 20, 180, 1620, 520);
  g2.addColorStop(0, 'rgba(34, 197, 94, 0.16)');
  g2.addColorStop(1, 'rgba(11,31,58,0)');
  ctx.fillStyle = g2;
  ctx.fillRect(0, 1000, 1080, 920);

  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.06)';
  ctx.lineWidth = 3;
  ctx.strokeRect(72, 72, 936, 1776);
  ctx.strokeRect(128, 72, 824, 1776);
  ctx.beginPath();
  ctx.moveTo(72, 960);
  ctx.lineTo(1008, 960);
  ctx.strokeStyle = theme.accentSoft;
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255,255,255,0.05)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(540, 72);
  ctx.lineTo(540, 1848);
  ctx.stroke();
  ctx.restore();
}

function drawHeader(
  ctx: CanvasRenderingContext2D,
  theme: TierTheme,
  logoImg: HTMLImageElement | null,
  db: TournamentDB,
  customSub?: string
) {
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
  ctx.fillStyle = '#9FB7D4';
  ctx.font = `700 24px ${FONT_SANS}`;
  ctx.fillText(db.tournament.subtitle, 540, 270);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = `900 74px ${FONT_DISPLAY}`;
  ctx.fillText(db.tournament.title, 540, 348);

  ctx.fillStyle = theme.accent;
  ctx.font = `700 28px ${FONT_SANS}`;
  ctx.fillText(customSub || `${db.tournament.slogan}  ·  20.12.2026`, 540, 402);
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
    roundRect(ctx, x, y, w, 170, 28);
    ctx.fillStyle = 'rgba(255,255,255,0.07)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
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

function drawFooter(ctx: CanvasRenderingContext2D, db: TournamentDB) {
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(193,208,225,0.68)';
  ctx.font = `700 22px ${FONT_SANS}`;
  ctx.fillText(
    `${db.courts['1'].name.toUpperCase()} & ${db.courts['2'].name.toUpperCase()}  ·  7 CẶP ĐÔI  ·  14 HUY CHƯƠNG`,
    540,
    1800
  );
}

function drawPodiumStep(
  ctx: CanvasRenderingContext2D,
  photos: Map<string, HTMLImageElement | null>,
  opts: {
    x: number;
    y: number;
    w: number;
    h: number;
    rank: number;
    title: string;
    medal: string;
    pair: Pair;
    accent: string;
    bg1: string;
    bg2: string;
    rAvatar: number;
    isWinner: boolean;
  }
) {
  const { x, y, w, h, rank, title, medal, pair, accent, bg1, bg2, rAvatar, isWinner } = opts;
  const cx = x + w / 2;

  if (isWinner) {
    drawCrown(ctx, cx, y - rAvatar * 2 - 96);
  }

  const offset = rAvatar * 0.68;
  const avatarY = y - rAvatar - 64;
  drawPlayerAvatar(
    ctx,
    cx - offset,
    avatarY,
    rAvatar,
    pair.players[0],
    photos.get(pair.players[0]) ?? null,
    bg1,
    bg2,
    accent,
    isWinner ? 7 : 6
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
    accent,
    isWinner ? 7 : 6
  );

  ctx.textAlign = 'center';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `${isWinner ? '900 34px' : '800 28px'} ${FONT_DISPLAY}`;
  ctx.fillText(formatPairPlayers(pair).toUpperCase(), cx, y - 22, w - 12);

  roundTopRect(ctx, x, y, w, h, 24);
  const stepGrad = ctx.createLinearGradient(x, y, x, y + h);
  if (isWinner) {
    stepGrad.addColorStop(0, 'rgba(212, 175, 55, 0.34)');
    stepGrad.addColorStop(0.45, 'rgba(16, 42, 76, 0.94)');
    stepGrad.addColorStop(1, 'rgba(11, 31, 58, 0.98)');
  } else {
    stepGrad.addColorStop(0, 'rgba(255, 255, 255, 0.14)');
    stepGrad.addColorStop(1, 'rgba(11, 31, 58, 0.96)');
  }
  ctx.fillStyle = stepGrad;
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = isWinner ? 4 : 3;
  ctx.stroke();

  ctx.fillStyle = accent;
  ctx.fillRect(x + 20, y, w - 40, 7);

  ctx.fillStyle = accent;
  ctx.font = `${isWinner ? '900 108px' : '900 76px'} ${FONT_DISPLAY}`;
  ctx.fillText(String(rank), cx, y + (isWinner ? 124 : 88));

  ctx.fillStyle = '#FFFFFF';
  ctx.font = `900 25px ${FONT_SANS}`;
  ctx.fillText(title, cx, y + h - 62, w - 24);

  roundRect(ctx, cx - 96, y + h - 46, 192, 34, 17);
  ctx.fillStyle = accent;
  ctx.fill();
  ctx.fillStyle = '#0B1F3A';
  ctx.font = `900 17px ${FONT_SANS}`;
  ctx.fillText(medal, cx, y + h - 22);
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
    drawCourtBackdrop(ctx, goldTheme);
    drawHeader(
      ctx,
      goldTheme,
      logoImg,
      db,
      isFullPodiumReady
        ? 'BỤC TRAO GIẢI CHUNG CUỘC  ·  20.12.2026'
        : 'XEM TRƯỚC BỤC TRAO GIẢI  ·  20.12.2026'
    );

    drawPodiumStep(ctx, photos, {
      x: 76,
      y: 1002,
      w: 292,
      h: 208,
      rank: 2,
      title: 'Á QUÂN',
      medal: '2 HC BẠC',
      pair: byRank[2],
      accent: '#CBD5E1',
      bg1: '#334155',
      bg2: '#1E3A8A',
      rAvatar: 64,
      isWinner: false,
    });

    drawPodiumStep(ctx, photos, {
      x: 712,
      y: 1044,
      w: 292,
      h: 166,
      rank: 3,
      title: 'HẠNG BA',
      medal: '2 HC ĐỒNG',
      pair: byRank[3],
      accent: '#F59E0B',
      bg1: '#92400E',
      bg2: '#0F766E',
      rAvatar: 64,
      isWinner: false,
    });

    drawPodiumStep(ctx, photos, {
      x: 378,
      y: 904,
      w: 324,
      h: 306,
      rank: 1,
      title: 'VÔ ĐỊCH',
      medal: '2 HC VÀNG',
      pair: byRank[1],
      accent: '#D4AF37',
      bg1: '#1D4ED8',
      bg2: '#0F766E',
      rAvatar: 80,
      isWinner: true,
    });

    const floorGrad = ctx.createLinearGradient(56, 1210, 1024, 1210);
    floorGrad.addColorStop(0, 'rgba(212,175,55,0)');
    floorGrad.addColorStop(0.5, 'rgba(212,175,55,0.85)');
    floorGrad.addColorStop(1, 'rgba(212,175,55,0)');
    ctx.fillStyle = floorGrad;
    ctx.fillRect(56, 1210, 968, 4);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#9FB7D4';
    ctx.font = `800 23px ${FONT_SANS}`;
    ctx.fillText('VINH DANH HẠNG 4 – 7  ·  2 HUY CHƯƠNG ĐỒNG / CẶP', 540, 1276);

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
      const cy = 1314 + row * (186 + 24);
      const cw = 448;
      const ch = 186;

      roundRect(ctx, cx, cy, cw, ch, 26);
      ctx.fillStyle = 'rgba(255,255,255,0.065)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.14)';
      ctx.lineWidth = 2;
      ctx.stroke();

      roundRect(ctx, cx + 22, cy + 20, 112, 34, 10);
      ctx.fillStyle = 'rgba(245, 158, 11, 0.20)';
      ctx.fill();
      ctx.fillStyle = '#FCD34D';
      ctx.font = `800 18px ${FONT_SANS}`;
      ctx.textAlign = 'center';
      ctx.fillText(`HẠNG ${rank}`, cx + 78, cy + 43);

      ctx.textAlign = 'right';
      ctx.fillStyle = '#9FB7D4';
      ctx.font = `700 18px ${FONT_SANS}`;
      ctx.fillText('2 HC Đồng', cx + cw - 22, cy + 43);

      drawPlayerAvatar(
        ctx,
        cx + 54,
        cy + 114,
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
        cy + 114,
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
      ctx.fillText(formatPairPlayers(pair), cx + 152, cy + 108, cw - 172);

      ctx.fillStyle = '#C1D0E1';
      ctx.font = `600 18px ${FONT_SANS}`;
      const shortTitle = tierInfo.title.replace(/\s*\(Hạng \d+\)/, '');
      ctx.fillText(shortTitle, cx + 152, cy + 142, cw - 172);
    });

    drawFooter(ctx, db);
    return;
  }

  if (mode === 'pair') {
    const stats = computePairStats(selectedPair.id, db);
    const theme = getTierTheme(stats.tier);
    drawCourtBackdrop(ctx, theme);
    drawHeader(ctx, theme, logoImg, db);

    drawPlayerAvatar(
      ctx,
      385,
      680,
      180,
      selectedPair.players[0],
      photos.get(selectedPair.players[0]) ?? null,
      '#1D4ED8',
      '#0F766E',
      theme.accent,
      8
    );
    drawPlayerAvatar(
      ctx,
      695,
      680,
      180,
      selectedPair.players[1],
      photos.get(selectedPair.players[1]) ?? null,
      '#0F766E',
      '#1E3A8A',
      theme.accent,
      8
    );

    ctx.textAlign = 'center';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `900 76px ${FONT_DISPLAY}`;
    ctx.fillText(formatPairPlayers(selectedPair).toUpperCase(), 540, 962, 920);

    roundRect(ctx, 430, 994, 220, 50, 25);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fill();
    ctx.fillStyle = '#E2E8F0';
    ctx.font = `800 24px ${FONT_SANS}`;
    ctx.fillText(`CẶP ${selectedPair.id} · BẢNG ${selectedPair.group}`, 540, 1028);

    roundRect(ctx, 90, 1096, 900, 224, 34);
    ctx.fillStyle = 'rgba(11,31,58,0.85)';
    ctx.fill();
    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = 4;
    ctx.stroke();

    roundRect(ctx, 290, 1126, 500, 50, 25);
    ctx.fillStyle = theme.pillBg;
    ctx.fill();
    ctx.fillStyle = theme.pillInk;
    ctx.font = `900 22px ${FONT_SANS}`;
    ctx.fillText(theme.medalText, 540, 1159);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = `900 44px ${FONT_DISPLAY}`;
    ctx.fillText(theme.rankText, 540, 1244, 840);

    ctx.fillStyle = '#9DF6BF';
    ctx.font = `700 24px ${FONT_SANS}`;
    ctx.fillText(stats.playoffSummary, 540, 1292, 840);

    const diffLabel =
      stats.pointDiff > 0 ? `+${stats.pointDiff}` : String(stats.pointDiff);
    drawStats(
      ctx,
      1374,
      [
        { val: `${stats.wins}/${stats.played}`, label: 'TRẬN THẮNG' },
        { val: String(stats.pointsFor), label: 'ĐIỂM GHI' },
        { val: diffLabel, label: 'HIỆU SỐ' },
      ],
      theme
    );

    roundRect(ctx, 140, 1590, 800, 96, 24);
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    ctx.fill();
    ctx.fillStyle = '#C1D0E1';
    ctx.font = `600 24px ${FONT_SANS}`;
    ctx.fillText(
      stats.longestStreak > 0
        ? `Chuỗi điểm dài nhất: +${stats.longestStreak} điểm liên tiếp`
        : 'Đôi nam nữ FWB OPEN 2026 · Chúc thi đấu bùng nổ!',
      540,
      1646,
      740
    );

    drawFooter(ctx, db);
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
  const refCounts = computeRefCounts(db.matches);
  const refMatches = refCounts[targetName] ?? 0;

  drawCourtBackdrop(ctx, theme);
  drawHeader(ctx, theme, logoImg, db);

  const px = 250;
  const py = 468;
  const pw = 580;
  const ph = 640;

  ctx.save();
  roundRect(ctx, px, py, pw, ph, 44);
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
    ctx.arc(540, py + 230, 125, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(540, py + 620, 260, 210, 0, Math.PI, 0, false);
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.font = `900 150px ${FONT_DISPLAY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(getPlayerInitials(targetName), 540, py + ph * 0.44);
  }

  const fade = ctx.createLinearGradient(0, py + ph - 180, 0, py + ph);
  fade.addColorStop(0, 'rgba(7,21,41,0)');
  fade.addColorStop(1, 'rgba(7,21,41,0.75)');
  ctx.fillStyle = fade;
  ctx.fillRect(px, py + ph - 180, pw, 180);
  ctx.restore();

  roundRect(ctx, px, py, pw, ph, 44);
  ctx.strokeStyle = theme.accent;
  ctx.lineWidth = 6;
  ctx.stroke();

  // Partner badge bottom-right of portrait
  roundRect(ctx, 540, py + ph - 54, 326, 88, 44);
  ctx.fillStyle = '#0B1F3A';
  ctx.fill();
  ctx.strokeStyle = theme.accent;
  ctx.lineWidth = 3;
  ctx.stroke();

  drawPlayerAvatar(
    ctx,
    586,
    py + ph - 10,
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
  ctx.fillText(`ĐỒNG ĐỘI · ${ownerPair.id}`, 634, py + ph - 18);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `900 26px ${FONT_SANS}`;
  ctx.fillText(partnerName, 634, py + ph + 16, 210);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `900 94px ${FONT_DISPLAY}`;
  ctx.fillText(targetName.toUpperCase(), 540, 1244, 860);

  roundRect(ctx, 210, 1280, 660, 62, 31);
  ctx.fillStyle = theme.pillBg;
  ctx.fill();
  ctx.fillStyle = theme.pillInk;
  ctx.font = `900 25px ${FONT_SANS}`;
  ctx.fillText(theme.medalSolo, 540, 1320, 620);

  ctx.fillStyle = '#C1D0E1';
  ctx.font = `700 27px ${FONT_SANS}`;
  ctx.fillText(theme.rankText, 540, 1400, 860);

  drawStats(
    ctx,
    1460,
    [
      { val: `${stats.wins}/${stats.played}`, label: 'TRẬN THẮNG' },
      { val: String(stats.pointsFor), label: 'TỔNG ĐIỂM' },
      { val: `${refMatches} TRẬN`, label: 'TRỌNG TÀI' },
    ],
    theme
  );

  drawFooter(ctx, db);
}
