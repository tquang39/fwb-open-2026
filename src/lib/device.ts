import type { Match } from '../types/tournament';

const DEVICE_ID_KEY = 'fwb_device_id';
const DEVICE_LABEL_KEY = 'fwb_device_label';
const MY_PLAYER_KEY = 'fwb_my_player';
const DEVICE_MODE_KEY = 'fwb_device_mode';
const PENDING_MATCH_PREFIX = 'fwb_pending_match_';

export type DeviceMode = 'unset' | 'player' | 'spectator' | 'referee_kiosk';

function generateUUID(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function getDeviceId(): string {
  if (typeof window === 'undefined') return 'ssr-device';
  const params = new URLSearchParams(window.location.search);
  const sim = params.get('simDevice');
  if (sim && sim.trim()) {
    return `sim_${sim.trim()}`;
  }
  let existing = window.localStorage.getItem(DEVICE_ID_KEY);
  if (!existing) {
    existing = generateUUID();
    window.localStorage.setItem(DEVICE_ID_KEY, existing);
  }
  return existing;
}

export function getDeviceLabel(): string {
  if (typeof window === 'undefined') return 'Máy trọng tài';
  return window.localStorage.getItem(DEVICE_LABEL_KEY) || '';
}

export function setDeviceLabel(label: string): void {
  if (typeof window === 'undefined') return;
  if (label.trim()) {
    window.localStorage.setItem(DEVICE_LABEL_KEY, label.trim());
  } else {
    window.localStorage.removeItem(DEVICE_LABEL_KEY);
  }
}

export function getMyPlayer(): string | null {
  if (typeof window === 'undefined') return null;
  return window.localStorage.getItem(MY_PLAYER_KEY);
}

export function setMyPlayer(name: string | null): void {
  if (typeof window === 'undefined') return;
  if (name) {
    window.localStorage.setItem(MY_PLAYER_KEY, name);
  } else {
    window.localStorage.removeItem(MY_PLAYER_KEY);
  }
}

export function getDeviceMode(): DeviceMode {
  if (typeof window === 'undefined') return 'unset';
  const raw = window.localStorage.getItem(DEVICE_MODE_KEY);
  if (raw === 'player' || raw === 'spectator' || raw === 'referee_kiosk') {
    return raw;
  }
  if (getMyPlayer()) {
    return 'player';
  }
  return 'unset';
}

export function setDeviceMode(mode: DeviceMode): void {
  if (typeof window === 'undefined') return;
  if (mode === 'unset') {
    window.localStorage.removeItem(DEVICE_MODE_KEY);
  } else {
    window.localStorage.setItem(DEVICE_MODE_KEY, mode);
  }
}

export function savePendingMatchDraft(match: Match): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(`${PENDING_MATCH_PREFIX}${match.id}`, JSON.stringify(match));
  } catch {
    // Ignore quota errors
  }
}

export function clearPendingMatchDraft(matchId: string): void {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem(`${PENDING_MATCH_PREFIX}${matchId}`);
}

export function getAllPendingMatchDrafts(): Match[] {
  if (typeof window === 'undefined') return [];
  const drafts: Match[] = [];
  for (let i = 0; i < window.localStorage.length; i += 1) {
    const key = window.localStorage.key(i);
    if (key && key.startsWith(PENDING_MATCH_PREFIX)) {
      try {
        const raw = window.localStorage.getItem(key);
        if (raw) {
          drafts.push(JSON.parse(raw) as Match);
        }
      } catch {
        // Ignore malformed cache
      }
    }
  }
  return drafts;
}
