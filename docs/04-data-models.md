# 04 — Data Models & Shared Memory Boundaries

All domain entities, enums, supporting boundary types, and memory interfaces are defined in `src/types/domain.ts` and re-exported from `src/types/index.ts`.

## 1. Cross-Cutting Value Types
- **`EntityId`** (`string`), **`IsoTimestamp`** (`string`)
- **`MetricProvenance`**: `'live' | 'demo' | 'estimated' | 'unavailable'`
- **`ProvenanceValue<T>`**: `{ value: T; provenance: MetricProvenance; updatedAt: IsoTimestamp; note?: string }`
- **`Platform`**: `'instagram' | 'x' | 'reddit' | 'linkedin' | 'threads' | 'hackernews'`
- **`PostStatus`**: `'idea' | 'researching' | 'draft' | 'generating' | 'revising' | 'quality_evaluation' | 'ready' | 'scheduled' | 'publishing' | 'published' | 'failed' | 'paused'`
- **`CampaignCategory`**: 12 categories (`'new_product_announcement' | 'feature_launch' | 'product_demo' | 'tutorial' | 'technical_explanation' | 'problem_solution' | 'comparison' | 'use_case' | 'developer_education' | 'project_milestone' | 'community_contribution' | 'evergreen'`)
- **`ContentOrigin`**: `'event_driven' | 'evergreen' | 'opportunity_driven'`
- **`ApprovalPolicyMode`**: `'autonomous' | 'manual_selected_campaigns' | 'manual_selected_platforms' | 'manual_high_risk'`
- **`AgentRole`**: 15 specialized roles (`'central_orchestrator' | 'github_research' | 'audience_research' | 'community_intelligence' | 'campaign_strategy' | 'creative_director' | 'stitch_design' | 'content_writing' | 'editor_critic' | 'fact_checking' | 'platform_specialist' | 'publishing' | 'analytics' | 'experimentation' | 'learning'`)
- **`QualityScoreBreakdown`**: `{ overall, clarity, technicalAccuracy, brandAlignment, platformFit, hookStrength, humanTone }` (0–100)

## 2. Core Domain Entities (29+ Interfaces)

### GitHub & Project Intelligence
1. **`Repository`** — GitHub repo metadata, stars/forks/issues, `promotionStatus`, `promotionEnabled`, `excluded`, `profileId`, `brandIdentityId`, `provenance`.
2. **`ProjectProfile`** — 21-field structured intelligence dossier (`repoName`, `url`, `description`, `readmeOverview`, `mainTechnologies`, `keyFeatures`, `targetAudience`, `projectObjectives`, `useCases`, `documentationLinks`, `demoLinks`, `screenshots`, `recentCommits`, `releases`, `milestones`, `knownLimitations`, `campaignHistoryIds`, `contentHistoryIds`, `performanceSummary`, `brandIdentityId`, `promotionSettings`).
3. **`ProjectEvent`** — Detected GitHub activity (`push`, `release`, `pull_request_merged`, `milestone_reached`, `star_spike`, `issue_trending`, `readme_updated`) with `significanceScore` and `triggeredCampaignId`.
4. Supporting value objects: **`ProjectLink`**, **`ProjectScreenshot`**, **`CommitSummary`**, **`ReleaseSummary`**, **`MilestoneSummary`**, **`ProjectPerformanceSummary`**, **`ProjectPromotionSettings`**.

### Brand, Audience & Community Intelligence
5. **`BrandIdentity`** — `scope` (`'master' | 'project'`), optional `inheritsFromMasterId`, `BrandColorPalette`, `BrandTypography`, `BrandVoiceGuidelines` (including `antiHypeRules`), `visualMotifs`.
6. **`AudienceProfile`** — Developer persona (`roleTitle`, `experienceLevel`, `primaryPlatforms`, `technicalInterests`, `painPoints`, `decisionDrivers`, `preferredFormats`, `activeHoursUtc`, `estimatedReachScore`).
7. **`CommunityDiscussion`** — Discovered thread on HN/Reddit/X (`relevanceScore`, `sentiment`, `opportunityType`, `draftedResponse`, `riskLevel`, `status`).

### Campaign & Content Pipeline
8. **`Campaign`** — Links `repositoryId`, `category`, `origin`, `triggerEventId`, `targetPlatforms`, `audienceProfileIds`, `brandIdentityId`, `approvalPolicy`, `utmCampaign`, and post budget/counts.
9. **`CampaignTemplate`** — Reusable template with `recommendedPlatforms`, `defaultPostCount`, `suggestedAngles`.
10. **`ContentIdea`** — Proposed angle with `hookHypothesis`, `noveltyScore`, `similarityWarning`, and `createdByAgent`.
11. **`ContentItem`** — Core content unit with `format`, `status` (`PostStatus`), `riskLevel`, `requiresApproval`, `variantIds`, `creativeBatchIds`, `qualityScore`, `factCheckStatus`.
12. **`ContentVariant`** — Platform-specific copy (`headline`, `bodyCopy`, `hashtags`, `callToAction`, `utmUrl`, `characterCount`, `selectedAssetIds`, `writingRevisionIds`).

### Creative, Stitch Design & Writing Revisions
13. **`CreativeBatch`** — Group of requested visual assets (`requestedCount`, `completedCount`, `status`).
14. **`CreativeAsset`** — Visual asset (`type`, `targetPlatform`, `aspectRatio`, `width`, `height`, `imageUrl`, `svgContent`, `sourceProvider`, `currentRevisionNumber`, `revisionIds`, `evaluationScores`).
15. **`CreativeRevision`** — Immutable (`readonly`) visual revision record storing `previousImageUrl`/`previousSvg`, `newImageUrl`/`newSvg`, `changesMade`, `reasonForChange`, `evaluationScores`, and `CreativeRevisionMetadata`.
16. **`WritingRevision`** — Immutable (`readonly`) copy revision record storing `originalCopy`, `currentCopy`, `changedPhrases` (`PhraseChange[]`), `hookImproved`, `humanisationChanges`, `factCheckStatus`, `qualityScoreBefore`/`After`, and `reviewerAgent`.
17. **`StitchBrief`** — Brief submitted to Google Stitch (`creativeDirection`, `targetPlatforms`, `assetTypes`, `status`).

### Publishing & Accounts
18. **`PublishingAccount`** — Connected social account (`platform`, `handle`, `followerCount`, `provenance`, `status`, `scopes`).
19. **`ScheduledPost`** — Queued post with `scheduledFor`, `timezone`, `approvalRequired`, `approved`, `retryCount`, `maxRetries`, `lastError`.
20. **`PublishedPost`** — Archive record with `externalPostId`, `externalUrl`, `publishedCopy`, `assetUrls`, `utmUrl`, `provenance`, `status` (`'live' | 'deleted' | 'archived' | 'simulated'`).
21. **`PublishingPolicy`** — Global cadence & approval rules (`mode`, `selectedCampaignIds`, `selectedPlatforms`, `highRiskRequiresApproval`, `quietHoursUtc`, `maxDailyPostsPerPlatform`).

### Analytics, Attribution & Experimentation
22. **`AnalyticsSnapshot`** — Time-windowed metrics (`impressions`, `reach`, `likes`, `comments`, `shares`, `saves`, `clicks`, `engagementRate`, `githubVisits`, `starsDelta`, `forksDelta`) with `provenance`.
23. **`AttributionRecord`** — UTM-tagged conversion record (`utmSource`, `utmMedium`, `utmCampaign`, `utmContent`, `utmRepo`, `utmPlatform`, `attributionMethod`: `'direct' | 'inferred' | 'unavailable'`, `confidenceScore`, `provenance`).
24. **`Experiment`** — Controlled test (`variableTested`, `primaryMetric`, `arms`: `ExperimentVariantArm[]`, `winningArmId`, `confidenceLevel`, `status`).
25. **`ExperimentResult`** — Per-arm evaluation (`impressions`, `engagements`, `clicks`, `conversionRate`, `upliftPercent`, `isWinner`, `statisticalSignificance`, `provenance`).

### Multi-Agent, Workflow, Integration, Learning & System
26. **`Agent`** — Roster entry for each `AgentRole` (`status`, `currentTaskId`, `permissions`: `AgentPermissions`, `tasksCompleted`, `successRate`, `avgLatencyMs`).
27. **`AgentTask`** — Individual unit of work (`agentRole`, `workflowExecutionId`, `priority`, `status`, `inputSummary`, `outputSummary`, `errorMessage`).
28. **`WorkflowExecution`** — Multi-step pipeline (`triggerType`, `steps`: `WorkflowStepRecord[]`, `currentStepIndex`, `status`).
29. **`Integration`** & **`IntegrationLog`** — External provider config (`IntegrationProvider`), health status (`IntegrationStatus`), `isSimulated`, and execution logs.
30. **`LearningRecord`** — Extracted growth pattern (`patternTitle`, `observation`, `recommendation`, `confidenceScore`, `sampleCount`, `appliedToCampaignIds`, `provenance`, `status`).
31. **`Notification`**, **`AuditLog`**, **`SystemSettings`** — Operational alerts, immutable audit trail, and workspace configuration.

## 3. Entity Relationships
- `Repository` 1:1 `ProjectProfile`, 1:N `ProjectEvent`, 1:N `Campaign`, 0..1 `BrandIdentity` (project scope).
- `Campaign` 1:N `ContentIdea`, 1:N `ContentItem`, 1:N `CreativeBatch`, 1:N `Experiment`, 1:N `AttributionRecord`.
- `ContentItem` 1:N `ContentVariant`, 1:N `CreativeBatch`.
- `ContentVariant` 1:N `WritingRevision`, N:M `CreativeAsset` (via `selectedAssetIds`).
- `CreativeAsset` 1:N `CreativeRevision`.
- `ScheduledPost` N:1 `PublishingAccount`, N:1 `ContentVariant`, 0..1 `PublishedPost`.
- `WorkflowExecution` 1:N `WorkflowStepRecord`, 1:N `AgentTask`.

## 4. The 5 Shared Knowledge Memory Boundaries
Defined at the bottom of `src/types/domain.ts` inside `SharedKnowledgeMemory`:
1. **`ProjectMemory`** (`repositoryId`, `profile`, `recentEvents`, `activeCampaignIds`, `knownTechnicalConstraints`, `lastSyncedAt`)
2. **`BrandMemory`** (`masterIdentity`, `projectIdentities`, `resolvedToneRules`, `forbiddenClaims`, `lastUpdatedAt`)
3. **`AudienceMemory`** (`profiles`, `activeDiscussions`, `topResonatingTopics`, `platformTimingPreferences`, `lastUpdatedAt`)
4. **`ContentMemory`** (`recentIdeas`, `recentItems`, `publishedPostFingerprints`, `topPerformingHooks`, `lastUpdatedAt`)
5. **`LearningMemory`** (`validatedRecords`, `activeExperiments`, `recentResults`, `platformPlaybooks`, `lastUpdatedAt`)
