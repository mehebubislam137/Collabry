import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, AlertTriangle, Info, Lock, WifiOff, X } from 'lucide-react';
import { Button } from './Button';

export function Skeleton({ className = 'h-4 w-full' }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`rounded-[var(--radius-control)] bg-[var(--muted)] ${className}`}
    />
  );
}

export function EmptyState({
  icon,
  title,
  description,
  actionLabel,
  onAction,
  className = '',
}: {
  icon?: React.ReactNode;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  className?: string;
}) {
  return (
    <div
      className={`rounded-[var(--radius-container)] border border-[var(--border)] bg-[var(--card)] px-6 py-10 text-center flex flex-col items-center justify-center ${className}`}
    >
      {icon && (
        <div
          className="w-10 h-10 rounded-[var(--radius-control)] bg-[var(--muted)] text-[var(--muted-foreground)] flex items-center justify-center mb-3"
          aria-hidden="true"
        >
          {icon}
        </div>
      )}
      <h3 className="text-[16px] font-semibold text-[var(--foreground)]">{title}</h3>
      <p className="text-[13px] text-[var(--muted-foreground)] max-w-md mt-1 leading-relaxed">
        {description}
      </p>
      {actionLabel && onAction && (
        <div className="mt-4">
          <Button variant="primary" size="sm" onClick={onAction}>
            {actionLabel}
          </Button>
        </div>
      )}
    </div>
  );
}

export type StateBannerTone = 'info' | 'warning' | 'error' | 'offline' | 'restricted';

export function StateBanner({
  tone = 'info',
  title,
  description,
  action,
  onDismiss,
  className = '',
}: {
  tone?: StateBannerTone;
  title: string;
  description?: string;
  action?: React.ReactNode;
  onDismiss?: () => void;
  className?: string;
}) {
  const toneClasses: Record<StateBannerTone, string> = {
    info: 'bg-[var(--card-subtle)] border-[var(--border)] text-[var(--foreground)]',
    warning: 'bg-[var(--warning-subtle)] border-[var(--border)] text-[var(--warning-text)]',
    error: 'bg-[var(--destructive-subtle)] border-[var(--border)] text-[var(--destructive-text)]',
    offline: 'bg-[var(--warning-subtle)] border-[var(--border)] text-[var(--warning-text)]',
    restricted: 'bg-[var(--card-subtle)] border-[var(--border)] text-[var(--foreground)]',
  };

  const Icon =
    tone === 'offline'
      ? WifiOff
      : tone === 'error'
        ? AlertCircle
        : tone === 'warning'
          ? AlertTriangle
          : tone === 'restricted'
            ? Lock
            : Info;

  return (
    <div
      role={tone === 'error' || tone === 'offline' ? 'alert' : 'status'}
      className={`rounded-[var(--radius-container)] border px-4 py-3 flex items-start justify-between gap-3 text-[13px] ${toneClasses[tone]} ${className}`}
    >
      <div className="flex items-start gap-2.5 min-w-0">
        <Icon className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.75} aria-hidden="true" />
        <div className="min-w-0">
          <p className="font-medium leading-snug">{title}</p>
          {description && (
            <p className="text-[12px] opacity-90 mt-0.5 leading-relaxed">{description}</p>
          )}
        </div>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        {action}
        {onDismiss && (
          <button
            type="button"
            aria-label="Dismiss notice"
            onClick={onDismiss}
            className="h-7 w-7 inline-flex items-center justify-center rounded-[var(--radius-control)] hover:bg-black/5 dark:hover:bg-white/10"
          >
            <X className="w-3.5 h-3.5" strokeWidth={1.75} />
          </button>
        )}
      </div>
    </div>
  );
}

export function Tooltip({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <span className="relative group inline-flex">
      {children}
      <span
        role="tooltip"
        className="pointer-events-none opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity duration-[120ms] absolute left-1/2 -translate-x-1/2 bottom-full mb-1.5 px-2 py-1 rounded-[var(--radius-control)] bg-[var(--foreground)] text-[var(--background)] text-[12px] font-medium whitespace-nowrap z-40 shadow-[var(--shadow-popover)]"
      >
        {label}
      </span>
    </span>
  );
}

export interface DropdownEntry {
  id: string;
  label: string;
  icon?: React.ReactNode;
  danger?: boolean;
  active?: boolean;
  onSelect: () => void;
  dividerBefore?: boolean;
}

export function Dropdown({
  trigger,
  entries,
  align = 'right',
}: {
  trigger: (open: boolean) => React.ReactNode;
  entries: DropdownEntry[];
  align?: 'left' | 'right';
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative inline-flex">
      <div onClick={() => setOpen((o) => !o)}>{trigger(open)}</div>
      {open && (
        <div
          role="menu"
          className={`animate-overlay-enter surface-popover absolute top-full mt-1.5 min-w-[216px] p-1 z-40 ${
            align === 'right' ? 'right-0' : 'left-0'
          }`}
        >
          {entries.map((entry) => (
            <React.Fragment key={entry.id}>
              {entry.dividerBefore && <div className="my-1 border-t border-[var(--border)]" />}
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  entry.onSelect();
                }}
                className={`w-full flex items-center gap-2 px-2.5 py-2 rounded-[var(--radius-control)] text-[13px] text-left transition-colors duration-[120ms] ${
                  entry.danger
                    ? 'text-[var(--destructive-text)] hover:bg-[var(--destructive-subtle)]'
                    : entry.active
                      ? 'bg-[var(--accent)] text-[var(--accent-foreground)] font-medium'
                      : 'text-[var(--foreground)] hover:bg-[var(--muted)]'
                }`}
              >
                {entry.icon && <span className="shrink-0">{entry.icon}</span>}
                <span className="truncate">{entry.label}</span>
              </button>
            </React.Fragment>
          ))}
        </div>
      )}
    </div>
  );
}

export function DueDate({
  isoDate,
  completed = false,
}: {
  isoDate?: string;
  completed?: boolean;
}) {
  if (!isoDate) return null;
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) {
    return (
      <span className="font-mono text-[12px] tabular-nums text-[var(--muted-foreground)]">
        {isoDate}
      </span>
    );
  }
  const now = new Date();
  const diffDays = Math.ceil((parsed.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
  const isOverdue = !completed && diffDays < 0;
  const isSoon = !completed && diffDays >= 0 && diffDays <= 3;

  const formatted = parsed.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  const label = isOverdue ? `Overdue · ${formatted}` : formatted;

  return (
    <span
      className={`font-mono text-[12px] tabular-nums whitespace-nowrap ${
        isOverdue
          ? 'text-[var(--destructive-text)] font-medium'
          : isSoon
            ? 'text-[var(--warning-text)] font-medium'
            : 'text-[var(--muted-foreground)]'
      }`}
    >
      {label}
    </span>
  );
}
