import React from 'react';

export const ShuttleIcon: React.FC<{ className?: string }> = ({ className = 'w-3.5 h-3.5' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <path d="M12 19a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z" fill="currentColor" fillOpacity="0.25" />
    <path d="m10 14-5-8 4-2 3 7" />
    <path d="m14 14 5-8-4-2-3 7" />
    <path d="M12 13V4" />
    <path d="M7.5 6.5h9" />
  </svg>
);

export const CourtGridIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg
    viewBox="0 0 20 20"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.5"
    className={className}
    aria-hidden="true"
  >
    <rect x="2" y="3" width="16" height="14" rx="1.5" />
    <line x1="10" y1="3" x2="10" y2="17" />
    <line x1="2" y1="10" x2="18" y2="10" />
    <line x1="5" y1="3" x2="5" y2="17" strokeOpacity="0.6" />
    <line x1="15" y1="3" x2="15" y2="17" strokeOpacity="0.6" />
  </svg>
);

export const HeroCourtLinesSvg: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    viewBox="0 0 160 130"
    fill="none"
    className={className}
    aria-hidden="true"
  >
    <g transform="rotate(-22 80 65)" stroke="#48688C" strokeWidth="1.5">
      <rect x="20" y="10" width="120" height="100" rx="2" />
      <line x1="34" y1="10" x2="34" y2="110" />
      <line x1="126" y1="10" x2="126" y2="110" />
      <line x1="20" y1="36" x2="140" y2="36" />
      <line x1="20" y1="84" x2="140" y2="84" />
      <line x1="80" y1="10" x2="80" y2="110" />
      <line x1="20" y1="60" x2="140" y2="60" stroke="#D4AF37" strokeWidth="2.5" />
    </g>
  </svg>
);
