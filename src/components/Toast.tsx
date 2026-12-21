'use client';

import { Check } from 'lucide-react';

interface ToastProps {
  message: string | null;
}

export default function Toast({ message }: ToastProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`pointer-events-none fixed top-[calc(5rem+env(safe-area-inset-top,0px))] left-1/2 z-[70] w-full max-w-[calc(100vw-2rem)] -translate-x-1/2 flex justify-center transition-all duration-150 ease-out sm:top-24 sm:w-auto ${
        message
          ? 'translate-y-0 opacity-100'
          : '-translate-y-2 opacity-0'
      }`}
    >
      {message && (
        <div className="inline-flex max-w-full items-center gap-2.5 rounded-sm bg-[#111111] px-4 py-3 text-center text-xs font-medium uppercase tracking-[0.08em] text-[#f5f5f5] shadow-[0_14px_36px_rgba(17,17,17,0.22)] sm:px-5 sm:whitespace-nowrap">
          <Check className="h-4 w-4 shrink-0 text-[#ebebeb]" />
          <span className="leading-snug">{message}</span>
        </div>
      )}
    </div>
  );
}
