import { AlertCircle, Check, Info, X } from 'lucide-react';
import type { ToastNotice } from '../../context/CollabryContext';

export function ToastStack({
  toasts,
  onDismiss,
}: {
  toasts: ToastNotice[];
  onDismiss: (id: string) => void;
}) {
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed bottom-20 sm:bottom-5 right-4 sm:right-5 z-[60] flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)] no-print"
    >
      {toasts.map((toast) => {
        const isError = toast.tone === 'error';
        const isSuccess = toast.tone === 'success';
        return (
          <div
            key={toast.id}
            role={isError ? 'alert' : 'status'}
            className="animate-overlay-enter surface-overlay px-3.5 py-3 text-[13px] text-[var(--foreground)] flex items-start gap-2.5"
          >
            <span
              className={`w-5 h-5 rounded-[var(--radius-control)] flex items-center justify-center shrink-0 mt-0.5 ${
                isError
                  ? 'bg-[var(--destructive-subtle)] text-[var(--destructive-text)]'
                  : isSuccess
                    ? 'bg-[var(--success-subtle)] text-[var(--success-text)]'
                    : 'bg-[var(--info-subtle)] text-[var(--info-text)]'
              }`}
              aria-hidden="true"
            >
              {isError ? (
                <AlertCircle className="w-3.5 h-3.5" strokeWidth={1.75} />
              ) : isSuccess ? (
                <Check className="w-3.5 h-3.5" strokeWidth={2} />
              ) : (
                <Info className="w-3.5 h-3.5" strokeWidth={1.75} />
              )}
            </span>
            <span className="flex-1 leading-snug">{toast.message}</span>
            <button
              type="button"
              aria-label="Dismiss notification"
              onClick={() => onDismiss(toast.id)}
              className="h-6 w-6 -mr-1 inline-flex items-center justify-center text-[var(--muted-foreground)] hover:text-[var(--foreground)] rounded-[var(--radius-control)] shrink-0"
            >
              <X className="w-3.5 h-3.5" strokeWidth={1.75} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
