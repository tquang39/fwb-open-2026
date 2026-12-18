export const PLAYER_PHOTO_MAP: Record<string, string | null> = {
  'Vân': '/players/van.jpg',
  'Hiếu': '/players/hieu.jpg',
  'Oanh': '/players/oanh.png',
  'Thắng': '/players/thang.png',
  'Ngân': '/players/ngan.png',
  'Tùng': '/players/tung.JPG',
  'Thương': '/players/thuong.png',
  'Tuấn Anh': null,
  'Hoài': '/players/hoai.png',
  'Đức': '/players/duc.png',
  'Bình': null,
  'Lưu': '/players/luu.png',
  'Huyền': '/players/huyen.png',
  'Long': '/players/long.png',
};

export function getPlayerPhotoUrl(name: string): string | null {
  return PLAYER_PHOTO_MAP[name] ?? null;
}

export function getPlayerInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 1).toUpperCase();
  return `${parts[0].slice(0, 1)}${parts[parts.length - 1].slice(0, 1)}`.toUpperCase();
}

export function loadImageSafe(src: string | null): Promise<HTMLImageElement | null> {
  if (!src || typeof Image === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}
