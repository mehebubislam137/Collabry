export interface AvatarProps {
  name: string;
  src?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  ring?: boolean;
  className?: string;
}

const SIZE_MAP = {
  xs: 'w-6 h-6 text-[12px]',
  sm: 'w-8 h-8 text-[12px]',
  md: 'w-9 h-9 text-[13px]',
  lg: 'w-12 h-12 text-[14px]',
  xl: 'w-16 h-16 text-[16px]',
};

function getInitials(name: string): string {
  return (
    name
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() || '')
      .join('') || 'C'
  );
}

export function Avatar({ name, src, size = 'md', ring = false, className = '' }: AvatarProps) {
  const ringClass = ring ? 'ring-2 ring-[var(--card)]' : '';

  if (src) {
    return (
      <img
        src={src}
        alt={name}
        referrerPolicy="no-referrer"
        className={`${SIZE_MAP[size]} rounded-full object-cover shrink-0 bg-[var(--muted)] border border-[var(--border)] ${ringClass} ${className}`}
      />
    );
  }

  return (
    <div
      aria-label={name}
      className={`${SIZE_MAP[size]} rounded-full bg-[var(--muted)] text-[var(--foreground)] border border-[var(--border)] font-medium flex items-center justify-center shrink-0 select-none ${ringClass} ${className}`}
    >
      {getInitials(name)}
    </div>
  );
}

export interface AvatarStackItem {
  id: string;
  name: string;
  src?: string;
}

export function AvatarStack({
  people,
  max = 3,
  size = 'xs',
}: {
  people: AvatarStackItem[];
  max?: number;
  size?: 'xs' | 'sm';
}) {
  const visible = people.slice(0, max);
  const overflow = Math.max(0, people.length - max);

  return (
    <div className="inline-flex items-center -space-x-2" aria-label={`${people.length} members`}>
      {visible.map((person) => (
        <Avatar key={person.id} name={person.name} src={person.src} size={size} ring />
      ))}
      {overflow > 0 && (
        <span
          className={`${SIZE_MAP[size]} rounded-full bg-[var(--muted)] text-[var(--muted-foreground)] border border-[var(--border)] font-medium inline-flex items-center justify-center ring-2 ring-[var(--card)] shrink-0 tabular-nums`}
        >
          +{overflow}
        </span>
      )}
    </div>
  );
}
