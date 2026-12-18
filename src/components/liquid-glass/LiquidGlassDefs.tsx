import React from 'react';

/**
 * Mounts a single global SVG displacement filter definition inspired by
 * rdev/liquid-glass-react. Browsers supporting SVG backdrop filters can
 * reference `#fwb-liquid-refract`; others fall back seamlessly to CSS
 * backdrop-filter + specular rim highlights.
 */
export const LiquidGlassDefs: React.FC = () => {
  return (
    <svg
      width="0"
      height="0"
      aria-hidden="true"
      focusable="false"
      className="fixed top-0 left-0 pointer-events-none opacity-0"
    >
      <defs>
        <filter id="fwb-liquid-refract" x="-10%" y="-10%" width="120%" height="120%">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.014 0.014"
            numOctaves="2"
            seed="7"
            result="noise"
          />
          <feGaussianBlur in="noise" stdDeviation="2" result="softNoise" />
          <feDisplacementMap
            in="SourceGraphic"
            in2="softNoise"
            scale="16"
            xChannelSelector="R"
            yChannelSelector="G"
          />
        </filter>
      </defs>
    </svg>
  );
};
