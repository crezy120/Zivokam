import React from 'react';
import { Bell, CheckCircle2, Info, X } from 'lucide-react';
import { useZhingat } from '../lib/store';

export function ToastShelf() {
  const { toasts, dismissToast } = useZhingat();
  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-5 right-5 z-50 flex w-[calc(100%-2.5rem)] max-w-sm flex-col gap-2.5"
      aria-live="polite"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={`flex items-start gap-3 rounded-xl border bg-white p-3.5 shadow-lg transition-all ${
            toast.tone === 'alert'
              ? 'border-[#D92B3A]/40'
              : toast.tone === 'success'
              ? 'border-[#15803D]/30'
              : 'border-[#E6E2DC]'
          }`}
        >
          <div className="mt-0.5 shrink-0">
            {toast.tone === 'alert' ? (
              <Bell className="h-4 w-4 text-[#D92B3A]" />
            ) : toast.tone === 'success' ? (
              <CheckCircle2 className="h-4 w-4 text-[#15803D]" />
            ) : (
              <Info className="h-4 w-4 text-[#6B655E]" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-[#141210]">{toast.title}</p>
            <p className="mt-0.5 text-xs text-[#6B655E]">{toast.message}</p>
          </div>
          <button
            onClick={() => dismissToast(toast.id)}
            aria-label="Dismiss notification"
            className="rounded p-1 text-[#847D73] hover:bg-[#F4F1EC] hover:text-[#141210] cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}
