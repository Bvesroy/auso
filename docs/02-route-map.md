# 02 — Complete 27-Route Map

All routes and navigation metadata are defined in `src/config/navigation.ts` via `NAVIGATION_GROUPS` (8 groups) and `NAVIGATION_ITEMS` (27 routes), with lookup helpers `NAVIGATION_BY_ID`, `NAVIGATION_BY_PATH`, `findNavItemByPath`, and `findNavGroupByPath`.

## Summary by Group

| # | Group ID | Label | Default Expanded | Routes |
| --- | --- | --- | --- | --- |
| 1 | `command-centre` | COMMAND CENTRE | `true` | 2 |
| 2 | `project-intelligence` | PROJECT INTELLIGENCE | `true` | 3 |
| 3 | `strategy-research` | STRATEGY AND RESEARCH | `false` | 4 |
| 4 | `creative-production` | CREATIVE PRODUCTION | `false` | 5 |
| 5 | `publishing` | PUBLISHING | `false` | 3 |
| 6 | `intelligence-performance` | INTELLIGENCE AND PERFORMANCE | `false` | 5 |
| 7 | `automation` | AUTOMATION | `false` | 3 |
| 8 | `system` | SYSTEM | `false` | 2 |
| **Total** | | | | **27** |

---

## Detailed Route Inventory

### 1. COMMAND CENTRE (`command-centre`)
- **`/overview`** (alias: `/`) — `id: 'overview'`, Label: **Overview**, Icon: `LayoutDashboard`
  - Unified command view of autonomous growth, active campaigns, and pending approvals.
- **`/activity`** — `id: 'activity'`, Label: **Activity Centre**, Icon: `Activity`, Badge: `unreadNotifications`
  - Real-time stream of agent actions, approval requests, and system notifications.

### 2. PROJECT INTELLIGENCE (`project-intelligence`)
- **`/projects`** — `id: 'projects'`, Label: **GitHub Projects**, Icon: `FolderGit2`
  - Managed GitHub repositories with promotion toggles, profiles, and event timelines.
- **`/discovery`** — `id: 'discovery'`, Label: **Repository Discovery**, Icon: `Compass`
  - Scan connected GitHub accounts to onboard, classify, or exclude repositories.
- **`/intelligence`** — `id: 'intelligence'`, Label: **Project Intelligence**, Icon: `BrainCircuit`
  - Deep technical dossier, extracted features, milestones, and shared project memory.

### 3. STRATEGY AND RESEARCH (`strategy-research`)
- **`/campaigns`** — `id: 'campaigns'`, Label: **Campaigns**, Icon: `Megaphone`
  - Multi-platform growth campaigns across launches, tutorials, milestones, and evergreen.
- **`/audiences`** — `id: 'audiences'`, Label: **Audience Intelligence**, Icon: `Users`
  - Developer personas, pain points, channel preferences, and resonance insights.
- **`/community`** — `id: 'community'`, Label: **Community Intelligence**, Icon: `MessageSquareCode`
  - Tracked Hacker News, Reddit, and X threads with researched, value-first replies.
- **`/inventory`** — `id: 'inventory'`, Label: **Content Inventory**, Icon: `Archive`
  - Central backlog of content ideas, deduplication checks, and pipeline stage status.

### 4. CREATIVE PRODUCTION (`creative-production`)
- **`/content-studio`** — `id: 'content-studio'`, Label: **Content Studio**, Icon: `PenTool`
  - Platform-native copywriting, hook refinement, humanisation, and fact-check revisions.
- **`/creative-studio`** — `id: 'creative-studio'`, Label: **Creative Studio**, Icon: `Palette`
  - Visual asset batches, quality evaluation scores, and immutable creative revision diffs.
- **`/stitch`** — `id: 'stitch'`, Label: **Google Stitch**, Icon: `Wand2`
  - AI design briefs, concept generation, asset imports, and iterative Stitch instructions.
- **`/brand`** — `id: 'brand'`, Label: **Brand Identity**, Icon: `ShieldCheck`
  - Master and per-project brand voice, visual tokens, guardrails, and style rules.
- **`/assets`** — `id: 'assets'`, Label: **Asset Library**, Icon: `Images`
  - Approved graphics, SVG diagrams, screenshots, and reusable campaign media.

### 5. PUBLISHING (`publishing`)
- **`/calendar`** — `id: 'calendar'`, Label: **Publishing Calendar**, Icon: `CalendarDays`
  - Scheduled queue, approval policy gates, and cross-platform cadence timeline.
- **`/published`** — `id: 'published'`, Label: **Published Posts**, Icon: `Send`
  - Archive of live posts, permalink status, retry controls, and engagement snapshots.
- **`/accounts`** — `id: 'accounts'`, Label: **Platform Accounts**, Icon: `Share2`
  - Connected Instagram, X, Reddit, LinkedIn, Threads, and Hacker News accounts.

### 6. INTELLIGENCE AND PERFORMANCE (`intelligence-performance`)
- **`/analytics`** — `id: 'analytics'`, Label: **Analytics**, Icon: `BarChart3`
  - Social reach and GitHub star/traffic performance with explicit metric provenance.
- **`/attribution`** — `id: 'attribution'`, Label: **Conversion Attribution**, Icon: `GitCompareArrows`
  - UTM link builder and direct vs. inferred conversion tracking back to repositories.
- **`/experiments`** — `id: 'experiments'`, Label: **Experiments**, Icon: `FlaskConical`
  - Controlled A/B tests across hooks, visuals, posting times, and platform formats.
- **`/learning`** — `id: 'learning'`, Label: **Learning Engine**, Icon: `Sparkles`
  - Extracted growth patterns, confidence scores, and autonomous strategy updates.
- **`/reports`** — `id: 'reports'`, Label: **Reports**, Icon: `FileBarChart2`
  - Executive growth summaries, campaign retrospectives, and exportable performance briefs.

### 7. AUTOMATION (`automation`)
- **`/agents`** — `id: 'agents'`, Label: **Agent Centre**, Icon: `Bot`, Badge: `activeAgents`
  - All 15 specialized autonomous agents, active tasks, permissions, and orchestration.
- **`/workflows`** — `id: 'workflows'`, Label: **Workflow Monitor**, Icon: `Workflow`
  - End-to-end execution pipelines from GitHub event detection to social publication.
- **`/logs`** — `id: 'logs'`, Label: **Automation Logs**, Icon: `ScrollText`
  - Immutable audit trail of agent decisions, policy checks, and external API calls.

### 8. SYSTEM (`system`)
- **`/integrations`** — `id: 'integrations'`, Label: **Integrations**, Icon: `Plug`
  - GitHub, Google Stitch, LLM providers, and social API connectors with health checks.
- **`/settings`** — `id: 'settings'`, Label: **Settings**, Icon: `Settings`
  - Global approval policies, rate limits, notification preferences, and workspace config.
