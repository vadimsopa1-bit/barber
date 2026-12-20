'use client';

import {
  useEffect,
  useRef,
  type ButtonHTMLAttributes,
  type ReactNode,
} from 'react';
import gsap from 'gsap';

interface MagneticButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode;
  strength?: number;
  shimmer?: boolean;
  shimmerTone?: 'light' | 'dark';
}

/**
 * Делікатна магнітна реакція та світловий блік для головних кнопок запису (тільки desktop).
 * Анімує виключно transform і автоматично очищує слухачі при анмаунті.
 */
export default function MagneticButton({
  children,
  className = '',
  strength = 0.24,
  shimmer = true,
  shimmerTone = 'light',
  type = 'button',
  ...props
}: MagneticButtonProps) {
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const labelRef = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    const button = buttonRef.current;
    const label = labelRef.current;
    if (!button || !label) {
      return;
    }

    const prefersReducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;
    const isDesktopPointer = window.matchMedia(
      '(min-width: 1024px) and (hover: hover) and (pointer: fine)'
    ).matches;

    if (prefersReducedMotion || !isDesktopPointer) {
      return;
    }

    const ctx = gsap.context(() => {
      const moveX = gsap.quickTo(button, 'x', {
        duration: 0.42,
        ease: 'power3.out',
      });
      const moveY = gsap.quickTo(button, 'y', {
        duration: 0.42,
        ease: 'power3.out',
      });
      const labelX = gsap.quickTo(label, 'x', {
        duration: 0.48,
        ease: 'power3.out',
      });
      const labelY = gsap.quickTo(label, 'y', {
        duration: 0.48,
        ease: 'power3.out',
      });

      const handleMove = (event: MouseEvent) => {
        const rect = button.getBoundingClientRect();
        const relX = event.clientX - (rect.left + rect.width / 2);
        const relY = event.clientY - (rect.top + rect.height / 2);
        const clampedX = Math.max(-8, Math.min(8, relX * strength));
        const clampedY = Math.max(-6, Math.min(6, relY * strength));

        moveX(clampedX);
        moveY(clampedY);
        labelX(clampedX * 0.36);
        labelY(clampedY * 0.36);
      };

      const handleLeave = () => {
        moveX(0);
        moveY(0);
        labelX(0);
        labelY(0);
      };

      button.addEventListener('mousemove', handleMove);
      button.addEventListener('mouseleave', handleLeave);

      return () => {
        button.removeEventListener('mousemove', handleMove);
        button.removeEventListener('mouseleave', handleLeave);
      };
    }, buttonRef);

    return () => ctx.revert();
  }, [strength]);

  return (
    <button
      ref={buttonRef}
      type={type}
      className={`relative overflow-hidden will-change-transform ${className}`}
      {...props}
    >
      {shimmer && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]"
        >
          <span
            className={`kant-shimmer-beam absolute inset-y-0 left-0 w-1/3 ${
              shimmerTone === 'light'
                ? 'bg-gradient-to-r from-transparent via-white/22 to-transparent'
                : 'bg-gradient-to-r from-transparent via-black/10 to-transparent'
            }`}
          />
        </span>
      )}
      <span
        ref={labelRef}
        className="relative z-10 inline-flex items-center justify-center will-change-transform"
      >
        {children}
      </span>
    </button>
  );
}
