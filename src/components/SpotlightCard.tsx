'use client';

import type { ReactNode } from 'react';

interface SpotlightCardProps {
  children: ReactNode;
  className?: string;
  selected?: boolean;
  dark?: boolean;
  beam?: boolean;
  onClick?: () => void;
  ariaPressed?: boolean;
  testId?: string;
}

export default function SpotlightCard({
  children,
  className = '',
  selected = false,
  onClick,
  ariaPressed,
  testId,
}: SpotlightCardProps) {
  return (
    <button
      type="button"
      data-testid={testId}
      aria-pressed={ariaPressed}
      onClick={onClick}
      className={`group flex h-full w-full flex-col justify-between rounded-sm border p-5 text-left transition-colors duration-150 ease-out cursor-pointer sm:p-6 ${
        selected
          ? 'border-[#111111] bg-[#eae8e3] text-[#111111]'
          : 'border-[rgba(17,17,17,0.12)] bg-[#f5f4f0] text-[#111111] hover:border-[#111111]'
      } ${className}`}
    >
      {children}
    </button>
  );
}
