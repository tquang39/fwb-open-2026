import React, { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';
import { gsap, prefersReducedMotion, useGSAP } from '../lib/motion';

interface ModalSheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  eyebrow?: string;
  dark?: boolean;
  maxWidthClass?: string;
  children: React.ReactNode;
}

export const ModalSheet: React.FC<ModalSheetProps> = ({
  open,
  onClose,
  title,
  subtitle,
  eyebrow,
  dark = false,
  maxWidthClass = 'max-w-[460px]',
  children,
}) => {
  const titleId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const backdropRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  useGSAP(
    () => {
      if (!open || prefersReducedMotion()) return;
      if (backdropRef.current) {
        gsap.fromTo(
          backdropRef.current,
          { opacity: 0 },
          { opacity: 1, duration: 0.2, ease: 'power2.out' }
        );
      }
      if (panelRef.current) {
        gsap.fromTo(
          panelRef.current,
          { y: 28, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.24,
            ease: 'power3.out',
            clearProps: 'transform',
          }
        );
      }
    },
    { scope: rootRef, dependencies: [open] }
  );

  if (!open) return null;

  return (
    <div
      ref={rootRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center"
    >
      <div
        ref={backdropRef}
        onClick={onClose}
        aria-hidden="true"
        className="fixed inset-0 bg-navy-950/55 backdrop-blur-md"
      />
      <div
        ref={panelRef}
        onClick={(e) => e.stopPropagation()}
        className={`relative z-10 w-full ${maxWidthClass} rounded-t-sheet sm:rounded-sheet p-4 pb-safe max-h-[90dvh] overflow-y-auto shadow-2xl ${
          dark
            ? 'liquid-glass-dark text-white'
            : 'liquid-glass-light text-ink'
        }`}
      >
        <div
          aria-hidden="true"
          className={`w-10 h-1 rounded-full mx-auto mb-3 sm:hidden ${
            dark ? 'bg-white/25' : 'bg-navy-950/15'
          }`}
        />
        <div className="pb-4">
          <div className="flex items-start justify-between gap-2 mb-3">
            <div className="min-w-0">
              {eyebrow && (
                <div
                  className={`text-[11px] font-bold tracking-[0.5px] uppercase ${
                    dark ? 'text-ink-on-dark' : 'text-ink-muted'
                  }`}
                >
                  {eyebrow}
                </div>
              )}
              <h3 id={titleId} className="text-[17px] font-extrabold leading-snug">
                {title}
              </h3>
              {subtitle && (
                <p
                  className={`text-[12px] mt-0.5 ${
                    dark ? 'text-ink-on-dark' : 'text-ink-muted'
                  }`}
                >
                  {subtitle}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng"
              className={`size-11 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                dark
                  ? 'bg-navy-700 text-white hover:bg-navy-600'
                  : 'bg-canvas text-ink hover:bg-surface-tint'
              }`}
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          {children}
        </div>
      </div>
    </div>
  );
};
