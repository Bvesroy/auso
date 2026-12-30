# 09 — Known Limitations & Security Posture

## 1. Phase 1 Scope Boundaries
- **Frontend-Only Execution**: Phase 1 (`auso-command-centre` v0.1.0) is a client-side React + Vite application. There is no persistent database (PostgreSQL) or background job queue (Redis) running in Phase 1.
- **In-Memory State**: Mutations performed during a session (creating campaigns, toggling repository promotion, scheduling posts, marking notifications read) are stored in in-memory service state and reset on full page reload.
- **No Live Agent Execution**: All 15 `AgentRole`s, `AgentTask`s, and `WorkflowExecution` pipelines represent deterministic demonstration states rather than live LLM or autonomous worker execution.

## 2. Simulated Integrations
- **GitHub**: `GitHubService` does not authenticate against GitHub OAuth or call `api.github.com`. Repository metadata, commits, releases, and `ProjectEvent`s are seeded from `src/data/mockData.ts`.
- **Google Stitch**: `StitchService` operates in `mock_adapter` mode (`StitchAdapterStatus.mode === 'mock_adapter'`), generating local SVG/mock previews rather than calling external Stitch endpoints.
- **Social Publishing**: `PublishingService` does not post to Instagram, X, Reddit, LinkedIn, Threads, or Hacker News. `ScheduledPost` and `PublishedPost` operations are simulated in memory.
- **Analytics & Attribution**: `AnalyticsService` and `AttributionService` surface `demo`, `estimated`, and `unavailable` metrics. Star growth attribution (`attributedStarsDelta`, `estimatedStarsInfluenced`) is explicitly modeled as `direct`, `inferred`, or `unavailable`—never presented as guaranteed causal live data.

## 3. Security Posture
- **Zero Secret Storage in Browser**: No GitHub PATs, OAuth client secrets, LLM API keys, or social platform access tokens are stored in `localStorage`, `sessionStorage`, or client bundle code.
- **Strict TypeScript Boundaries**: `tsconfig.json` enforces `strict: true`, `noUnusedLocals: true`, `noUnusedParameters: true`, and `noFallthroughCasesInSwitch: true`.
- **Approval Policy Guardrails**: `ApprovalPolicyMode` (`autonomous`, `manual_selected_campaigns`, `manual_selected_platforms`, `manual_high_risk`), `RiskLevel`, `FactCheckStatus`, and `AgentPermissions` (`canPublishExternally`, `canModifyBrand`, `canTriggerCampaigns`, `requiresHumanSignoffForHighRisk`) are modeled as first-class contracts in `src/types/domain.ts` so Phase 2 server enforcement can gate high-risk or external actions before publication.
