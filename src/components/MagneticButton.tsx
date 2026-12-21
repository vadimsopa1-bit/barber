'use client';

import type { ButtonHTMLAttributes, ReactNode } from 'react';

interface MagneticButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode;
  strength?: number;
  shimmer?: boolean;
  shimmerTone?: 'light' | 'dark';
}

export default function MagneticButton({
  children,
  className = '',
  type = 'button',
  strength: _strength,
  shimmer: _shimmer,
  shimmerTone: _shimmerTone,
  ...props
}: MagneticButtonProps) {
  return (
    <button
      type={type}
      className={className}
      {...props}
    >
      {children}
    </button>
  );
}
