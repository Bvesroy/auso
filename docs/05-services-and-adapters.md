# 05 — Services & Adapter Contracts

All service boundaries are defined in `src/types/services.ts` and aggregated into the provider-independent `AusoServices` interface. UI pages and components interact exclusively with `AusoServices` (injected via `ServicesContext`), allowing Phase 1 in-memory mocks to be swapped for Phase 2 REST/GraphQL/WebSocket clients without rewriting UI logic.

## 1. Standard `ServiceResponse<T>` Envelope
Every service method returns `Promise<ServiceResponse<T>>`:

```ts
export interface ServiceResponse<T> {
  data: T;
  simulated: boolean;
  provenance: MetricProvenance; // 'live' | 'demo' | 'estimated' | 'unavailable'
  timestamp: string;            // ISO-8601 timestamp
  error?: string;
}
```

Shared query helpers in `src/types/services.ts`:
- `DateRangeFilter` (`startDate?`, `endDate?`)
- `PaginationParams` (`limit?`, `offset?`)

## 2. All 19 Service Interfaces in `AusoServices`

| # | Property (`AusoServices`) | Interface | Primary Responsibilities |
| --- | --- | --- | --- |
| 1 | `github` | `GitHubService` | `connect`, `disconnect`, `getConnectionStatus`, `scanRepositories`, `getRepoEvents` |
| 2 | `repositories` | `RepositoryService` | `list`, `getById`, `getProfile`, `updateProfile`, `togglePromotion`, `excludeRepository` |
| 3 | `campaigns` | `CampaignService` | `list`, `getById`, `create`, `update`, `getTemplates` |
| 4 | `content` | `ContentService` | `listIdeas`, `listItems`, `createIdea`, `checkDuplicates`, `getPipelineStats` |
| 5 | `creative` | `CreativeService` | `listBatches`, `listAssets`, `getAssetRevisions`, `createBatch`, `evaluateAsset`, `compareRevisions` |
| 6 | `stitch` | `StitchService` | `getAdapterStatus`, `listBriefs`, `createBrief`, `generateConcepts`, `importAsset`, `sendRevisionInstruction`, `getLogs` |
| 7 | `writing` | `WritingService` | `listVariants`, `listRevisions`, `generateVariations`, `evaluateCopy`, `translateOrAdapt` |
| 8 | `brand` | `BrandService` | `getMasterIdentity`, `updateMasterIdentity`, `listProjectIdentities`, `updateProjectIdentity` |
| 9 | `community` | `CommunityService` | `listDiscussions`, `researchDiscussion`, `prepareResponse`, `markContributionPublished` |
| 10 | `publishing` | `PublishingService` | `listAccounts`, `connectAccount`, `disconnectAccount`, `listScheduledPosts`, `listPublishedPosts`, `schedulePost`, `retryFailedPost`, `getPolicy`, `updatePolicy` |
| 11 | `analytics` | `AnalyticsService` | `getOverviewMetrics`, `getSocialAnalytics`, `getGitHubAnalytics`, `compareByDimension`, `listSnapshots?` |
| 12 | `attribution` | `AttributionService` | `listRecords`, `createUtmLink`, `getAttributionSummary` |
| 13 | `experiments` | `ExperimentService` | `list`, `getById`, `create`, `recordObservation`, `concludeExperiment` |
| 14 | `agents` | `AgentService` | `listAgents`, `getAgent`, `listTasks`, `assignTask`, `updatePermissions` |
| 15 | `workflows` | `WorkflowService` | `listExecutions`, `getExecution` |
| 16 | `integrations` | `IntegrationService` | `listIntegrations`, `configureIntegration`, `testConnection`, `getLogs` |
| 17 | `learning` | `LearningService` | `listRecords`, `getPatterns`, `applyLearningUpdate` |
| 18 | `notifications` | `NotificationService` | `list`, `markRead`, `markAllRead` |
| 19 | `settings` | `SettingsService` | `getSettings`, `updateSettings` |

## 3. Google Stitch Design Adapter Contract (`StitchService`)
`StitchService` isolates visual generation from any single AI design backend:
- **Health & Mode**: `getAdapterStatus()` returns `StitchAdapterStatus` (`connected`, `mode: 'live' | 'mock_adapter' | 'unavailable'`, `activeModel`, `latencyMs`, `lastCheckedAt`).
- **Brief Lifecycle**: `createBrief(CreateStitchBriefInput)` and `listBriefs(StitchBriefFilter)` manage `StitchBrief` records tied to a `repositoryId`, `campaignId`, and optional `brandIdentityId`.
- **Concept Generation & Import**: `generateConcepts(GenerateStitchConceptsInput)` produces candidate `CreativeAsset[]`; `importAsset(ImportStitchAssetInput)` ingests external/generated SVG or image URLs into a `CreativeBatch`.
- **Iterative Critique Loop**: `sendRevisionInstruction(SendStitchRevisionInput)` sends targeted revision instructions and records an immutable `CreativeRevision`.
- **Observability**: `getLogs(limit?)` returns `IntegrationLog[]` for the Stitch adapter.

## 4. Social Platform & Publishing Adapter Contract (`PublishingService` & `IntegrationService`)
Social publishing is abstracted behind `PublishingService` and `IntegrationService`:
- **Account Management**: `listAccounts`, `connectAccount(ConnectAccountInput)` (supports `authMode: 'oauth' | 'api_key' | 'demo'`), and `disconnectAccount`.
- **Policy Enforcement**: `getPolicy` / `updatePolicy` enforce `PublishingPolicy` (`ApprovalPolicyMode`, `quietHoursUtc`, `maxDailyPostsPerPlatform`).
- **Queue & Execution**: `schedulePost(SchedulePostInput)` queues `ScheduledPost` records; `retryFailedPost(scheduledPostId)` handles rate-limit or transient failures; `listPublishedPosts` retrieves `PublishedPost` records with `provenance`.
- **Connector Health**: `IntegrationService` manages `IntegrationProvider` connectors (`github`, `google_stitch`, `x_api`, `instagram_graph`, `reddit_api`, `linkedin_api`, `threads_api`, `hackernews`, `llm_provider`, `utm_tracker`) with `testConnection` returning `IntegrationTestResult`.
