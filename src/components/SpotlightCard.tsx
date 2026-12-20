'use client';

import {
  useRef,
  type CSSProperties,
  type MouseEvent,
  type ReactNode,
} from 'react';

interface SpotlightCardProps {
  children: ReactNode;
  className?: string;
  dark?: boolean;
  beam?: boolean;
  onClick?: () => void;
  ariaPressed?: boolean;
  testId?: string;
}

/**
 * Інтерактивна картка зі світловою плямою під курсором і опційним рухомим контуром.
 * Працює через CSS-змінні та transform — без зайвих перерендерів.
 */
export default function SpotlightCard({
  children,
  className = '',
  dark = false,
  beam = false,
  onClick,
  ariaPressed,
  testId,
}: SpotlightCardProps) {
  const ref = useRef<HTMLButtonElement | null>(null);

  const handleMouseMove = (event: MouseEvent<HTMLButtonElement>) => {
    const el = ref.current;
    if (!el || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
      return;
    }
    const rect = el.getBoundingClientRect();
    el.style.setProperty('--spot-x', `${event.clientX - rect.left}px`);
    el.style.setProperty('--spot-y', `${event.clientY - rect.top}px`);
  };

  const spotStyle = {
    '--spot-color': dark
      ? 'rgba(255, 255, 255, 0.12)'
      : 'rgba(10, 10, 11, 0.065)',
  } as CSSProperties;

  return (
    <button
      ref={ref}
      type="button"
      data-testid={testId}
      aria-pressed={ariaPressed}
      onClick={onClick}
      onMouseMove={handleMouseMove}
      style={spotStyle}
      className={`kant-spotlight-card group relative block w-full rounded-sm p-px text-left transition-colors duration-300 cursor-pointer ${
        dark
          ? 'bg-[#27272a] text-white'
          : 'bg-[#d4d4d8] text-[#0a0a0b] hover:bg-[#0a0a0b]'
      } ${className}`}
    >
      {/* Анімований світловий промінь по контуру для головної/обраної картки */}
      {beam && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden rounded-sm"
        >
          <span
            className="kant-border-beam absolute top-1/2 left-1/2 h-[220%] w-[220%]"
            style={{
              background: dark
                ? 'conic-gradient(from 0deg, transparent 0deg, transparent 275deg, rgba(255,255,255,0.85) 325deg, transparent 360deg)'
                : 'conic-gradient(from 0deg, transparent 0deg, transparent 275deg, rgba(10,10,11,0.75) 325deg, transparent 360deg)',
            }}
          />
        </span>
      )}

      <div
        className={`relative z-10 flex h-full w-full flex-col justify-between rounded-[1px] p-5 sm:p-9 transition-colors duration-300 ${
          dark
            ? 'bg-[#09090b] text-white'
            : 'bg-white text-[#0a0a0b] group-hover:bg-[#fafafa]'
        }`}
      >
        {children}
      </div>
    </button>
  );
}
