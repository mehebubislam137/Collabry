/**
 * Centralized COLLABRY application metadata and typed design token references.
 * Mirrors metadata.json and src/styles/tokens.css so TypeScript modules never duplicate constants.
 */
export const APP_METADATA = {
  name: 'COLLABRY',
  tagline: 'Connect. Collaborate. Grow.',
  description:
    'Global professional networking, career development, and project collaboration ecosystem connecting discovery, teams, workspaces, verified contributions, and portfolios.',
} as const;

export const DESIGN_TOKENS = {
  brand: {
    primaryPurple: '#8B5CF6',
    deepPurple: '#6D28D9',
    softPurple: '#C4B5FD',
    lightPurple: '#E9D5FF',
    violetTint: '#F5F3FF',
  },
  light: {
    background: '#F8F7FC',
    card: '#FFFFFF',
    sidebar: '#F1EFF8',
    foreground: '#191526',
    mutedForeground: '#6B667A',
    border: '#E7E3EF',
    primary: '#7C3AED',
    selectedNav: '#EDE5FF',
  },
  dark: {
    background: '#0F0F14',
    card: '#1E1B2E',
    sidebar: '#171522',
    elevated: '#272238',
    foreground: '#F8FAFC',
    mutedForeground: '#A1A1AA',
    border: '#343044',
    primary: '#8B5CF6',
    primaryHover: '#A78BFA',
    selectedNav: '#30234F',
  },
  radius: {
    control: '8px',
    container: '14px',
    full: '9999px',
  },
  typography: {
    sans: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
    mono: "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
  },
} as const;
