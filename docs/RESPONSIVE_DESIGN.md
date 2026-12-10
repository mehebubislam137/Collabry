# COLLABRY — Responsive Design Architecture

COLLABRY adapts its navigation, grid structure, and interaction patterns across mobile, tablet, and desktop viewports without horizontal page overflow.

## 1. Breakpoints & Shell Adaptation

| Viewport | Width | Navigation Chrome | Content Layout |
|---|---|---|---|
| **Mobile** | `< 640px` (`default`) | Compact sticky header + fixed 5-item bottom tab bar (`Home`, `Projects`, `Feed`, `Work`, `More`) + `BottomSheet` for secondary sections | Single-column flow, stacked forms, horizontally scrollable `DataTable` containers, ≥44px tap targets |
| **Tablet** | `640px – 1023px` (`sm` / `md`) | Persistent `68px` left icon rail + sticky header with search button | Two-column project/network grids, full-width primary streams |
| **Desktop** | `>= 1024px` (`lg` / `xl`) | Persistent `236px` collapsible left sidebar (toggles to `68px` icon rail) + sticky header with Breadcrumb and `⌘K` search bar | `max-width: 1280px` centered workspace; 12-column split layouts (8-col primary + 4-col contextual sidebar on Home, Feed, Applications, Code Studio, and Messaging) |

## 2. Mobile-Specific Rules

- Bottom tab bar sits fixed at the bottom with `pb-24` clearance on `<main>` so no content or primary form button is obscured behind navigation.
- Toast overlays offset above the bottom tab bar (`bottom-20 sm:bottom-5`).
- Secondary navigation routes (`People`, `Messages`, `Ecosystem`, `Portfolio`, `Account & Safety`) open cleanly via the `More` bottom sheet rather than cramming links into the header.
- Workspace Kanban boards stack cleanly from 1 column (mobile) → 2 columns (`sm`) → 4 columns (`xl`).
- `body { overflow-x: hidden; }` combined with `min-w-0` flex children and `overflow-x-auto` tables prevents unintended horizontal scrolling at `390px` viewport width.
