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
      className={`pointer-events-none fixed top-[calc(5rem+env(safe-area-inset-top,0px))] left-1/2 z-[70] w-full max-w-[calc(100vw-2rem)] -translate-x-1/2 flex justify-center transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] sm:top-24 sm:w-auto ${
        message
          ? 'translate-y-0 opacity-100'
          : '-translate-y-3 opacity-0'
      }`}
    >
      {message && (
        <div className="inline-flex max-w-full items-center gap-2.5 rounded-sm border border-white/15 bg-[#09090b] px-4 py-3 text-center text-xs font-medium uppercase tracking-[0.08em] text-white shadow-[0_14px_36px_rgba(0,0,0,0.32)] sm:px-5 sm:whitespace-nowrap">
          <Check className="h-4 w-4 shrink-0 text-zinc-300" />
          <span className="leading-snug">{message}</span>
        </div>
      )}
    </div>
  );
}
