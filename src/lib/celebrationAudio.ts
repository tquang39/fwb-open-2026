import type { CelebrationIntensity } from './celebration';

const SOUND_PREF_KEY = 'fwb_celebration_sound_enabled';
const SOUND_EVENT = 'fwb-celebration-sound-change';

interface WebkitAudioWindow extends Window {
  webkitAudioContext?: typeof AudioContext;
}

let sharedAudioCtx: AudioContext | null = null;
let silentUnlocked = false;

function getAudioContextConstructor(): typeof AudioContext | null {
  if (typeof window === 'undefined') return null;
  return (
    window.AudioContext ||
    (window as WebkitAudioWindow).webkitAudioContext ||
    null
  );
}

function getOrCreateAudioContext(): AudioContext | null {
  const Ctor = getAudioContextConstructor();
  if (!Ctor) return null;
  if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
    sharedAudioCtx = new Ctor();
    silentUnlocked = false;
  }
  return sharedAudioCtx;
}

export function isCelebrationSoundEnabled(): boolean {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return true;
    return window.localStorage.getItem(SOUND_PREF_KEY) !== '0';
  } catch {
    return true;
  }
}

export function setCelebrationSoundEnabled(enabled: boolean): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(SOUND_PREF_KEY, enabled ? '1' : '0');
    }
  } catch {
    // Ignore storage errors
  }

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent<boolean>(SOUND_EVENT, { detail: enabled }));
  }
}

export function subscribeCelebrationSound(
  listener: (enabled: boolean) => void
): () => void {
  if (typeof window === 'undefined') return () => {};

  const handleCustom = (event: Event) => {
    const customEvent = event as CustomEvent<boolean>;
    if (typeof customEvent.detail === 'boolean') {
      listener(customEvent.detail);
    } else {
      listener(isCelebrationSoundEnabled());
    }
  };

  const handleStorage = (event: StorageEvent) => {
    if (event.key === SOUND_PREF_KEY) {
      listener(isCelebrationSoundEnabled());
    }
  };

  window.addEventListener(SOUND_EVENT, handleCustom);
  window.addEventListener('storage', handleStorage);

  return () => {
    window.removeEventListener(SOUND_EVENT, handleCustom);
    window.removeEventListener('storage', handleStorage);
  };
}

export function unlockAudioNow(): void {
  try {
    const ctx = getOrCreateAudioContext();
    if (!ctx) return;

    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    if (!silentUnlocked) {
      const buffer = ctx.createBuffer(1, 1, 22050);
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(ctx.destination);
      source.start(0);
      silentUnlocked = true;
    }
  } catch {
    // Ignore audio context restrictions
  }
}

export function initAudioUnlockListeners(): () => void {
  if (typeof window === 'undefined') return () => {};

  let cleanedUp = false;

  const cleanup = () => {
    if (cleanedUp) return;
    cleanedUp = true;
    window.removeEventListener('pointerdown', handleGesture);
    window.removeEventListener('touchstart', handleGesture);
    window.removeEventListener('keydown', handleGesture);
  };

  const handleGesture = () => {
    unlockAudioNow();
    if (sharedAudioCtx?.state === 'running') {
      cleanup();
    }
  };

  window.addEventListener('pointerdown', handleGesture, { passive: true });
  window.addEventListener('touchstart', handleGesture, { passive: true });
  window.addEventListener('keydown', handleGesture, { passive: true });

  return cleanup;
}

function scheduleTone(
  ctx: AudioContext,
  freq: number,
  startAt: number,
  duration: number,
  type: OscillatorType,
  peakGain: number
): void {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, startAt);

  gain.gain.setValueAtTime(0.0001, startAt);
  gain.gain.linearRampToValueAtTime(peakGain, startAt + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(startAt);
  osc.stop(startAt + duration + 0.02);
}

export function playVictorySound(
  intensity: CelebrationIntensity = 'normal',
  forcePlay = false
): boolean {
  if (!forcePlay && !isCelebrationSoundEnabled()) return false;

  try {
    const ctx = getOrCreateAudioContext();
    if (!ctx) return false;

    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    const baseTime = ctx.currentTime + 0.02;

    if (intensity === 'championship') {
      // Grand 6-note arpeggio ending on a warm C-major triad bloom
      const notes = [392.0, 523.25, 659.25, 783.99, 1046.5, 1318.51];
      notes.forEach((freq, idx) => {
        const isLast = idx === notes.length - 1;
        const t = baseTime + idx * 0.115;
        const dur = isLast ? 0.65 : 0.22;
        scheduleTone(ctx, freq, t, dur, 'triangle', isLast ? 0.16 : 0.14);
        scheduleTone(ctx, freq * 0.5, t, dur * 0.9, 'sine', 0.06);
      });
      // Warm final triad bloom alongside the last hit
      const finalAt = baseTime + (notes.length - 1) * 0.115;
      scheduleTone(ctx, 783.99, finalAt, 0.65, 'sine', 0.07);
      scheduleTone(ctx, 1046.5, finalAt, 0.65, 'sine', 0.08);
      return true;
    }

    if (intensity === 'major') {
      const notes = [523.25, 659.25, 783.99, 987.77, 1046.5];
      notes.forEach((freq, idx) => {
        const isLast = idx === notes.length - 1;
        const t = baseTime + idx * 0.11;
        const dur = isLast ? 0.5 : 0.2;
        scheduleTone(ctx, freq, t, dur, 'triangle', isLast ? 0.17 : 0.14);
        scheduleTone(ctx, freq * 0.5, t, dur * 0.85, 'sine', 0.05);
      });
      const finalAt = baseTime + (notes.length - 1) * 0.11;
      scheduleTone(ctx, 783.99, finalAt, 0.5, 'sine', 0.07);
      return true;
    }

    // Normal match win: crisp 4-note upbeat sports arpeggio
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      const isLast = idx === notes.length - 1;
      const t = baseTime + idx * 0.105;
      const dur = isLast ? 0.42 : 0.19;
      scheduleTone(ctx, freq, t, dur, 'triangle', isLast ? 0.17 : 0.14);
      scheduleTone(ctx, freq * 0.5, t, dur * 0.85, 'sine', 0.05);
    });

    return true;
  } catch {
    return false;
  }
}

export function triggerVictoryVibration(
  intensity: CelebrationIntensity = 'normal'
): boolean {
  try {
    if (
      typeof navigator === 'undefined' ||
      typeof navigator.vibrate !== 'function'
    ) {
      return false;
    }

    const pattern =
      intensity === 'championship'
        ? [100, 60, 100, 60, 120, 60, 240]
        : intensity === 'major'
        ? [90, 55, 90, 55, 170]
        : [75, 50, 135];

    return Boolean(navigator.vibrate(pattern));
  } catch {
    return false;
  }
}
