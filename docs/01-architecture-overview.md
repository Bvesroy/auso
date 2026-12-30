# 01 — Architecture Overview

## 1. System Purpose
**AUSO** (`auso-command-centre`, v0.1.0) is an Autonomous GitHub Social Media Growth Engine. Phase 1 delivers the Command Centre & Frontend application built on React 19, TypeScript 5.8, Vite, Tailwind CSS v4, and React Router v7, backed by provider-independent async service boundaries (`AusoServices`) and explicit data provenance (`MetricProvenance`).

## 2. Technology Stack & Tooling
Defined in `package.json` and `tsconfig.json`:
- **Runtime & UI**: `react` (`^19.1.0`), `react-dom` (`^19.1.0`), `react-router-dom` (`^7.6.0`), `lucide-react` (`^0.511.0`)
- **Styling**: `tailwindcss` (`^4.1.7`) with `@tailwindcss/vite` (`^4.1.7`)
- **Language & Type Checking**: `typescript` (`^5.8.3`) with `strict: true`, `noUnusedLocals: true`, `noUnusedParameters: true`, `noFallthroughCasesInSwitch: true`, and `@/*` path alias mapped to `src/*`
- **Build & Test**: `vite` (`vite`, `tsc -b && vite build`), `vitest` (`^3.1.3`), `@testing-library/react` (`^16.3.0`), `@testing-library/jest-dom` (`^6.6.3`), `jsdom` (`^26.1.0`)

## 3. Module Boundaries
AUSO separates domain contracts, navigation topology, styling tokens, service interfaces, and UI layers cleanly:

| Module / Path | Responsibility |
| --- | --- |
| `src/types/domain.ts` | Core domain entities, value types, status enums, provenance types, and the 5 shared knowledge memory interfaces (`SharedKnowledgeMemory`). |
| `src/types/services.ts` | Provider-independent async service contracts (19 service interfaces + `ServiceResponse<T>` envelope + `AusoServices` container). |
| `src/types/index.ts` | Barrel re-export of `./domain` and `./services`. |
| `src/config/navigation.ts` | Authoritative definition of all 8 navigation groups (`NAVIGATION_GROUPS`) and 27 routes (`NAVIGATION_ITEMS`), plus lookup helpers (`findNavItemByPath`, `findNavGroupByPath`). |
| `src/index.css` | Tailwind CSS v4 entry point, `.dark` custom variant, CSS custom property design tokens (light & dark themes), typography variables, and scrollbar styling. |
| `src/components/ui/*` | Reusable design-system primitives (buttons, cards, tables, modals, drawers, charts, diff viewer, provenance & status badges). |
| `src/components/layout/*` | Application shell (`AppShell`, `Sidebar`, `TopBar`, `GlobalSearchModal`, `NotificationDrawer`). |
| `src/context/*` | Application UI state (`AppContext`) and service injection (`ServicesContext` providing `AusoServices`). |
| `src/data/mockData.ts` | Phase 1 deterministic demonstration dataset conforming to `src/types/domain.ts`. |
| `src/services/*` | Phase 1 stateful in-memory implementations of all 19 service interfaces in `src/types/services.ts`. |
| `src/pages/*` | Workspace route views corresponding to the 27 routes in `src/config/navigation.ts`. |

## 4. Design System & Theming (`src/index.css`)
AUSO uses CSS custom properties paired with Tailwind CSS v4's `@custom-variant dark (&:where(.dark, .dark *));`:
- **Surface & Border Tokens**: `--bg-canvas`, `--bg-surface`, `--bg-elevated`, `--bg-subtle`, `--border-subtle`, `--border-strong`
- **Text Tokens**: `--text-primary`, `--text-secondary`, `--text-muted`
- **Accent Tokens**: `--accent-primary`, `--accent-primary-hover`, `--accent-subtle`
- **Semantic Status Tokens**: `--status-success`, `--status-warning`, `--status-danger`, `--status-info`
- **Typography**: `--font-sans` (`Inter`, system sans-serif stack) and `--font-mono` (`JetBrains Mono`, `ui-monospace`, `SFMono-Regular`, `Menlo`, monospace)

## 5. Shared Knowledge Memory Model
To coordinate 15 specialized autonomous `AgentRole`s without duplicating state or drifting from brand/project truth, `src/types/domain.ts` defines `SharedKnowledgeMemory` composed of 5 explicit memory boundaries:
1. **`ProjectMemory`**: `ProjectProfile`, recent `ProjectEvent`s, `activeCampaignIds`, `knownTechnicalConstraints`, `lastSyncedAt`.
2. **`BrandMemory`**: `masterIdentity` (`BrandIdentity`), `projectIdentities` map, `resolvedToneRules`, `forbiddenClaims`, `lastUpdatedAt`.
3. **`AudienceMemory`**: `AudienceProfile[]`, `activeDiscussions` (`CommunityDiscussion[]`), `topResonatingTopics`, `platformTimingPreferences`, `lastUpdatedAt`.
4. **`ContentMemory`**: `recentIdeas` (`ContentIdea[]`), `recentItems` (`ContentItem[]`), `publishedPostFingerprints`, `topPerformingHooks`, `lastUpdatedAt`.
5. **`LearningMemory`**: `validatedRecords` (`LearningRecord[]`), `activeExperiments` (`Experiment[]`), `recentResults` (`ExperimentResult[]`), `platformPlaybooks`, `lastUpdatedAt`.

## 6. Provenance & Truthfulness Contract
Every metric and service response carries explicit provenance via `MetricProvenance` (`'live' | 'demo' | 'estimated' | 'unavailable'`) and `ServiceResponse<T>` (`{ data, simulated, provenance, timestamp, error? }`). Phase 1 never fabricates live external connections or live social metrics.
