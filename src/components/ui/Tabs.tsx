import React from 'react';

export interface TabItem<T extends string = string> {
  id: T;
  label: string;
  count?: number;
  icon?: React.ReactNode;
}

export function Tabs<T extends string>({
  items,
  value,
  onChange,
  variant = 'underline',
  className = '',
}: {
  items: TabItem<T>[];
  value: T;
  onChange: (id: T) => void;
  variant?: 'underline' | 'segmented';
  className?: string;
}) {
  if (variant === 'segmented') {
    return (
      <div
        role="tablist"
        className={`inline-flex items-center flex-wrap gap-1 p-1 rounded-[var(--radius-control)] bg-[var(--muted)] border border-[var(--border)] ${className}`}
      >
        {items.map((item) => {
          const active = item.id === value;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onChange(item.id)}
              className={`inline-flex items-center gap-1.5 min-h-[30px] px-3 rounded-[4px] text-[13px] font-medium transition-colors duration-[120ms] ${
                active
                  ? 'bg-[var(--card)] text-[var(--foreground)] border border-[var(--border)]'
                  : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)] border border-transparent'
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
              {typeof item.count === 'number' && (
                <span className="text-[12px] tabular-nums text-[var(--muted-foreground)]">
                  {item.count}
                </span>
              )}
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div
      role="tablist"
      className={`flex items-center gap-1 border-b border-[var(--border)] overflow-x-auto ${className}`}
    >
      {items.map((item) => {
        const active = item.id === value;
        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(item.id)}
            className={`relative inline-flex items-center gap-1.5 px-3 py-2.5 text-[13px] font-medium whitespace-nowrap transition-colors duration-[120ms] ${
              active
                ? 'text-[var(--foreground)]'
                : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
            }`}
          >
            {item.icon}
            <span>{item.label}</span>
            {typeof item.count === 'number' && (
              <span className="text-[12px] tabular-nums px-1.5 py-0.5 rounded-[4px] bg-[var(--muted)] text-[var(--muted-foreground)]">
                {item.count}
              </span>
            )}
            {active && (
              <span
                aria-hidden="true"
                className="absolute left-0 right-0 bottom-0 h-[2px] bg-[var(--primary)]"
              />
            )}
          </button>
        );
      })}
    </div>
  );
}
