import React from 'react';
import { cn } from '@lib/cn';

export function PageContainer({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('w-full max-w-[1280px] mx-auto space-y-6 min-w-0', className)}>
      {children}
    </div>
  );
}

export function PageHeader({
  title,
  description,
  badges,
  actions,
  className,
}: {
  title: string;
  description?: string;
  badges?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}) {
  return (
    <header
      className={cn(
        'flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[var(--border)]',
        className,
      )}
    >
      <div className="space-y-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <h1 className="text-[22px] sm:text-[24px] font-semibold tracking-tight text-[var(--foreground)]">
            {title}
          </h1>
          {badges}
        </div>
        {description && (
          <p className="text-[13px] text-[var(--muted-foreground)] leading-relaxed">{description}</p>
        )}
      </div>
      {actions && <div className="flex items-center gap-2 flex-wrap shrink-0">{actions}</div>}
    </header>
  );
}

export function Section({
  title,
  description,
  action,
  children,
  className,
}: {
  title?: string;
  description?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={cn('space-y-3 min-w-0', className)}>
      {(title || description || action) && (
        <div className="flex items-end justify-between gap-3 flex-wrap">
          <div className="min-w-0">
            {title && (
              <h2 className="text-[16px] font-semibold text-[var(--foreground)] tracking-tight">
                {title}
              </h2>
            )}
            {description && (
              <p className="text-[13px] text-[var(--muted-foreground)] mt-0.5">{description}</p>
            )}
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </div>
      )}
      {children}
    </section>
  );
}

export function Divider({ className }: { className?: string }) {
  return <hr className={cn('border-0 border-t border-[var(--border)]', className)} />;
}

export function SurfaceGrid({
  columns = 3,
  children,
  className,
}: {
  columns?: 2 | 3 | 4;
  children: React.ReactNode;
  className?: string;
}) {
  const colClass =
    columns === 2
      ? 'grid-cols-1 md:grid-cols-2'
      : columns === 4
        ? 'grid-cols-1 sm:grid-cols-2 xl:grid-cols-4'
        : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3';
  return <div className={cn('grid gap-4 items-start', colClass, className)}>{children}</div>;
}

