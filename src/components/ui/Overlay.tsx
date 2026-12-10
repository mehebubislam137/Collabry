import React, { useEffect, useId, useRef } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { Button } from './Button';

function useDialogLifecycle(open: boolean, onClose: () => void) {
  const triggerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;
    triggerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
      triggerRef.current?.focus();
    };
  }, [open, onClose]);
}

export function Modal({
  open,
  onClose,
  title,
  description,
  maxWidth = 'max-w-lg',
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  maxWidth?: string;
  children: React.ReactNode;
}) {
  const titleId = useId();
  useDialogLifecycle(open, onClose);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={`animate-overlay-enter surface-overlay w-full ${maxWidth} max-h-[90vh] flex flex-col overflow-hidden`}
      >
        <div className="flex items-start justify-between gap-4 px-5 py-4 border-b border-[var(--border)]">
          <div className="min-w-0">
            <h2 id={titleId} className="text-[16px] font-semibold text-[var(--foreground)]">
              {title}
            </h2>
            {description && (
              <p className="text-[13px] text-[var(--muted-foreground)] mt-0.5 leading-snug">
                {description}
              </p>
            )}
          </div>
          <button
            type="button"
            aria-label="Close dialog"
            onClick={onClose}
            className="h-8 w-8 inline-flex items-center justify-center rounded-[var(--radius-control)] text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:bg-[var(--muted)] shrink-0"
          >
            <X className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </div>
        <div className="p-5 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  consequence,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  destructive = true,
  loading = false,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description: string;
  consequence?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  loading?: boolean;
}) {
  const titleId = useId();
  const cancelRef = useRef<HTMLButtonElement | null>(null);
  useDialogLifecycle(open, onClose);

  useEffect(() => {
    if (open) {
      cancelRef.current?.focus();
    }
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !loading) onClose();
      }}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="animate-overlay-enter surface-overlay w-full max-w-md p-5 space-y-4"
      >
        <div className="flex items-start gap-3">
          {destructive && (
            <span
              className="w-9 h-9 rounded-[var(--radius-control)] bg-[var(--destructive-subtle)] text-[var(--destructive-text)] flex items-center justify-center shrink-0"
              aria-hidden="true"
            >
              <AlertTriangle className="w-4 h-4" strokeWidth={1.75} />
            </span>
          )}
          <div className="min-w-0 space-y-1.5">
            <h2 id={titleId} className="text-[16px] font-semibold text-[var(--foreground)]">
              {title}
            </h2>
            <p className="text-[13px] text-[var(--muted-foreground)] leading-relaxed">
              {description}
            </p>
            {consequence && (
              <p className="text-[12px] text-[var(--foreground)] bg-[var(--card-subtle)] border border-[var(--border)] rounded-[var(--radius-control)] px-3 py-2 leading-relaxed">
                {consequence}
              </p>
            )}
          </div>
        </div>
        <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--border)]">
          <Button ref={cancelRef} variant="secondary" size="sm" onClick={onClose} disabled={loading}>
            {cancelLabel}
          </Button>
          <Button
            variant={destructive ? 'destructive' : 'primary'}
            size="sm"
            loading={loading}
            onClick={onConfirm}
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}

export function BottomSheet({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}) {
  const titleId = useId();
  useDialogLifecycle(open, onClose);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 flex items-end justify-center"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="animate-overlay-enter w-full max-w-lg bg-[var(--card)] border-t border-x border-[var(--border)] rounded-t-[var(--radius-container)] shadow-[var(--shadow-overlay)] max-h-[84vh] flex flex-col overflow-hidden"
      >
        <div className="flex items-center justify-between px-4 py-3.5 border-b border-[var(--border)]">
          <h2 id={titleId} className="text-[16px] font-semibold text-[var(--foreground)]">
            {title}
          </h2>
          <button
            type="button"
            aria-label="Close sheet"
            onClick={onClose}
            className="h-9 w-9 inline-flex items-center justify-center rounded-[var(--radius-control)] text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:bg-[var(--muted)]"
          >
            <X className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </div>
        <div className="p-4 pb-8 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

export function Drawer({
  open,
  onClose,
  title,
  description,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  const titleId = useId();
  useDialogLifecycle(open, onClose);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 flex justify-end"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="animate-overlay-enter w-full max-w-md h-full bg-[var(--card)] border-l border-[var(--border)] shadow-[var(--shadow-overlay)] flex flex-col overflow-hidden"
      >
        <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-[var(--border)]">
          <div className="min-w-0">
            <h2 id={titleId} className="text-[16px] font-semibold text-[var(--foreground)]">
              {title}
            </h2>
            {description && (
              <p className="text-[13px] text-[var(--muted-foreground)] mt-0.5">{description}</p>
            )}
          </div>
          <button
            type="button"
            aria-label="Close drawer"
            onClick={onClose}
            className="h-8 w-8 inline-flex items-center justify-center rounded-[var(--radius-control)] text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:bg-[var(--muted)]"
          >
            <X className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </div>
        <div className="p-5 overflow-y-auto flex-1">{children}</div>
      </div>
    </div>
  );
}
