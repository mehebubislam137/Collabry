import React from 'react';

export type ChipTone =
  | 'neutral'
  | 'primary'
  | 'success'
  | 'warning'
  | 'destructive'
  | 'info'
  // Legacy tone aliases kept for backwards compatibility
  | 'cobalt'
  | 'lavender'
  | 'coral'
  | 'chartreuse';

export interface ChipProps {
  tone?: ChipTone;
  active?: boolean;
  onClick?: () => void;
  className?: string;
  children: React.ReactNode;
}

const TONE_MAP: Record<ChipTone, string> = {
  neutral: 'bg-[var(--muted)] text-[var(--foreground)] border-[var(--border)]',
  primary: 'bg-[var(--accent)] text-[var(--accent-foreground)] border-transparent',
  cobalt: 'bg-[var(--accent)] text-[var(--accent-foreground)] border-transparent',
  lavender: 'bg-[var(--accent)] text-[var(--accent-foreground)] border-transparent',
  success: 'bg-[var(--success-subtle)] text-[var(--success-text)] border-transparent',
  chartreuse: 'bg-[var(--success-subtle)] text-[var(--success-text)] border-transparent',
  warning: 'bg-[var(--warning-subtle)] text-[var(--warning-text)] border-transparent',
  destructive: 'bg-[var(--destructive-subtle)] text-[var(--destructive-text)] border-transparent',
  coral: 'bg-[var(--destructive-subtle)] text-[var(--destructive-text)] border-transparent',
  info: 'bg-[var(--info-subtle)] text-[var(--info-text)] border-transparent',
};

export function Chip({
  tone = 'neutral',
  active = false,
  onClick,
  className = '',
  children,
}: ChipProps) {
  const toneClass = active
    ? 'bg-[var(--primary)] text-[var(--primary-foreground)] border-transparent'
    : TONE_MAP[tone];

  const baseClass = `inline-flex items-center gap-1.5 rounded-[var(--radius-control)] border px-2.5 py-1 text-[12px] font-medium leading-tight whitespace-nowrap transition-colors duration-[120ms] ${toneClass} ${className}`;

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-pressed={active}
        className={`${baseClass} hover:border-[var(--border-strong)]`}
      >
        {children}
      </button>
    );
  }

  return <span className={baseClass}>{children}</span>;
}
