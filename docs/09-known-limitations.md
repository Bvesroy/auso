# 09. Known Limitations (Phase 1.1)

1. **Simulated Backend & External APIs**: All 19 services are backed by in-memory mock implementations (`src/services/mockServices.ts`). GitHub, Google Stitch, Instagram, X, Reddit, and analytics providers are not live-connected.
2. **Persistence Boundaries (`PERSISTENCE_BOUNDARIES` in `src/services/mockStore.ts`)**:
   - **Component rerenders & route changes**: In-memory `MockStoreState` preserves all mutations (campaigns, profiles, experiments, scheduled posts, tasks, logs).
   - **Browser refresh & restart**: Only non-secret `SystemSettings` (`auso.phase1.systemSettings`) and UI preferences (`theme`, `sidebarCollapsed`) persist in `localStorage`; all other mock store mutations reset to `src/data/mockData.ts` defaults.
   - **Application redeployment**: In-memory state resets; Phase 2 will replace `MockStoreState` with PostgreSQL + Redis.
3. **DevDependency Advisories**: `pnpm audit --prod --audit-level=high` reports 0 production vulnerabilities. `pnpm audit --dev --audit-level=high` reports upstream advisories in `vitest > tinypool` and `jsdom > parse5` (dev/test-only dependencies, not shipped in the production bundle).
4. **Statistical Engine Scope**: `evaluateTwoProportionExperiment` implements a two-proportion z-test, Wilson/Wald 95% CI, MDE, and power estimate for demonstration/Phase 1 validation; multi-armed bandit optimization and Bayesian sequential testing belong to Phase 2+.
5. **Client Bundle Composition**: Route-level `React.lazy` splitting reduced the initial JS entry from `957.86 kB` to `447.11 kB` (gzip `124.71 kB`), with `mockData.ts` remaining in the shared data chunk until Phase 2 moves seed/live data to backend APIs.
