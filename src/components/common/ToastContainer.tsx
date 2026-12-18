import { Sparkles, X } from 'lucide-react';
import type { ToastMessage, ToastTone } from '@/hooks/useToasts';

const TONE_CLASSES: Record<ToastTone, string> = {
  emerald: 'border-emerald-500/50 text-emerald-200',
  rose: 'border-rose-500/50 text-rose-200',
  amber: 'border-amber-500/50 text-amber-200',
  indigo: 'border-indigo-500/50 text-indigo-200',
};

export function ToastContainer({
  toasts,
  onDismiss,
}: {
  toasts: ToastMessage[];
  onDismiss: (id: number) => void;
}) {
  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-20 lg:bottom-6 right-4 z-50 flex flex-col gap-2 pointer-events-none">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={`glass-modal px-4 py-3 rounded-2xl border shadow-glass text-xs sm:text-sm font-semibold flex items-center gap-2.5 pointer-events-auto ${TONE_CLASSES[toast.tone]}`}
        >
          <Sparkles className="w-4 h-4 shrink-0" />
          <span>{toast.message}</span>
          <button
            type="button"
            onClick={() => onDismiss(toast.id)}
            className="ml-1 text-slate-400 hover:text-white transition-colors"
            aria-label="Close"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}
