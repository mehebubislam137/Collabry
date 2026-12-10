import React from 'react';
import { Loader2 } from 'lucide-react';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'destructive' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg' | 'icon';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  fullWidth?: boolean;
}

const VARIANT_STYLES: Record<ButtonVariant, string> = {
  primary:
    'bg-[var(--primary)] text-[var(--primary-foreground)] border border-transparent hover:bg-[var(--primary-hover)]',
  secondary:
    'bg-[var(--card)] text-[var(--foreground)] border border-[var(--border)] hover:bg-[var(--muted)] hover:border-[var(--border-strong)]',
  ghost:
    'bg-transparent text-[var(--muted-foreground)] border border-transparent hover:bg-[var(--muted)] hover:text-[var(--foreground)]',
  destructive:
    'bg-[var(--destructive)] text-[var(--destructive-foreground)] border border-transparent hover:bg-[var(--destructive-hover)]',
  danger:
    'bg-[var(--destructive)] text-[var(--destructive-foreground)] border border-transparent hover:bg-[var(--destructive-hover)]',
};

const SIZE_STYLES: Record<ButtonSize, string> = {
  sm: 'min-h-[32px] px-3 text-[13px] gap-1.5',
  md: 'min-h-[36px] px-3.5 text-[14px] gap-2',
  lg: 'min-h-[42px] px-4 text-[14px] gap-2',
  icon: 'h-9 w-9 p-0',
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    variant = 'primary',
    size = 'md',
    loading = false,
    fullWidth = false,
    className = '',
    type = 'button',
    disabled,
    children,
    ...rest
  },
  ref,
) {
  const isDisabled = disabled || loading;

  return (
    <button
      ref={ref}
      type={type}
      disabled={isDisabled}
      aria-busy={loading || undefined}
      className={`inline-flex items-center justify-center rounded-[var(--radius-control)] font-medium transition-colors duration-[120ms] disabled:opacity-50 select-none ${VARIANT_STYLES[variant]} ${SIZE_STYLES[size]} ${fullWidth ? 'w-full' : ''} ${className}`}
      {...rest}
    >
      {loading && <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />}
      {children}
    </button>
  );
});
