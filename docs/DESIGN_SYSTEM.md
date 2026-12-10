# COLLABRY — Design System Specification

This document defines the canonical visual architecture, tokens, typography, spacing, and theming rules enforced across the COLLABRY web application.

## 1. Philosophy & Color Distribution

- **Purple Accent brand identity**: Clean light (`#F8F7FC` canvas, `#F1EFF8` sidebar, `#FFFFFF` cards) and dark (`#0F0F14` canvas, `#171522` sidebar, `#1E1B2E` cards, `#272238` elevated) surfaces paired with a cohesive purple accent system (`#7C3AED` / `#8B5CF6` / `#6D28D9` / `#C4B5FD` / `#E9D5FF` / `#F5F3FF`).
- **Color distribution**: ~65% neutral backgrounds, ~20% cards and secondary surfaces, ~10% purple branding and interactive controls, ~5% highlights and status cues.
- **Hierarchy & Elevation**: Resting surfaces rely on crisp `1px` borders (`#E7E3EF` light / `#343044` dark) and tonal separation (`sidebar` vs `background` vs `card`); shadows apply primarily to floating overlays and popovers.

## 2. Semantic Color Tokens (`src/styles/tokens.css`)

| Token | Light Theme | Dark Theme | Purpose |
|---|---|---|---|
| `--background` | `#F8F7FC` | `#0F0F14` | Main application canvas |
| `--sidebar` | `#F1EFF8` | `#171522` | Persistent left navigation rail |
| `--card` | `#FFFFFF` | `#1E1B2E` | Cards and primary panels |
| `--card-subtle` | `#F5F3FF` | `#272238` | Elevated / highlighted sections |
| `--foreground` | `#191526` | `#F8FAFC` | Primary text |
| `--muted-foreground` | `#6B667A` | `#A1A1AA` | Secondary / muted text |
| `--border` | `#E7E3EF` | `#343044` | Borders and dividers |
| `--primary` | `#7C3AED` (`#6D28D9` hover) | `#8B5CF6` (`#A78BFA` hover) | Primary buttons & branding |
| `--accent` | `#EDE5FF` (`#6D28D9` text) | `#30234F` (`#E9D5FF` text) | Selected navigation state |
| `--brand-soft` | `#C4B5FD` | `#C4B5FD` | Highlights and badges |
| `--brand-light` | `#E9D5FF` | `#E9D5FF` | Background accents |

Hard-coded hex values are prohibited inside feature views and shared UI primitives.

## 3. Typography

- **Primary typeface**: `Inter` (`400`, `500`, `600`) for all UI, headings, navigation, and prose.
- **Monospace typeface**: `JetBrains Mono` (`400`, `500`) strictly for code, version numbers, dates, timestamps, keyboard shortcuts, and URL slugs.
- **6-step size scale**: `12px` (`--text-xs`), `13px` (`--text-sm`), `14px` (`--text-base`), `16px` (`--text-lg`), `20px` (`--text-xl`), `24px` (`--text-2xl`).
- **Numeric alignment**: All counts, dates, and table figures apply `.tabular-nums`.
- **Reading measure**: Long-form descriptions and portfolio prose apply `.prose-measure` (`max-width: 70ch`).

## 4. Spacing, Shape & Motion

- **Spacing grid**: 4px base unit (`4, 8, 12, 16, 24, 32, 48, 64px`).
- **Two primary radius categories**:
  - Controls (buttons, inputs, selects, badges, chips, tabs): `--radius-control: 6px`
  - Containers (cards, modals, drawers, tables, banners): `--radius-container: 10px`
  - Circular (`9999px`) reserved exclusively for avatars and status dots.
- **Motion**: Subtle transitions (`120ms–160ms`, `cubic-bezier(0.2, 0, 0, 1)`), with all motion disabled under `@media (prefers-reduced-motion: reduce)`.

## 5. Theme Management & Zero-Flash Boot

- Supports `Light`, `Dark`, and `System` (OS default), persisted under `localStorage` key `collabry_theme`.
- A synchronous pre-paint inline `<script>` in `/index.html` applies or removes `.dark` on `<html>` before first paint so reloading in dark or light mode never flashes.
