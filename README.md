# AUSO — Autonomous GitHub Social Media Growth Engine (Phase 1)

AUSO is the Phase 1 command centre and frontend architecture for an autonomous platform that discovers GitHub repositories, builds campaign strategies, manages bulk visual and written production, schedules publishing across social platforms, and tracks attribution and learning.

Phase 1 establishes the complete user-facing application, typed domain contracts, 19 provider-independent service interfaces, 27 workspace routes, and stateful demonstration services so subsequent backend phases can plug in without redesigning the UI.

![AUSO Phase 1 Frontend Architecture](docs/assets/architecture.svg)

## What Is Implemented

- **Application Shell & Navigation**: Collapsible 8-group sidebar covering all 27 routes ([`src/config/navigation.ts`](src/config/navigation.ts)), `Cmd+K` / `Ctrl+K` global search, notification drawer, light/dark theme toggle, and a persistent Phase 1 simulation notice.
- **27 Functional Workspaces**:
  - **Command Centre**: Overview with provenance-labeled metrics (`Demo`, `Estimated`, `Unavailable`, `Live`) and Activity Centre.
  - **Project Intelligence**: Multi-repository manager with 21-field editable Project Profiles, Repository Discovery, and Project Intelligence views.
  - **Strategy & Research**: Campaigns (with templates and creation modal), Audience Intelligence, Community Intelligence (3-stage research-to-contribution separation), and always-on Content Inventory (Event-driven, Evergreen, Opportunity-driven).
  - **Creative Production**: Writing Studio (platform-specific formats, side-by-side `DiffViewer`, quality evaluation, multilingual adaptation), Creative Studio (bulk batches, SVG visual previews, immutable before/after `CreativeRevision` history), Google Stitch adapter workspace, Brand Identity (master + per-project), and Asset Library.
  - **Publishing**: Publishing Calendar (Daily, Weekly, Monthly, List views; all 12 post statuses; zero minimum follower/engagement gate), Published Posts reconciliation & retry controls, and Platform Accounts.
  - **Intelligence & Performance**: Analytics, Conversion Attribution (UTM builder & direct/inferred/unavailable breakdown), Experiments (with insufficient-data winner guard), Learning Engine, and Reports.
  - **Automation & System**: Agent Centre (all 15 specialized `AgentRole`s with permission boundaries), Workflow Monitor, Automation Logs, Integrations, and Settings & Approval Policies (`autonomous` by default).
- **Typed Domain & Service Contracts**: 29+ domain models and 5 shared memory boundaries in [`src/types/domain.ts`](src/types/domain.ts), plus 19 async service interfaces in [`src/types/services.ts`](src/types/services.ts).

## Quick Start

### Prerequisites

- Node.js 20+ (verified on Node v26.15.0)
- `pnpm` (verified on pnpm 12.10.1)

### Install & Run

```bash
pnpm install
pnpm run dev
```

### Verify Typecheck, Tests, and Build

```bash
pnpm run lint   # tsc --noEmit
pnpm run test   # vitest run (3 test files, 43 tests)
pnpm run build  # tsc -b && vite build
```

## Architecture & Documentation

Detailed Phase 1 documentation is available in [`docs/`](docs/):

- [Architecture Overview](docs/01-architecture-overview.md)
- [Application Route Map](docs/02-route-map.md)
- [Component Inventory](docs/03-component-inventory.md)
- [Data Models](docs/04-data-models.md)
- [Services & Adapters](docs/05-services-and-adapters.md)
- [Mock Integrations](docs/06-mock-integrations.md)
- [Phase 2 Integration Plan](docs/07-phase2-integration-plan.md)
- [Testing Report](docs/08-testing-report.md)
- [Known Limitations](docs/09-known-limitations.md)
- [Security Audit](docs/10-security-audit.md)

## Known Limitations (Phase 1)

- **Simulated Backend & External APIs**: All 19 services are backed by in-memory mock implementations ([`src/services/mockServices.ts`](src/services/mockServices.ts)). GitHub, Google Stitch, Instagram, X, Reddit, and analytics providers are not live-connected.
- **No Browser Secret Storage**: Credential forms in Integrations are simulated and discard secret inputs rather than persisting tokens in `localStorage`.
- **Single-Bundle Build**: Vite currently emits a single client JS bundle (`~958 kB` unminified-chunk warning); route-level code splitting is deferred to Phase 2.

## License

[MIT](LICENSE)
