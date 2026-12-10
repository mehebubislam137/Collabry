/**
 * Lightweight class name composer for foundational UI components.
 */
export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter((value): value is string => typeof value === 'string' && value.trim().length > 0).join(' ');
}
