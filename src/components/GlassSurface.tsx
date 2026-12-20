import React, { useCallback } from 'react';

interface GlassSurfaceProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'default' | 'elevated' | 'clear';
  interactive?: boolean;
}

export const GlassSurface: React.FC<GlassSurfaceProps> = ({
  variant = 'default',
  interactive = false,
  className = '',
  onPointerMove,
  children,
  ...rest
}) => {
  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (interactive) {
        const rect = e.currentTarget.getBoundingClientRect();
        const x = ((e.clientX - rect.left) / rect.width) * 100;
        const y = ((e.clientY - rect.top) / rect.height) * 100;
        e.currentTarget.style.setProperty('--gx', `${x.toFixed(1)}%`);
        e.currentTarget.style.setProperty('--gy', `${y.toFixed(1)}%`);
      }
      onPointerMove?.(e);
    },
    [interactive, onPointerMove]
  );

  const baseClass =
    variant === 'elevated'
      ? 'liquid-glass-elevated'
      : variant === 'clear'
        ? 'liquid-glass-clear'
        : 'liquid-glass';

  return (
    <div
      className={`${baseClass} ${interactive ? 'liquid-sheen' : ''} ${className}`}
      onPointerMove={interactive ? handlePointerMove : onPointerMove}
      {...rest}
    >
      {children}
    </div>
  );
};
