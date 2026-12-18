import React from 'react';

export type LiquidSurfaceVariant = 'light' | 'dark' | 'dock';

export interface LiquidSurfaceProps extends React.HTMLAttributes<HTMLElement> {
  as?: 'div' | 'section' | 'article';
  variant?: LiquidSurfaceVariant;
  interactive?: boolean;
  chromaticRim?: boolean;
  children: React.ReactNode;
}

const VARIANT_CLASSES: Record<LiquidSurfaceVariant, string> = {
  light: 'liquid-glass-light',
  dark: 'liquid-glass-dark',
  dock: 'liquid-glass-dock',
};

/**
 * Lightweight Liquid Glass surface wrapper combining frosted specular layers
 * with optional pointer-reactive sheen (`--mx`, `--my`) and chromatic rim.
 */
export const LiquidSurface: React.FC<LiquidSurfaceProps> = ({
  as = 'div',
  variant = 'light',
  interactive = false,
  chromaticRim = false,
  className = '',
  onPointerMove,
  children,
  ...rest
}) => {
  const Tag = as;

  const handlePointerMove: React.PointerEventHandler<HTMLElement> = (e) => {
    if (interactive) {
      const rect = e.currentTarget.getBoundingClientRect();
      e.currentTarget.style.setProperty('--mx', `${e.clientX - rect.left}px`);
      e.currentTarget.style.setProperty('--my', `${e.clientY - rect.top}px`);
    }
    onPointerMove?.(e);
  };

  const classes = [
    VARIANT_CLASSES[variant],
    interactive ? 'liquid-specular' : '',
    chromaticRim ? 'liquid-chromatic-rim' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <Tag
      className={classes}
      onPointerMove={interactive || onPointerMove ? handlePointerMove : undefined}
      {...rest}
    >
      {children}
    </Tag>
  );
};
