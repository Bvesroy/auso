# 06 — Mock Integrations & Phase 1 Simulation Model

Phase 1 of AUSO runs entirely in the browser with stateful in-memory mock services initialized from `src/data/mockData.ts`. A core architectural invariant is **never faking live connections**: every simulated action, metric, and connector state is explicitly labeled.

## 1. Core Simulation Invariants
1. **Envelope Truthfulness**: Every `ServiceResponse<T>` returned by `src/services/mockServices.ts` sets `simulated: true`, an ISO `timestamp`, and an accurate `MetricProvenance` (`'demo'`, `'estimated'`, or `'unavailable'`).
2. **UI Visibility**:
   - `AppShell.tsx` displays a persistent simulation notice bar indicating that external APIs and publishing are mocked in Phase 1.
   - `TopBar.tsx` displays a `Phase 1 Demo Mode` indicator.
   - `ProvenanceBadge` renders distinct visual badges for `Live`, `Demo`, `Estimated`, and `Unavailable`.
3. **Credential Hygiene**: Mock services never store secret OAuth tokens, Personal Access Tokens, or API keys in `localStorage`. Non-secret UI preferences (such as theme or sidebar state) are kept separate from credentials.

## 2. How Each Subsystem Is Simulated

### GitHub (`GitHubService` & `RepositoryService`)
- `getConnectionStatus()` returns `GitHubConnectionStatus` with `provenance: 'demo'`.
- `connect()` / `disconnect()` update in-memory connection state without calling `api.github.com`.
- `scanRepositories()` and `getRepoEvents()` return curated `Repository[]` and `ProjectEvent[]` records (with 21-field `ProjectProfile` dossiers) from in-memory state.

### Google Stitch (`StitchService`)
- `getAdapterStatus()` returns `StitchAdapterStatus` with `mode: 'mock_adapter'`.
- `generateConcepts()` and `importAsset()` produce `CreativeAsset` items with `sourceProvider: 'mock'` or `'svg_engine'`, using deterministic inline SVG markup/data URIs so visual previews and `DiffViewer` / `CreativeRevision` comparisons render cleanly without external API calls.
- `sendRevisionInstruction()` appends an immutable `CreativeRevision` and logs the simulated call in `IntegrationLog[]`.

### Social Platforms & Publishing (`PublishingService` & `IntegrationService`)
- `PublishingAccount` records default to `status: 'demo_mode'` and `provenance: 'demo'`.
- `schedulePost()` and `retryFailedPost()` transition `ScheduledPost` states in memory and never transmit HTTP requests to Instagram Graph, X, Reddit, LinkedIn, Threads, or Hacker News.
- `PublishedPost` records use `status: 'simulated'` and `provenance: 'demo'`.
- `Integration` records carry `isSimulated: true` and `status: 'simulated'`; `testConnection()` returns a deterministic `IntegrationTestResult` with simulated latency.

### Analytics & Attribution (`AnalyticsService` & `AttributionService`)
- `AnalyticsSnapshot` and `OverviewMetrics` carry `provenance: 'demo'` or `'estimated'` (or `'unavailable'` where platform APIs do not expose a metric).
- `AttributionRecord` explicitly distinguishes `attributionMethod: 'direct' | 'inferred' | 'unavailable'` alongside `confidenceScore` and `provenance`, preventing speculative star-growth claims from being presented as exact measurements.
