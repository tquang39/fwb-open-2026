import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, Check, Loader2 } from 'lucide-react';
import { GlassLayer } from './glass-layer';

export interface GlassSlideToConfirmProps {
  label: string;
  confirmedLabel?: string;
  onConfirm: () => void | Promise<void>;
  disabled?: boolean;
  tone?: 'danger' | 'navy' | 'live';
  className?: string;
}

const TRACK_TONES = {
  danger: 'bg-danger/10 border-danger/25 text-danger',
  navy: 'bg-navy-950/10 border-navy-950/15 text-ink',
  live: 'bg-live/15 border-live/30 text-live-ink',
} as const;

const FILL_TONES = {
  danger: 'bg-danger/20',
  navy: 'bg-navy-950/15',
  live: 'bg-live/25',
} as const;

const THUMB_TONES = {
  danger: 'bg-danger text-white border-white/30',
  navy: 'bg-navy-950 text-white border-white/30',
  live: 'bg-live text-navy-950 border-white/40',
} as const;

const THRESHOLD_RATIO = 0.82;
const THUMB_SIZE = 44;
const TRACK_PADDING = 4;

/**
 * Spring-physics slide-to-confirm control with a draggable WebGL2 GlassLayer thumb
 * to prevent accidental taps on high-stakes referee actions.
 */
export const GlassSlideToConfirm: React.FC<GlassSlideToConfirmProps> = ({
  label,
  confirmedLabel = 'Đang xác nhận...',
  onConfirm,
  disabled = false,
  tone = 'danger',
  className = '',
}) => {
  const trackRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef(false);
  const startXRef = useRef(0);
  const currentXRef = useRef(0);

  const [offsetX, setOffsetX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [isPending, setIsPending] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [maxSlide, setMaxSlide] = useState(220);

  const computeMaxSlide = useCallback(() => {
    const width = trackRef.current?.clientWidth ?? 0;
    const max = Math.max(80, width - THUMB_SIZE - TRACK_PADDING * 2);
    setMaxSlide(max);
    return max;
  }, []);

  useEffect(() => {
    computeMaxSlide();
    window.addEventListener('resize', computeMaxSlide);
    return () => window.removeEventListener('resize', computeMaxSlide);
  }, [computeMaxSlide]);

  const triggerConfirm = useCallback(async () => {
    if (disabled || isPending || confirmed) return;
    setConfirmed(true);
    setIsPending(true);
    const max = computeMaxSlide();
    currentXRef.current = max;
    setOffsetX(max);
    try {
      await onConfirm();
    } finally {
      setIsPending(false);
    }
  }, [computeMaxSlide, confirmed, disabled, isPending, onConfirm]);

  const handlePointerDown: React.PointerEventHandler<HTMLButtonElement> = (e) => {
    if (disabled || isPending || confirmed) return;
    const max = computeMaxSlide();
    draggingRef.current = true;
    setIsDragging(true);
    startXRef.current = e.clientX - currentXRef.current;
    e.currentTarget.setPointerCapture(e.pointerId);
    setMaxSlide(max);
  };

  const handlePointerMove: React.PointerEventHandler<HTMLButtonElement> = (e) => {
    if (!draggingRef.current) return;
    const next = Math.max(0, Math.min(maxSlide, e.clientX - startXRef.current));
    currentXRef.current = next;
    setOffsetX(next);
  };

  const handlePointerEnd = () => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    setIsDragging(false);
    const max = computeMaxSlide();
    if (currentXRef.current >= max * THRESHOLD_RATIO) {
      void triggerConfirm();
    } else {
      currentXRef.current = 0;
      setOffsetX(0);
    }
  };

  const handleKeyDown: React.KeyboardEventHandler<HTMLButtonElement> = (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      void triggerConfirm();
    }
  };

  const progressRatio = maxSlide > 0 ? Math.min(1, offsetX / maxSlide) : 0;

  return (
    <div
      ref={trackRef}
      className={`relative h-[52px] w-full rounded-full border p-1 flex items-center select-none overflow-hidden touch-none ${
        TRACK_TONES[tone]
      } ${disabled ? 'opacity-50 pointer-events-none' : ''} ${className}`}
    >
      {/* Fill progress */}
      <div
        aria-hidden="true"
        className={`absolute inset-y-0 left-0 rounded-full pointer-events-none ${FILL_TONES[tone]} ${
          isDragging ? '' : 'transition-[width] duration-300 ease-out'
        }`}
        style={{ width: offsetX > 0 ? `${offsetX + THUMB_SIZE + TRACK_PADDING}px` : '0px' }}
      />

      {/* Center prompt label */}
      <span
        className="relative z-10 w-full text-center pl-12 pr-4 text-[12.5px] font-extrabold pointer-events-none truncate transition-opacity duration-150"
        style={{ opacity: confirmed ? 1 : Math.max(0.25, 1 - progressRatio * 0.85) }}
      >
        {confirmed ? confirmedLabel : label}
      </span>

      {/* Draggable WebGL2 Glass Thumb */}
      <button
        type="button"
        role="slider"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(progressRatio * 100)}
        disabled={disabled || isPending}
        data-glass-host=""
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
        onKeyDown={handleKeyDown}
        className={`relative z-20 size-11 rounded-full border flex items-center justify-center shrink-0 cursor-grab active:cursor-grabbing shadow-md outline-none focus-visible:ring-2 focus-visible:ring-gold ${
          THUMB_TONES[tone]
        } ${
          isDragging
            ? ''
            : 'transition-transform duration-350 ease-[cubic-bezier(0.34,1.56,0.64,1)]'
        }`}
        style={{
          position: 'absolute',
          left: `${TRACK_PADDING}px`,
          transform: `translate3d(${offsetX}px, 0, 0)`,
        }}
      >
        <GlassLayer material="tinted" pull={false} />
        <span className="relative z-10 flex items-center justify-center">
          {isPending ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : confirmed ? (
            <Check className="w-4 h-4" />
          ) : (
            <ArrowRight className="w-4 h-4" />
          )}
        </span>
      </button>
    </div>
  );
};
