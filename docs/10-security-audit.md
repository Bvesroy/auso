# Phase 1 Security & Truthfulness Audit

**Scope:** Read-only audit of `src/` in `/Users/bves/Developer/Projects/projects/auso`.

## Summary

| Check | Result | Notes |
| --- | --- | --- |
| 1. No hardcoded API keys, tokens, or secrets in `src/` | **PASS** | Zero hardcoded credentials or live network calls found. |
| 2. `localStorage` stores only non-secret UI preferences/settings | **PASS** | Only theme, sidebar state, and 9 whitelisted non-secret `SystemSettings` fields. |
| 3. No misleading live connection or live publishing claims in Stitch, GitHub, Publishing, or Analytics | **PASS (with 1 minor finding in `IntegrationsPage`)** | Stitch, GitHub pages, Publishing, and Analytics properly label demo/simulated provenance; `mockIntegrations` (`int-github`, `int-x`, `int-reddit`) has `isSimulated: false` which renders `"Live Adapter"` on `IntegrationsPage`. |
| 4. No engagement/follower threshold blocking publishing | **PASS** | Explicitly disabled; only quality score (`minQualityScoreThreshold`) and approval/token-expiry policy gates exist. |

---

## Detailed Findings

### 1. Hardcoded Secrets & Credential Handling — PASS
- Searched `src/` for `api_key`, `secret`, `token`, `password`, `bearer`, `ghp_`, `sk-`, `AIza`, `AKIA`, `private_key`, `client_secret`, as well as `fetch(`, `axios`, `XMLHttpRequest`, and `WebSocket`.
- No hardcoded secrets or external HTTP/WebSocket calls exist in `src/`.
- `src/pages/system/IntegrationsPage.tsx` (lines 227–229, 339–363, 720–732) uses uncontrolled refs (`apiKeyInputRef`, `webhookSecretInputRef`) for password inputs, never stores secret values in React state, and clears DOM input values immediately on close/submit.
- `src/services/mockServices.ts`:
  - `stripSensitiveKeys` (lines 182–201) redacts any key containing `token`, `secret`, `password`, `apikey`, or `api_key` to `'[REDACTED_IN_PHASE_1]'`.
  - `github.connect` (line 220) explicitly avoids persisting `input.accessToken`.

### 2. `localStorage` Usage — PASS
- No `sessionStorage` usage in `src/`.
- `src/context/AppContext.tsx` (lines 85, 100, 194, 203) persists only `THEME_STORAGE_KEY` (`'light' | 'dark'`) and `SIDEBAR_COLLAPSED_STORAGE_KEY` (`'true' | 'false'`).
- `src/services/mockStore.ts` (lines 129–213) persists `auso.phase1.systemSettings` via `loadSafeSystemSettings` / `saveSafeSystemSettings`, strictly whitelisting 9 non-secret fields: `workspaceName`, `demoModeEnabled`, `defaultApprovalPolicy`, `defaultTimezone`, `githubAutoScanIntervalMinutes`, `maxConcurrentWorkflows`, `factCheckRequiredBeforePublish`, `minQualityScoreThreshold`, and `utmTrackingEnabled`.

### 3. Live Connection & Publishing Claims — PASS (with 1 Minor Finding)
- **Google Stitch**: `src/pages/creative/GoogleStitchPage.tsx` (lines 205–206, 213, 240–245) displays `ProvenanceBadge provenance="demo"` and `"Adapter Status: Disconnected / Simulated Demo Adapter"` when `adapterStatus.mode !== 'live'`. `mockStitchAdapterStatus` (`src/data/mockData.ts:4821`) is `mode: 'mock_adapter'`.
- **GitHub**: `src/pages/projects/RepositoryDiscoveryPage.tsx` (lines 237–238, 276–279) and `src/pages/projects/GitHubProjectsPage.tsx` (line 455) label connections as `Simulated / Demo` with `ProvenanceBadge`. `mockGitHubConnectionStatus` (`src/data/mockData.ts:4811`) has `provenance: 'demo'`.
- **Publishing**:
  - `src/pages/publishing/PublishedPostsPage.tsx` (lines 90–98, 285–303, 440–443) never marks a post `Live Confirmed` unless `post.status === 'live' && post.provenance === 'live'`. All `mockPublishedPosts` (`src/data/mockData.ts:3218–3345`) have `provenance: 'demo'`, so they render as `Demo Unconfirmed (Not Live)` or `Simulated (No External Post)`.
  - `src/pages/publishing/PlatformAccountsPage.tsx` (lines 238, 279–283, 340–345) and `src/services/mockServices.ts` (lines 1356, 1373) label accounts as `demo_mode` / `(Simulated)`.
  - `src/pages/publishing/PublishingCalendarPage.tsx` (lines 493, 1002–1003) labels scheduling as `(Simulated)`.
- **Analytics**: `src/pages/intelligence/AnalyticsPage.tsx` (lines 224–232, 546, 609–698, 798–843) attaches explicit `ProvenanceBadge` (`demo`, `estimated`, or `unavailable`) to all KPI cards, charts, and tables.
- **Minor Finding (`IntegrationsPage` / `mockData.ts`)**:
  - In `src/data/mockData.ts` (lines 4306–4418), `mockIntegrations` sets `isSimulated: false` on `int-github` (`status: 'connected'`), `int-x` (`status: 'degraded'`), and `int-reddit` (`status: 'connected'`).
  - `src/pages/system/IntegrationsPage.tsx` (line 550) renders `{item.isSimulated ? 'Simulated (Phase 1)' : 'Live Adapter'}`, displaying `"Live Adapter"` for those three integrations despite Phase 1 being fully simulated.

### 4. Engagement / Follower Thresholds — PASS
- `src/pages/publishing/PublishingCalendarPage.tsx` (lines 107, 541–548, 672, 1070) explicitly enforces `"NO minimum follower/engagement threshold required"`.
- No code in `src/services/mockServices.ts` or any page blocks publishing based on `followerCount` or `engagementRate`.
- The only gating thresholds in `src/` are `minQualityScoreThreshold` (default `80`, `src/data/mockData.ts:4787`), `duplicateSimilarityThreshold` (`82`, `src/pages/system/SettingsPage.tsx:131`), and campaign approval / `token_expired` policy checks (`src/services/mockServices.ts:1427–1435`).
