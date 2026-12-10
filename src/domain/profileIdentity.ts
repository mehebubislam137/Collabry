/**
 * Pure identity handle & portfolio slug derivation utilities.
 * Ensures every newly signed-in or registered user receives a handle and
 * portfolio URL derived from their own name or identifier — never a hardcoded seed handle.
 */

function sanitizeBase(raw: string, separator: '_' | '-'): string {
  const sepEscaped = separator === '-' ? '\\-' : '_';
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, separator)
    .replace(new RegExp(`${sepEscaped}{2,}`, 'g'), separator)
    .replace(new RegExp(`^${sepEscaped}+|${sepEscaped}+$`, 'g'), '');
  return cleaned.slice(0, 32);
}

function fallbackFromIdentifier(identifier: string | undefined, separator: '_' | '-'): string {
  if (!identifier) return 'member';
  const trimmed = identifier.trim();
  if (!trimmed) return 'member';

  if (trimmed.includes('@')) {
    const local = trimmed.split('@')[0] || '';
    const base = sanitizeBase(local, separator);
    return base || 'member';
  }

  const digits = trimmed.replace(/[^0-9]/g, '');
  if (digits.length >= 4) {
    return `member${separator}${digits.slice(-4)}`;
  }

  return sanitizeBase(trimmed, separator) || 'member';
}

export function deriveUsernameHandle(fullName?: string, identifier?: string): string {
  if (fullName) {
    const fromName = sanitizeBase(fullName, '_');
    if (fromName) return fromName;
  }
  return fallbackFromIdentifier(identifier, '_');
}

export function derivePortfolioSlug(fullName?: string, identifier?: string): string {
  if (fullName) {
    const fromName = sanitizeBase(fullName, '-');
    if (fromName) return fromName;
  }
  return fallbackFromIdentifier(identifier, '-');
}
