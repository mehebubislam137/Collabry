export type StatusDotTone = 'active' | 'success' | 'warning' | 'urgent' | 'destructive' | 'primary' | 'cobalt' | 'neutral';

const DOT_CLASS: Record<StatusDotTone, string> = {
  active: 'bg-[var(--success)]',
  success: 'bg-[var(--success)]',
  warning: 'bg-[var(--warning)]',
  urgent: 'bg-[var(--destructive)]',
  destructive: 'bg-[var(--destructive)]',
  primary: 'bg-[var(--primary)]',
  cobalt: 'bg-[var(--primary)]',
  neutral: 'bg-[var(--muted-foreground)]',
};

export function StatusDot({
  tone = 'active',
  label,
  className = '',
}: {
  tone?: StatusDotTone;
  label?: string;
  className?: string;
}) {
  return (
    <span className={`inline-flex items-center gap-1.5 ${className}`}>
      <span
        aria-hidden={Boolean(label)}
        aria-label={label}
        className={`inline-block w-2 h-2 rounded-full shrink-0 ${DOT_CLASS[tone]}`}
      />
      {label && <span className="text-[12px] text-[var(--muted-foreground)]">{label}</span>}
    </span>
  );
}
