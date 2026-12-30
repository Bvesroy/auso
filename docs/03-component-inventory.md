# 03 — Component Inventory

AUSO's frontend architecture is organized into three component layers: UI primitives (`src/components/ui/*`), the application layout shell (`src/components/layout/*`), and the 27 workspace pages (`src/pages/*`).

## 1. UI Primitives (`src/components/ui/*`, exported from `src/components/ui/index.ts`)
Designed as minimal, developer-tool-grade primitives styled with Tailwind CSS and `src/index.css` custom properties:
- **Layout & Structure**:
  - `PageHeader` — Page title, description, optional badge, and right-aligned action slot.
  - `Card`, `CardHeader`, `CardTitle`, `CardDescription`, `CardContent` — Surface containers using `--bg-surface` and `--border-subtle`.
  - `Tabs` — Tab switcher supporting optional item counts.
  - `Modal` — Accessible dialog overlay (`sm | md | lg | xl`).
  - `Drawer` — Slide-over detail panel (`md | lg | xl`).
  - `EmptyState` — Consistent empty/unpopulated state with icon, message, and CTA.
- **Data & Provenance**:
  - `MetricCard` — KPI display with change delta, icon, subtitle, and `ProvenanceBadge`.
  - `ProvenanceBadge` — Renders explicit `MetricProvenance` (`live`, `demo`, `estimated`, `unavailable`).
  - `StatusPill` — Semantic status indicator for post, campaign, agent, and integration states.
  - `Badge` — General-purpose badge (`default | success | warning | danger | info | neutral`).
  - `DataTable<T>` — Sortable, searchable, paginated table with tabular numerals and row click handlers.
  - `DiffViewer` — Line-by-line or side-by-side text diff highlight (used for `WritingRevision` and `CreativeRevision` comparisons).
- **Charts**:
  - `BarChart` — Responsive SVG bar chart (supports primary and secondary series).
  - `LineChart` — Responsive SVG multi-series line chart.
  - `Sparkline` — Compact inline SVG trendline.
- **Form Controls**:
  - `Button` (`primary | secondary | ghost | danger`; `sm | md | lg`)
  - `Input`, `Textarea`, `Select`, `Toggle` — Labeled, accessible form inputs.

## 2. Application Layout Shell (`src/components/layout/*` & `src/context/AppContext.tsx`)
- **`AppContext.tsx`**: Manages theme (`'dark' | 'light'`, toggling `.dark` on `document.documentElement`), sidebar collapsed state, mobile drawer state, expanded `NavGroupId`s, `GlobalSearchModal` (`Cmd+K` / `Ctrl+K`), `NotificationDrawer`, and simulation mode banner visibility.
- **`AppShell.tsx`**: Wraps React Router `<Outlet />` with `Sidebar`, `TopBar`, and the Phase 1 simulation notice bar.
- **`Sidebar.tsx`**: Collapsible navigation rail rendering all 8 `NAVIGATION_GROUPS` and 27 `NAVIGATION_ITEMS` from `src/config/navigation.ts`, with active route highlighting and mobile slide-over support.
- **`TopBar.tsx`**: Current page title/breadcrumbs, `Cmd+K` Global Search trigger, theme toggle, notification bell with unread count badge, Phase 1 Demo Mode badge, and quick Settings link.
- **`GlobalSearchModal.tsx`**: Keyboard-accessible search across all 27 navigation routes using `NAVIGATION_ITEMS` labels, descriptions, and keywords.
- **`NotificationDrawer.tsx`**: Slide-over panel displaying `Notification` items with mark-as-read and mark-all-read actions via `services.notifications`.

## 3. Workspace Pages (`src/pages/*`)
Each of the 27 routes in `src/config/navigation.ts` maps to a dedicated workspace page consuming `useServices()` from `src/context/ServicesContext.tsx`:
- **Command Centre**: Overview (`/overview`, `/`), Activity Centre (`/activity`)
- **Project Intelligence**: GitHub Projects (`/projects`), Repository Discovery (`/discovery`), Project Intelligence (`/intelligence`)
- **Strategy & Research**: Campaigns (`/campaigns`), Audience Intelligence (`/audiences`), Community Intelligence (`/community`), Content Inventory (`/inventory`)
- **Creative Production**: Content Studio (`/content-studio`), Creative Studio (`/creative-studio`), Google Stitch (`/stitch`), Brand Identity (`/brand`), Asset Library (`/assets`)
- **Publishing**: Publishing Calendar (`/calendar`), Published Posts (`/published`), Platform Accounts (`/accounts`)
- **Intelligence & Performance**: Analytics (`/analytics`), Conversion Attribution (`/attribution`), Experiments (`/experiments`), Learning Engine (`/learning`), Reports (`/reports`)
- **Automation**: Agent Centre (`/agents`), Workflow Monitor (`/workflows`), Automation Logs (`/logs`)
- **System**: Integrations (`/integrations`), Settings (`/settings`)
