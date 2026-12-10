import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from './Button';

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  subtle?: boolean;
  padding?: 'none' | 'sm' | 'md' | 'lg';
}

const PAD_CLASS = {
  none: '',
  sm: 'p-3',
  md: 'p-4',
  lg: 'p-6',
};

export function Card({
  subtle = false,
  padding = 'md',
  className = '',
  children,
  ...rest
}: CardProps) {
  return (
    <div
      className={`min-w-0 rounded-[var(--radius-container)] border border-[var(--border)] ${
        subtle ? 'bg-[var(--card-subtle)]' : 'bg-[var(--card)]'
      } ${PAD_CLASS[padding]} ${className}`}
      {...rest}
    >
      {children}
    </div>
  );
}

export function CardHeader({
  title,
  description,
  action,
  className = '',
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`flex items-start justify-between gap-3 ${className}`}>
      <div className="min-w-0">
        <h2 className="text-[16px] font-semibold text-[var(--foreground)] leading-snug">{title}</h2>
        {description && (
          <p className="text-[13px] text-[var(--muted-foreground)] mt-0.5 leading-snug">
            {description}
          </p>
        )}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export type BadgeTone = 'neutral' | 'primary' | 'success' | 'warning' | 'destructive' | 'info';

const BADGE_TONES: Record<BadgeTone, string> = {
  neutral: 'bg-[var(--muted)] text-[var(--muted-foreground)] border-[var(--border)]',
  primary: 'bg-[var(--accent)] text-[var(--accent-foreground)] border-transparent',
  success: 'bg-[var(--success-subtle)] text-[var(--success-text)] border-transparent',
  warning: 'bg-[var(--warning-subtle)] text-[var(--warning-text)] border-transparent',
  destructive: 'bg-[var(--destructive-subtle)] text-[var(--destructive-text)] border-transparent',
  info: 'bg-[var(--info-subtle)] text-[var(--info-text)] border-transparent',
};

export function Badge({
  tone = 'neutral',
  className = '',
  children,
}: {
  tone?: BadgeTone;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-[var(--radius-control)] border px-2 py-0.5 text-[12px] font-medium leading-tight whitespace-nowrap ${BADGE_TONES[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

export interface BreadcrumbItem {
  label: string;
  onClick?: () => void;
}

export function Breadcrumb({
  items,
  className = '',
}: {
  items: BreadcrumbItem[];
  className?: string;
}) {
  return (
    <nav aria-label="Breadcrumb" className={`flex items-center gap-1.5 text-[13px] ${className}`}>
      <ol className="flex items-center gap-1.5 flex-wrap">
        {items.map((item, index) => {
          const isLast = index === items.length - 1;
          return (
            <li key={`${item.label}-${index}`} className="inline-flex items-center gap-1.5">
              {index > 0 && (
                <ChevronRight
                  className="w-3.5 h-3.5 text-[var(--muted-foreground)]"
                  aria-hidden="true"
                />
              )}
              {isLast || !item.onClick ? (
                <span
                  aria-current={isLast ? 'page' : undefined}
                  className={
                    isLast
                      ? 'font-medium text-[var(--foreground)]'
                      : 'text-[var(--muted-foreground)]'
                  }
                >
                  {item.label}
                </span>
              ) : (
                <button
                  type="button"
                  onClick={item.onClick}
                  className="text-[var(--muted-foreground)] hover:text-[var(--foreground)] transition-colors"
                >
                  {item.label}
                </button>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

export function Pagination({
  page,
  totalPages,
  onPageChange,
  totalItems,
  className = '',
}: {
  page: number;
  totalPages: number;
  onPageChange: (nextPage: number) => void;
  totalItems?: number;
  className?: string;
}) {
  if (totalPages <= 1) return null;

  return (
    <div
      className={`flex items-center justify-between gap-3 pt-3 border-t border-[var(--border)] text-[13px] text-[var(--muted-foreground)] ${className}`}
    >
      <span className="tabular-nums">
        Page {page} of {totalPages}
        {typeof totalItems === 'number' ? ` (${totalItems} total)` : ''}
      </span>
      <div className="flex items-center gap-1.5">
        <Button
          size="sm"
          variant="secondary"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
          Previous
        </Button>
        <Button
          size="sm"
          variant="secondary"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
        >
          Next
          <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
}

export interface DataTableColumn<T> {
  key: string;
  header: string;
  align?: 'left' | 'right';
  className?: string;
  render: (row: T) => React.ReactNode;
}

export function DataTable<T>({
  columns,
  rows,
  rowKey,
  onRowClick,
  empty,
  className = '',
}: {
  columns: DataTableColumn<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  onRowClick?: (row: T) => void;
  empty?: React.ReactNode;
  className?: string;
}) {
  if (rows.length === 0 && empty) {
    return <>{empty}</>;
  }

  return (
    <div
      className={`overflow-x-auto rounded-[var(--radius-container)] border border-[var(--border)] bg-[var(--card)] ${className}`}
    >
      <table className="w-full text-left border-collapse text-[13px]">
        <thead>
          <tr className="border-b border-[var(--border)] bg-[var(--card-subtle)] text-[12px] font-medium text-[var(--muted-foreground)]">
            {columns.map((col) => (
              <th
                key={col.key}
                scope="col"
                className={`px-3.5 py-2.5 font-medium whitespace-nowrap ${
                  col.align === 'right' ? 'text-right' : 'text-left'
                } ${col.className || ''}`}
              >
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--border)]">
          {rows.map((row) => (
            <tr
              key={rowKey(row)}
              onClick={onRowClick ? () => onRowClick(row) : undefined}
              className={
                onRowClick
                  ? 'hover:bg-[var(--card-subtle)] transition-colors cursor-pointer'
                  : 'hover:bg-[var(--card-subtle)]/60 transition-colors'
              }
            >
              {columns.map((col) => (
                <td
                  key={col.key}
                  className={`px-3.5 py-2.5 align-middle ${
                    col.align === 'right' ? 'text-right' : 'text-left'
                  } ${col.className || ''}`}
                >
                  {col.render(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
