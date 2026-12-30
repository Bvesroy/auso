# 08. Testing Report

## Verification Commands & Results

All checks were executed in `/Users/bves/Developer/Projects/projects/auso` after the final code edit:

- **TypeScript Typecheck (`npm run lint` / `tsc --noEmit`)**: Passed (0 errors).
- **Automated Test Suite (`npm test` / `vitest run`)**: Passed — **3 test files, 43/43 tests passed**.
- **Production Build (`npm run build` / `tsc -b && vite build`)**: Passed (1,702 modules transformed, `dist/` bundle generated cleanly).

## Test Suites

1. `src/tests/services.test.ts` (8 tests):
   - Verifies all 19 `createMockServices()` service interfaces return `simulated: true`, valid ISO timestamps, and `provenance` metadata.
   - Verifies stateful mutations: `campaigns.create`, `repositories.updateProfile`, `publishing.schedulePost`, `publishing.retryFailedPost`, `experiments.create`, and `settings.updateSettings`.
   - Verifies `stitch.getAdapterStatus()` reports `mode: 'mock_adapter'` rather than a live connection.
   - Verifies secret redaction and confirms no secret tokens are persisted in `localStorage`.

2. `src/tests/routes.test.tsx` (30 tests):
   - Verifies `NAVIGATION_ITEMS` defines all 27 primary routes across 8 groups.
   - Renders every one of the 27 routes inside `AppShell` + `MemoryRouter` (plus `/` and `*` 404 fallback) without runtime errors.

3. `src/tests/workflows.test.tsx` (5 tests):
   - Verifies dark/light theme toggling in the application shell.
   - Verifies `OverviewPage` renders `ProvenanceBadge` labels (`Demo`, `Estimated`, `Unavailable`).
   - Verifies `PublishingCalendarPage` displays the autonomous policy and zero engagement-threshold rule.
   - Verifies `CreativeStudioPage` renders before/after visual comparisons.
   - Verifies `SettingsPage` defaults approval policy to `'autonomous'`.

## Security & Truthfulness Audit

- Audited `src/` for hardcoded secrets, `localStorage` usage, live connection claims, and engagement thresholds (see `docs/10-security-audit.md`).
- Fixed `isSimulated: true` on `int-github`, `int-x`, and `int-reddit` in `src/data/mockData.ts` so all Phase 1 integrations accurately display as simulated adapters.
