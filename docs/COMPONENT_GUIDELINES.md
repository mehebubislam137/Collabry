# COLLABRY — Shared Component Guidelines

All product views import reusable primitives from `src/components/ui`. Feature views must never invent one-off buttons, inputs, modals, or hardcoded color classes.

## 1. Action & Form Primitives

| Component | File | Usage & Rules |
|---|---|---|
| `Button` | `src/components/ui/Button.tsx` | Variants: `primary`, `secondary`, `ghost`, `destructive`. Sizes: `sm`, `md`, `lg`, `icon`. Supports `loading` (disables button and shows spinner) and `fullWidth`. Use one primary action per section. |
| `Field` | `src/components/ui/FormControls.tsx` | Wraps every form input with a **visible `<label>`**, optional required indicator, helper hint, and `role="alert"` inline error message. Placeholder-only forms are forbidden. |
| `Input`, `PasswordInput`, `SearchInput`, `Textarea`, `Select` | `src/components/ui/FormControls.tsx` | Shared `6px` radius, `border-[var(--input)]`, focus ring, and `hasError` (`aria-invalid`) state. |
| `Checkbox`, `Switch` | `src/components/ui/FormControls.tsx` | Accessible native checkbox and `role="switch"` toggle with visible labels and optional descriptions. |

## 2. Layout, Data & Navigation Primitives

| Component | File | Usage & Rules |
|---|---|---|
| `Card`, `CardHeader` | `src/components/ui/Card.tsx` | `10px` container radius, `1px solid var(--border)`, `bg-[var(--card)]` or `subtle`. Avoid nesting cards inside cards. |
| `Badge`, `Chip` | `Card.tsx`, `Chip.tsx` | Compact `6px` radius tags for functional status (`neutral`, `primary`, `success`, `warning`, `destructive`, `info`) and interactive filter chips. |
| `DataTable` | `src/components/ui/Card.tsx` | Structured tabular display with horizontal scroll wrapper, semantic `<thead>`/`<th scope="col">`, and empty-state slot. |
| `Tabs` | `src/components/ui/Tabs.tsx` | `underline` (section switcher) and `segmented` (compact toggle) variants with `role="tablist"` and `aria-selected`. |
| `Breadcrumb`, `Pagination` | `src/components/ui/Card.tsx` | Landmark `<nav aria-label="Breadcrumb">` and accessible page controls. |
| `Avatar`, `AvatarStack`, `ProgressBar`, `ProgressRing`, `StatusDot` | `Avatar.tsx`, `Progress.tsx`, `StatusDot.tsx` | Consistent user representation and neutral progress/status indicators. |

## 3. Overlays & Application States

| Component | File | Usage & Rules |
|---|---|---|
| `Modal`, `BottomSheet`, `Drawer` | `src/components/ui/Overlay.tsx` | Escape-key dismissal, backdrop click close, body scroll lock, and automatic focus restoration to the triggering element. |
| `ConfirmDialog` | `src/components/ui/Overlay.tsx` | Mandatory `role="alertdialog"` for destructive actions (e.g., blocking a user, rejecting an application, signing out). Must name the affected item and state consequences explicitly. Focus defaults to Cancel. |
| `EmptyState` | `src/components/ui/Feedback.tsx` | Explains what is missing, why, and provides one clear next action. |
| `StateBanner` | `src/components/ui/Feedback.tsx` | Handles `offline`, `error`, `warning`, `restricted` (guest / permission boundary), and `info` (including honest sample-data and unconfigured-integration notices). |
| `Skeleton`, `Tooltip`, `Dropdown`, `DueDate`, `ToastStack` | `Feedback.tsx`, `Toast.tsx` | Loading placeholders, contextual menus, overdue-aware monospace dates, and `aria-live="polite"` notifications. |
