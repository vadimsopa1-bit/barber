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
      className={`pointer-events-none fixed top-24 left-1/2 z-[70] -translate-x-1/2 transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
        message
          ? 'translate-y-0 opacity-100'
          : '-translate-y-3 opacity-0'
      }`}
    >
      {message && (
        <div className="inline-flex items-center gap-2.5 rounded-sm border border-white/15 bg-[#09090b] px-5 py-3 text-xs font-medium uppercase tracking-[0.08em] text-white shadow-[0_14px_36px_rgba(0,0,0,0.32)] whitespace-nowrap">
          <Check className="h-4 w-4 text-zinc-300" />
          <span>{message}</span>
        </div>
      )}
    </div>
  );
}
