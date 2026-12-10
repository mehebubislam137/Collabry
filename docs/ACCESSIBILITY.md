# COLLABRY — Accessibility Standards

COLLABRY targets **WCAG 2.1 Level AA** compliance across both Light and Dark themes.

## 1. Color & Contrast

- All body text (`--foreground` on `--background`/`--card`) exceeds 15:1 contrast in both Light and Dark themes.
- Secondary metadata (`--muted-foreground`) maintains ≥6.5:1 in Light (`#52525B` on `#FFFFFF`) and ≥7.4:1 in Dark (`#A1A1AA` on `#09090B`).
- Primary buttons (`--primary` with `#FFFFFF`) exceed 4.5:1 in both Light and Dark themes; inline text links use recalculated `--primary-text` for high legibility on dark surfaces.
- Status is never communicated by color alone: `Badge`, `StatusDot`, `DueDate`, and `StateBanner` pair color with explicit text labels and semantic icons.

## 2. Keyboard Navigation & Focus Management

- Every interactive control uses semantic `<button>`, `<a>`, `<input>`, `<select>`, or `<textarea>` elements.
- Global `:focus-visible` renders a `2px solid var(--ring)` outline with `2px` offset; focus outlines are never suppressed.
- Global search opens with `⌘K` / `Ctrl+K` and closes cleanly with `Escape`.
- `Modal`, `ConfirmDialog`, `BottomSheet`, and `Drawer` lock background scrolling, support `Escape` dismissal, and restore focus to the previously focused trigger upon closing.
- `ConfirmDialog` sets initial focus to the safe `Cancel` action to prevent accidental destructive confirmation via Enter.

## 3. Forms, Landmarks & Screen Readers

- All user-facing forms use the `Field` component to pair visible `<label htmlFor>` elements with inputs, inline `role="alert"` validation errors, and `aria-invalid` attributes.
- Skill assessments use semantic `<fieldset>` and `<legend>` elements for radio question groups.
- Primary landmarks (`<aside aria-label="Primary navigation">`, `<header>`, `<main>`, `<nav aria-label="Breadcrumb">`, `<nav aria-label="Mobile navigation">`) structure every screen.
- Toast notifications use `aria-live="polite"` and error alerts use `role="alert"`.

## 4. Motion & Touch Accessibility

- `@media (prefers-reduced-motion: reduce)` disables all CSS transitions and animations globally.
- Mobile navigation targets maintain ≥44×44px interactive area (`min-h-[48px]` on bottom tabs, `min-h-[44px]` on bottom-sheet items).
