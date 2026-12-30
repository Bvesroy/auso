/**
 * AUSO — Phase 1 Stateful Mock Services
 *
 * Implements all 19 service interfaces from src/types/services.ts backed by
 * in-memory state. Every response returns ServiceResponse<T> with
 * simulated: true, explicit provenance, and ISO timestamp.
 */

import type {
  Agent,
  AgentTask,
  AnalyticsSnapshot,
  AttributionSummary,
  BrandIdentity,
  Campaign,
  CampaignCategory,
  CommunityDiscussion,
  ContentIdea,
  ContentVariant,
  CreativeAsset,
  CreativeBatch,
  CreativeRevision,
  DimensionComparison,
  DuplicateCheckResult,
  EntityId,
  Experiment,
  ExperimentResult,
  GitHubAnalytics,
  Integration,
  LearningPattern,
  LearningRecord,
  MetricProvenance,
  Notification,
  OverviewMetrics,
  PipelineStats,
  Platform,
  PostStatus,
  ProjectProfile,
  PublishingAccount,
  QualityScoreBreakdown,
  Repository,
  ScheduledPost,
  SocialAnalytics,
  StitchBrief,
  TwoProportionEvaluation,
  UtmLink,
} from '../types/domain';
import type {
  AgentFilter,
  AgentService,
  AgentTaskFilter,
  AnalyticsQueryFilter,
  AnalyticsService,
  ApplyLearningUpdateInput,
  AssignAgentTaskInput,
  AttributionFilter,
  AttributionService,
  AusoServices,
  BrandService,
  CampaignListFilter,
  CampaignService,
  CheckDuplicatesInput,
  CommunityDiscussionFilter,
  CommunityService,
  ConcludeExperimentInput,
  ConfigureIntegrationInput,
  ConnectAccountInput,
  ContentIdeaFilter,
  ContentItemFilter,
  ContentService,
  ContentVariantFilter,
  CopyEvaluationResult,
  CreateCampaignInput,
  CreateContentIdeaInput,
  CreateCreativeBatchInput,
  CreateExperimentInput,
  CreateStitchBriefInput,
  CreateUtmLinkInput,
  CreativeAssetFilter,
  CreativeBatchFilter,
  CreativeRevisionComparison,
  CreativeService,
  DateRangeFilter,
  EvaluateAssetInput,
  ExperimentFilter,
  ExperimentService,
  GenerateStitchConceptsInput,
  GenerateVariationsInput,
  GitHubConnectInput,
  GitHubRepoEventsFilter,
  GitHubScanOptions,
  GitHubService,
  ImportStitchAssetInput,
  IntegrationFilter,
  IntegrationService,
  IntegrationTestResult,
  LearningRecordFilter,
  LearningService,
  MarkContributionPublishedInput,
  NotificationFilter,
  NotificationService,
  PrepareCommunityResponseInput,
  PublishedPostFilter,
  PublishingService,
  RecordObservationInput,
  RepositoryListFilter,
  RepositoryService,
  ScheduledPostFilter,
  SchedulePostInput,
  SendStitchRevisionInput,
  SettingsService,
  StitchBriefFilter,
  StitchService,
  TranslateOrAdaptInput,
  UpdateBrandIdentityInput,
  UpdateCampaignInput,
  UpdateProjectProfileInput,
  UpdatePublishingPolicyInput,
  UpdateSystemSettingsInput,
  WorkflowExecutionFilter,
  WorkflowService,
  WritingService,
} from '../types/services';
import {
  cloneData,
  createId,
  errorResponse,
  loadSafeSystemSettings,
  type MockStoreState,
  nowIso,
  okResponse,
  saveSafeSystemSettings,
} from './mockStore';

function withinDateRange(
  isoDate: string,
  range?: DateRangeFilter,
): boolean {
  if (!range) return true;
  const ts = Date.parse(isoDate);
  if (Number.isNaN(ts)) return true;
  if (range.startDate && ts < Date.parse(range.startDate)) return false;
  if (range.endDate && ts > Date.parse(range.endDate)) return false;
  return true;
}

function tokenize(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((t) => t.length > 2),
  );
}

function jaccardSimilarity(a: string, b: string): number {
  const setA = tokenize(a);
  const setB = tokenize(b);
  if (setA.size === 0 || setB.size === 0) return 0;
  let intersection = 0;
  for (const token of setA) {
    if (setB.has(token)) intersection += 1;
  }
  const union = setA.size + setB.size - intersection;
  return union === 0 ? 0 : Number((intersection / union).toFixed(2));
}

function buildSimulatedSvg(title: string, platform: Platform): string {
  const safeTitle = title.replace(/[<>&"']/g, '');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="800" height="450">
  <rect width="800" height="450" fill="#0f172a" rx="16"/>
  <rect x="28" y="28" width="744" height="394" fill="#111827" stroke="#334155" stroke-width="2" rx="12"/>
  <text x="56" y="88" fill="#38bdf8" font-family="monospace" font-size="16">AUSO STITCH PREVIEW // ${platform.toUpperCase()}</text>
  <text x="56" y="148" fill="#f8fafc" font-family="sans-serif" font-size="28" font-weight="700">${safeTitle.slice(0, 44)}</text>
  <rect x="56" y="188" width="688" height="140" fill="#020617" stroke="#1e293b" rx="8"/>
  <text x="80" y="236" fill="#94a3b8" font-family="monospace" font-size="15">$ auso generate --platform ${platform} --mode simulated</text>
  <text x="80" y="272" fill="#34d399" font-family="monospace" font-size="15">✓ Brand tokens &amp; technical spec verified</text>
  <text x="56" y="384" fill="#64748b" font-family="sans-serif" font-size="14">Phase 1 Simulated Visual Asset</text>
</svg>`;
}

function redactSensitiveText(text: string): string {
  return text
    .replace(/\b(ghp_[A-Za-z0-9_]+|sk-[A-Za-z0-9_-]+|xox[baprs]-[A-Za-z0-9-]+)\b/g, '[REDACTED_IN_PHASE_1]')
    .replace(/(token|api[_-]?key|secret|password|bearer)\s*[:=]\s*[^\s,;]+/gi, '$1=[REDACTED_IN_PHASE_1]');
}

function stripSensitiveKeys(
  config: Record<string, string | boolean | number>,
): Record<string, string | boolean | number> {
  const sanitized: Record<string, string | boolean | number> = {};
  for (const [k, v] of Object.entries(config)) {
    const lower = k.toLowerCase();
    const isSensitiveKey =
      lower.includes('token') ||
      lower.includes('secret') ||
      lower.includes('password') ||
      lower.includes('apikey') ||
      lower.includes('api_key') ||
      lower.includes('credential') ||
      lower.includes('private_key') ||
      lower.includes('privatekey') ||
      lower.includes('auth') ||
      lower.includes('bearer');
    const isSensitiveValue =
      typeof v === 'string' &&
      /^(ghp_|gho_|sk-|xox[baprs]-|Bearer\s+)/i.test(v.trim());
    if (isSensitiveKey || isSensitiveValue) {
      sanitized[k] = '[REDACTED_IN_PHASE_1]';
    } else {
      sanitized[k] = v;
    }
  }
  return sanitized;
}

const Z_ALPHA_95 = 1.959963984540054;
const Z_BETA_80 = 0.8416212335729143;

function erfApprox(x: number): number {
  const sign = x < 0 ? -1 : 1;
  const ax = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * ax);
  const y =
    1 -
    (((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t +
      0.254829592) *
      t) *
      Math.exp(-ax * ax);
  return sign * y;
}

function normalCdf(z: number): number {
  return 0.5 * (1 + erfApprox(z / Math.SQRT2));
}

export interface TwoProportionInput {
  n1: number;
  conversions1: number;
  n2: number;
  conversions2: number;
}

export function evaluateTwoProportionExperiment(
  input: TwoProportionInput,
): TwoProportionEvaluation {
  const n1 = Math.max(0, Math.floor(input.n1));
  const n2 = Math.max(0, Math.floor(input.n2));
  const c1 = Math.max(0, Math.min(n1, Math.floor(input.conversions1)));
  const c2 = Math.max(0, Math.min(n2, Math.floor(input.conversions2)));

  if (n1 === 0 || n2 === 0) {
    return {
      n1,
      n2,
      conversions1: c1,
      conversions2: c2,
      p1: 0,
      p2: 0,
      absoluteEffect: 0,
      relativeEffect: null,
      ci95Low: 0,
      ci95High: 0,
      zScore: 0,
      pValue: 1,
      mde: 1,
      power: 0,
      isStatisticallySignificant: false,
      inconclusiveReason: 'Insufficient sample size: both arms require observations.',
      provenance: 'demo',
    };
  }

  const p1 = c1 / n1;
  const p2 = c2 / n2;
  const absoluteEffect = p2 - p1;
  const relativeEffect = p1 > 0 ? (p2 - p1) / p1 : null;

  const seUnpooled = Math.sqrt((p1 * (1 - p1)) / n1 + (p2 * (1 - p2)) / n2);
  const ci95Low = absoluteEffect - Z_ALPHA_95 * seUnpooled;
  const ci95High = absoluteEffect + Z_ALPHA_95 * seUnpooled;

  const pPool = (c1 + c2) / (n1 + n2);
  const sePooled = Math.sqrt(pPool * (1 - pPool) * (1 / n1 + 1 / n2));
  const zScore = sePooled > 0 ? absoluteEffect / sePooled : 0;
  const pValue = sePooled > 0 ? Math.min(1, Math.max(0, 2 * (1 - normalCdf(Math.abs(zScore))))) : 1;

  const baseline = p1 > 0 ? p1 : pPool;
  const seBase = Math.sqrt(baseline * (1 - baseline) * (1 / n1 + 1 / n2));
  const mde = seBase > 0 ? Math.min(1, (Z_ALPHA_95 + Z_BETA_80) * seBase) : 1;

  const power =
    seUnpooled > 0 && Math.abs(absoluteEffect) > 0
      ? Math.min(
          1,
          Math.max(
            0,
            1 -
              normalCdf(Z_ALPHA_95 - Math.abs(absoluteEffect) / seUnpooled) +
              normalCdf(-Z_ALPHA_95 - Math.abs(absoluteEffect) / seUnpooled),
          ),
        )
      : 0;

  const minExpected = Math.min(
    n1 * pPool,
    n1 * (1 - pPool),
    n2 * pPool,
    n2 * (1 - pPool),
  );
  const hasSufficientSample = n1 >= 30 && n2 >= 30 && minExpected >= 5;
  const isStatisticallySignificant = hasSufficientSample && pValue < 0.05;

  let inconclusiveReason: string | null = null;
  if (!hasSufficientSample) {
    inconclusiveReason = `Insufficient sample size for reliable normal approximation (n1=${n1}, n2=${n2}, min expected cell=${minExpected.toFixed(1)} < 5).`;
  } else if (pValue >= 0.05) {
    inconclusiveReason = `Not statistically significant at alpha=0.05 (p=${pValue.toFixed(4)} >= 0.05).`;
  }

  return {
    n1,
    n2,
    conversions1: c1,
    conversions2: c2,
    p1: Number(p1.toFixed(6)),
    p2: Number(p2.toFixed(6)),
    absoluteEffect: Number(absoluteEffect.toFixed(6)),
    relativeEffect: relativeEffect !== null ? Number(relativeEffect.toFixed(6)) : null,
    ci95Low: Number(ci95Low.toFixed(6)),
    ci95High: Number(ci95High.toFixed(6)),
    zScore: Number(zScore.toFixed(4)),
    pValue: Number(pValue.toFixed(6)),
    mde: Number(mde.toFixed(6)),
    power: Number(power.toFixed(4)),
    isStatisticallySignificant,
    inconclusiveReason,
    provenance: 'demo',
  };
}

export function createMockServicesFromState(initialState: MockStoreState): AusoServices {
  const store: MockStoreState = cloneData(initialState);

  // Hydrate non-secret system settings from safe localStorage if available
  const savedSettings = loadSafeSystemSettings();
  if (savedSettings) {
    store.systemSettings = {
      ...store.systemSettings,
      ...savedSettings,
    };
  }

  // --------------------------------------------------------------------------
  // 1. GitHub Service
  // --------------------------------------------------------------------------
  const github: GitHubService = {
    async connect(input: GitHubConnectInput) {
      // Never persist input.accessToken anywhere; Phase 1 uses simulated demo connection.
      const timestamp = nowIso();
      store.githubConnection = {
        connected: true,
        username: input.username?.trim() || 'auso-demo-org',
        avatarUrl: store.githubConnection.avatarUrl,
        scopes: input.scopes?.length ? [...input.scopes] : ['repo:read', 'metadata:read'],
        rateLimitRemaining: 4980,
        lastSyncedAt: timestamp,
        provenance: 'demo',
      };
      return okResponse(store.githubConnection, 'demo');
    },

    async disconnect() {
      store.githubConnection = {
        connected: false,
        username: null,
        avatarUrl: null,
        scopes: [],
        rateLimitRemaining: null,
        lastSyncedAt: store.githubConnection.lastSyncedAt,
        provenance: 'demo',
      };
      return okResponse(store.githubConnection, 'demo');
    },

    async getConnectionStatus() {
      return okResponse(store.githubConnection, store.githubConnection.provenance);
    },

    async scanRepositories(options?: GitHubScanOptions) {
      if (options?.forceRefresh) {
        store.githubConnection.lastSyncedAt = nowIso();
      }
      const includePrivate = options?.includePrivate ?? true;
      const results = store.repositories.filter((repo) => {
        if (!includePrivate && repo.visibility === 'private') return false;
        if (options?.topics?.length) {
          const hasTopic = options.topics.some((t) => repo.topics.includes(t));
          if (!hasTopic) return false;
        }
        return true;
      });
      return okResponse(results, 'demo');
    },

    async getRepoEvents(filter?: GitHubRepoEventsFilter) {
      let events = store.projectEvents.filter((ev) => {
        if (filter?.repositoryId && ev.repositoryId !== filter.repositoryId) return false;
        if (filter?.types?.length && !filter.types.includes(ev.type)) return false;
        if (filter?.since && Date.parse(ev.occurredAt) < Date.parse(filter.since)) {
          return false;
        }
        return true;
      });
      events = [...events].sort(
        (a, b) => Date.parse(b.occurredAt) - Date.parse(a.occurredAt),
      );
      if (filter?.limit && filter.limit > 0) {
        events = events.slice(0, filter.limit);
      }
      return okResponse(events, 'demo');
    },
  };

  // --------------------------------------------------------------------------
  // 2. Repository & Project Intelligence Service
  // --------------------------------------------------------------------------
  const repositories: RepositoryService = {
    async list(filter?: RepositoryListFilter) {
      const search = filter?.search?.trim().toLowerCase();
      const results = store.repositories.filter((repo) => {
        if (filter?.promotionStatus && repo.promotionStatus !== filter.promotionStatus) {
          return false;
        }
        if (
          filter?.promotionEnabled !== undefined &&
          repo.promotionEnabled !== filter.promotionEnabled
        ) {
          return false;
        }
        if (filter?.excluded !== undefined && repo.excluded !== filter.excluded) {
          return false;
        }
        if (
          filter?.language &&
          repo.primaryLanguage?.toLowerCase() !== filter.language.toLowerCase()
        ) {
          return false;
        }
        if (search) {
          const haystack = `${repo.name} ${repo.fullName} ${repo.description} ${repo.topics.join(' ')}`.toLowerCase();
          if (!haystack.includes(search)) return false;
        }
        return true;
      });
      return okResponse(results, 'demo');
    },

    async getById(repositoryId: EntityId) {
      const found = store.repositories.find((r) => r.id === repositoryId) ?? null;
      return okResponse(found, found?.provenance ?? 'demo');
    },

    async getProfile(repositoryId: EntityId) {
      const found =
        store.projectProfiles.find((p) => p.repositoryId === repositoryId) ?? null;
      return okResponse(found, 'demo');
    },

    async updateProfile(repositoryId: EntityId, updates: UpdateProjectProfileInput) {
      const idx = store.projectProfiles.findIndex(
        (p) => p.repositoryId === repositoryId,
      );
      if (idx === -1) {
        const emptyProfile = store.projectProfiles[0];
        return errorResponse(
          emptyProfile,
          `ProjectProfile not found for repository ${repositoryId}`,
        );
      }
      const updated: ProjectProfile = {
        ...store.projectProfiles[idx],
        ...cloneData(updates),
        updatedAt: nowIso(),
      };
      store.projectProfiles[idx] = updated;
      return okResponse(updated, 'demo');
    },

    async togglePromotion(repositoryId: EntityId, enabled: boolean) {
      const idx = store.repositories.findIndex((r) => r.id === repositoryId);
      if (idx === -1) {
        return errorResponse(
          store.repositories[0],
          `Repository ${repositoryId} not found`,
        );
      }
      const repo = store.repositories[idx];
      const updated: Repository = {
        ...repo,
        promotionEnabled: enabled,
        promotionStatus: repo.excluded
          ? 'excluded'
          : enabled
            ? 'active'
            : 'paused',
        updatedAt: nowIso(),
      };
      store.repositories[idx] = updated;

      const profileIdx = store.projectProfiles.findIndex(
        (p) => p.repositoryId === repositoryId,
      );
      if (profileIdx !== -1) {
        store.projectProfiles[profileIdx].promotionSettings.enabled = enabled;
        store.projectProfiles[profileIdx].updatedAt = updated.updatedAt;
      }
      return okResponse(updated, 'demo');
    },

    async excludeRepository(repositoryId: EntityId, excluded: boolean) {
      const idx = store.repositories.findIndex((r) => r.id === repositoryId);
      if (idx === -1) {
        return errorResponse(
          store.repositories[0],
          `Repository ${repositoryId} not found`,
        );
      }
      const repo = store.repositories[idx];
      const updated: Repository = {
        ...repo,
        excluded,
        promotionEnabled: excluded ? false : repo.promotionEnabled,
        promotionStatus: excluded
          ? 'excluded'
          : repo.promotionEnabled
            ? 'active'
            : 'paused',
        updatedAt: nowIso(),
      };
      store.repositories[idx] = updated;
      return okResponse(updated, 'demo');
    },
  };

  // --------------------------------------------------------------------------
  // 3. Campaign Service
  // --------------------------------------------------------------------------
  const campaigns: CampaignService = {
    async list(filter?: CampaignListFilter) {
      const results = store.campaigns.filter((c) => {
        if (filter?.repositoryId && c.repositoryId !== filter.repositoryId) return false;
        if (filter?.status && c.status !== filter.status) return false;
        if (filter?.category && c.category !== filter.category) return false;
        if (filter?.origin && c.origin !== filter.origin) return false;
        if (filter?.platform && !c.targetPlatforms.includes(filter.platform)) {
          return false;
        }
        return true;
      });
      return okResponse(results, 'demo');
    },

    async getById(campaignId: EntityId) {
      const found = store.campaigns.find((c) => c.id === campaignId) ?? null;
      return okResponse(found, 'demo');
    },

    async create(input: CreateCampaignInput) {
      if (!input.repositoryId?.trim()) {
        return errorResponse(store.campaigns[0], 'repositoryId is required.');
      }
      const repoExists = store.repositories.some((r) => r.id === input.repositoryId);
      if (!repoExists) {
        return errorResponse(
          store.campaigns[0],
          `Repository ${input.repositoryId} not found`,
        );
      }
      if (!input.name?.trim() || !input.objective?.trim()) {
        return errorResponse(
          store.campaigns[0],
          'Campaign name and objective are required.',
        );
      }
      if (!input.targetPlatforms || input.targetPlatforms.length === 0) {
        return errorResponse(
          store.campaigns[0],
          'At least one target platform is required.',
        );
      }
      if (!Number.isFinite(input.budgetedPostCount) || input.budgetedPostCount < 1) {
        return errorResponse(
          store.campaigns[0],
          'budgetedPostCount must be at least 1.',
        );
      }
      if (!input.startDate || Number.isNaN(Date.parse(input.startDate))) {
        return errorResponse(
          store.campaigns[0],
          'Valid startDate ISO timestamp is required.',
        );
      }
      const timestamp = nowIso();
      const slug = input.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_|_$/g, '');
      const created: Campaign = {
        id: createId('camp'),
        repositoryId: input.repositoryId,
        name: input.name.trim(),
        objective: input.objective.trim(),
        category: input.category,
        origin: input.origin,
        triggerEventId: input.triggerEventId ?? null,
        targetPlatforms: [...input.targetPlatforms],
        audienceProfileIds: input.audienceProfileIds ? [...input.audienceProfileIds] : [],
        brandIdentityId: input.brandIdentityId ?? null,
        approvalPolicy: input.approvalPolicy,
        status: Date.parse(input.startDate) <= Date.now() ? 'active' : 'draft',
        startDate: input.startDate,
        endDate: input.endDate ?? null,
        budgetedPostCount: input.budgetedPostCount,
        publishedPostCount: 0,
        utmCampaign: input.utmCampaign || slug || createId('utm'),
        createdAt: timestamp,
        updatedAt: timestamp,
      };
      store.campaigns.unshift(created);
      const profileIdx = store.projectProfiles.findIndex(
        (p) => p.repositoryId === input.repositoryId,
      );
      if (profileIdx !== -1) {
        store.projectProfiles[profileIdx].campaignHistoryIds.unshift(created.id);
        store.projectProfiles[profileIdx].updatedAt = timestamp;
      }
      return okResponse(created, 'demo');
    },

    async update(campaignId: EntityId, updates: UpdateCampaignInput) {
      const idx = store.campaigns.findIndex((c) => c.id === campaignId);
      if (idx === -1) {
        return errorResponse(store.campaigns[0], `Campaign ${campaignId} not found`);
      }
      if (updates.name !== undefined && !updates.name.trim()) {
        return errorResponse(store.campaigns[idx], 'Campaign name cannot be empty.');
      }
      if (
        updates.budgetedPostCount !== undefined &&
        (!Number.isFinite(updates.budgetedPostCount) || updates.budgetedPostCount < 1)
      ) {
        return errorResponse(
          store.campaigns[idx],
          'budgetedPostCount must be at least 1.',
        );
      }
      const updated: Campaign = {
        ...store.campaigns[idx],
        ...cloneData(updates),
        updatedAt: nowIso(),
      };
      store.campaigns[idx] = updated;
      return okResponse(updated, 'demo');
    },

    async getTemplates(category?: CampaignCategory) {
      const results = category
        ? store.campaignTemplates.filter((t) => t.category === category)
        : store.campaignTemplates;
      return okResponse(results, 'demo');
    },
  };

  // --------------------------------------------------------------------------
  // 4. Content Pipeline Service
  // --------------------------------------------------------------------------
  const content: ContentService = {
    async listIdeas(filter?: ContentIdeaFilter) {
      const results = store.contentIdeas.filter((idea) => {
        if (filter?.repositoryId && idea.repositoryId !== filter.repositoryId) {
          return false;
        }
        if (filter?.campaignId && idea.campaignId !== filter.campaignId) return false;
        if (filter?.status && idea.status !== filter.status) return false;
        if (filter?.category && idea.category !== filter.category) return false;
        if (filter?.origin && idea.origin !== filter.origin) return false;
        return true;
      });
      return okResponse(results, 'demo');
    },

    async listItems(filter?: ContentItemFilter) {
      const results = store.contentItems.filter((item) => {
        if (filter?.repositoryId && item.repositoryId !== filter.repositoryId) {
          return false;
        }
        if (filter?.campaignId && item.campaignId !== filter.campaignId) return false;
        if (filter?.status && item.status !== filter.status) return false;
        if (filter?.platform && !item.targetPlatforms.includes(filter.platform)) {
          return false;
        }
        if (filter?.format && item.format !== filter.format) return false;
        if (
          filter?.requiresApproval !== undefined &&
          item.requiresApproval !== filter.requiresApproval
        ) {
          return false;
        }
        return true;
      });
      return okResponse(results, 'demo');
    },

    async createIdea(input: CreateContentIdeaInput) {
      if (!input.repositoryId?.trim()) {
        return errorResponse(store.contentIdeas[0], 'repositoryId is required.');
      }
      if (!store.repositories.some((r) => r.id === input.repositoryId)) {
        return errorResponse(
          store.contentIdeas[0],
          `Repository ${input.repositoryId} not found`,
        );
      }
      if (!input.title?.trim() || !input.angle?.trim() || !input.hookHypothesis?.trim()) {
        return errorResponse(
          store.contentIdeas[0],
          'title, angle, and hookHypothesis are required.',
        );
      }
      if (!input.targetPlatforms || input.targetPlatforms.length === 0) {
        return errorResponse(
          store.contentIdeas[0],
          'At least one target platform is required.',
        );
      }
      const dupCheck = await content.checkDuplicates({
        repositoryId: input.repositoryId,
        title: input.title,
        angle: input.angle,
      });
      const timestamp = nowIso();
      const novelty = Math.max(
        5,
        Math.round((1 - dupCheck.data.highestSimilarity) * 100),
      );
      const created: ContentIdea = {
        id: createId('idea'),
        repositoryId: input.repositoryId,
        campaignId: input.campaignId ?? null,
        title: input.title,
        angle: input.angle,
        hookHypothesis: input.hookHypothesis,
        category: input.category,
        origin: input.origin,
        targetPlatforms: [...input.targetPlatforms],
        sourceEventId: input.sourceEventId ?? null,
        sourceDiscussionId: input.sourceDiscussionId ?? null,
        noveltyScore: novelty,
        similarityWarning: dupCheck.data.isDuplicate
          ? dupCheck.data.reason
          : null,
        status: dupCheck.data.isDuplicate ? 'duplicate' : 'proposed',
        createdByAgent: input.createdByAgent ?? 'campaign_strategy',
        createdAt: timestamp,
        updatedAt: timestamp,
      };
      store.contentIdeas.unshift(created);
      return okResponse(created, 'demo');
    },

    async checkDuplicates(input: CheckDuplicatesInput) {
      const queryText = `${input.title} ${input.angle}`;
      let highestSimilarity = 0;
      const matchingContentIds: EntityId[] = [];

      for (const item of store.contentItems) {
        if (item.repositoryId !== input.repositoryId) continue;
        if (input.excludeContentId && item.id === input.excludeContentId) continue;
        const score = jaccardSimilarity(queryText, `${item.title} ${item.coreMessage}`);
        if (score > highestSimilarity) highestSimilarity = score;
        if (score >= 0.45) matchingContentIds.push(item.id);
      }

      for (const idea of store.contentIdeas) {
        if (idea.repositoryId !== input.repositoryId) continue;
        if (input.excludeContentId && idea.id === input.excludeContentId) continue;
        const score = jaccardSimilarity(queryText, `${idea.title} ${idea.angle}`);
        if (score > highestSimilarity) highestSimilarity = score;
        if (score >= 0.45) matchingContentIds.push(idea.id);
      }

      const isDuplicate = highestSimilarity >= 0.55;
      const result: DuplicateCheckResult = {
        isDuplicate,
        highestSimilarity,
        matchingContentIds,
        reason: isDuplicate
          ? `High angle overlap (${Math.round(highestSimilarity * 100)}%) with existing content.`
          : null,
      };
      return okResponse(result, 'estimated');
    },

    async getPipelineStats(repositoryId?: EntityId) {
      const items = repositoryId
        ? store.contentItems.filter((i) => i.repositoryId === repositoryId)
        : store.contentItems;
      const ideas = repositoryId
        ? store.contentIdeas.filter((i) => i.repositoryId === repositoryId)
        : store.contentIdeas;

      const byStatus: Record<PostStatus, number> = {
        idea: 0,
        researching: 0,
        draft: 0,
        generating: 0,
        revising: 0,
        quality_evaluation: 0,
        ready: 0,
        scheduled: 0,
        publishing: 0,
        published: 0,
        failed: 0,
        paused: 0,
      };

      for (const item of items) {
        byStatus[item.status] = (byStatus[item.status] ?? 0) + 1;
      }

      const stats: PipelineStats = {
        totalIdeas: ideas.length,
        byStatus,
        awaitingApprovalCount: items.filter(
          (i) => i.requiresApproval && !i.approvedAt,
        ).length,
        readyToScheduleCount: byStatus.ready,
        failedCount: byStatus.failed,
      };
      return okResponse(stats, 'demo');
    },
  };

  // --------------------------------------------------------------------------
  // 5. Creative Service
  // --------------------------------------------------------------------------
  const creative: CreativeService = {
    async listBatches(filter?: CreativeBatchFilter) {
      const results = store.creativeBatches.filter((b) => {
        if (filter?.repositoryId && b.repositoryId !== filter.repositoryId) return false;
        if (filter?.campaignId && b.campaignId !== filter.campaignId) return false;
        if (filter?.contentItemId && b.contentItemId !== filter.contentItemId) {
          return false;
        }
        return true;
      });
      return okResponse(results, 'demo');
    },

    async listAssets(filter?: CreativeAssetFilter) {
      const results = store.creativeAssets.filter((a) => {
        if (filter?.batchId && a.batchId !== filter.batchId) return false;
        if (filter?.repositoryId && a.repositoryId !== filter.repositoryId) return false;
        if (filter?.campaignId && a.campaignId !== filter.campaignId) return false;
        if (filter?.platform && a.targetPlatform !== filter.platform) return false;
        if (filter?.type && a.type !== filter.type) return false;
        if (filter?.status && a.status !== filter.status) return false;
        return true;
      });
      return okResponse(results, 'demo');
    },

    async getAssetRevisions(assetId: EntityId) {
      const revisions = store.creativeRevisions
        .filter((r) => r.assetId === assetId)
        .sort((a, b) => a.revisionNumber - b.revisionNumber);
      return okResponse(revisions, 'demo');
    },

    async createBatch(input: CreateCreativeBatchInput) {
      if (!input.repositoryId?.trim() || !input.campaignId?.trim()) {
        return errorResponse(
          store.creativeBatches[0],
          'repositoryId and campaignId are required.',
        );
      }
      if (!input.name?.trim() || !input.briefSummary?.trim()) {
        return errorResponse(
          store.creativeBatches[0],
          'Batch name and briefSummary are required.',
        );
      }
      if (!input.targetPlatforms || input.targetPlatforms.length === 0) {
        return errorResponse(
          store.creativeBatches[0],
          'At least one target platform is required.',
        );
      }
      const timestamp = nowIso();
      const batchId = createId('batch');
      const assetIds: EntityId[] = [];
      const count = Math.max(1, Math.min(input.requestedCount, 6));

      for (let i = 0; i < count; i += 1) {
        const platform = input.targetPlatforms[i % input.targetPlatforms.length] ?? 'x';
        const assetId = createId('asset');
        assetIds.push(assetId);
        const asset: CreativeAsset = {
          id: assetId,
          batchId,
          repositoryId: input.repositoryId,
          campaignId: input.campaignId,
          contentItemId: input.contentItemId ?? null,
          brandIdentityId: null,
          title: `${input.name} — Concept ${i + 1}`,
          type: 'social_card',
          targetPlatform: platform,
          aspectRatio: platform === 'instagram' ? '4:5' : '16:9',
          width: platform === 'instagram' ? 1080 : 1200,
          height: platform === 'instagram' ? 1350 : 675,
          imageUrl: null,
          svgContent: buildSimulatedSvg(`${input.name} #${i + 1}`, platform),
          promptUsed: input.briefSummary,
          sourceProvider: 'mock',
          currentRevisionNumber: 1,
          revisionIds: [],
          evaluationScores: {
            overall: 84,
            clarity: 86,
            technicalAccuracy: 88,
            brandAlignment: 85,
            platformFit: 82,
            hookStrength: 81,
            humanTone: 83,
          },
          status: 'in_review',
          createdAt: timestamp,
          updatedAt: timestamp,
        };
        store.creativeAssets.unshift(asset);
      }

      const batch: CreativeBatch = {
        id: batchId,
        repositoryId: input.repositoryId,
        campaignId: input.campaignId,
        contentItemId: input.contentItemId ?? null,
        name: input.name,
        briefSummary: input.briefSummary,
        targetPlatforms: [...input.targetPlatforms],
        assetIds,
        requestedCount: input.requestedCount,
        completedCount: assetIds.length,
        status: 'completed',
        createdByAgent: input.createdByAgent ?? 'creative_director',
        createdAt: timestamp,
        updatedAt: timestamp,
      };
      store.creativeBatches.unshift(batch);
      return okResponse(batch, 'demo');
    },

    async evaluateAsset(input: EvaluateAssetInput) {
      const idx = store.creativeAssets.findIndex((a) => a.id === input.assetId);
      const baseScore: QualityScoreBreakdown = {
        overall: 88,
        clarity: 90,
        technicalAccuracy: 91,
        brandAlignment: 87,
        platformFit: 86,
        hookStrength: 85,
        humanTone: 89,
      };
      if (idx === -1) {
        return errorResponse(baseScore, `CreativeAsset ${input.assetId} not found`);
      }
      store.creativeAssets[idx] = {
        ...store.creativeAssets[idx],
        evaluationScores: baseScore,
        updatedAt: nowIso(),
      };
      return okResponse(baseScore, 'estimated');
    },

    async compareRevisions(
      assetId: EntityId,
      fromRevisionId: EntityId,
      toRevisionId: EntityId,
    ) {
      const fromRev = store.creativeRevisions.find(
        (r) => r.assetId === assetId && r.id === fromRevisionId,
      );
      const toRev = store.creativeRevisions.find(
        (r) => r.assetId === assetId && r.id === toRevisionId,
      );
      if (!fromRev || !toRev) {
        const fallback = store.creativeRevisions[0];
        return errorResponse<CreativeRevisionComparison>(
          {
            assetId,
            fromRevision: fallback,
            toRevision: fallback,
            scoreDelta: 0,
            summaryOfChanges: [],
          },
          'One or both revisions were not found.',
        );
      }
      const comparison: CreativeRevisionComparison = {
        assetId,
        fromRevision: fromRev,
        toRevision: toRev,
        scoreDelta: Number(
          (toRev.evaluationScores.overall - fromRev.evaluationScores.overall).toFixed(1),
        ),
        summaryOfChanges: [...toRev.changesMade],
      };
      return okResponse(comparison, 'demo');
    },
  };

  // --------------------------------------------------------------------------
  // 6. Google Stitch Design Adapter Service
  // --------------------------------------------------------------------------
  const stitch: StitchService = {
    async getAdapterStatus() {
      store.stitchAdapterStatus = {
        ...store.stitchAdapterStatus,
        mode: 'mock_adapter',
        lastCheckedAt: nowIso(),
      };
      return okResponse(store.stitchAdapterStatus, 'demo');
    },

    async listBriefs(filter?: StitchBriefFilter) {
      const results = store.stitchBriefs.filter((b) => {
        if (filter?.repositoryId && b.repositoryId !== filter.repositoryId) return false;
        if (filter?.campaignId && b.campaignId !== filter.campaignId) return false;
        if (filter?.status && b.status !== filter.status) return false;
        return true;
      });
      return okResponse(results, 'demo');
    },

    async createBrief(input: CreateStitchBriefInput) {
      if (!input.repositoryId?.trim() || !input.campaignId?.trim()) {
        return errorResponse(
          store.stitchBriefs[0],
          'repositoryId and campaignId are required.',
        );
      }
      if (!input.title?.trim() || !input.creativeDirection?.trim()) {
        return errorResponse(
          store.stitchBriefs[0],
          'title and creativeDirection are required.',
        );
      }
      if (!input.targetPlatforms?.length || !input.assetTypes?.length) {
        return errorResponse(
          store.stitchBriefs[0],
          'targetPlatforms and assetTypes must be non-empty.',
        );
      }
      const timestamp = nowIso();
      const created: StitchBrief = {
        id: createId('stitch_brief'),
        repositoryId: input.repositoryId,
        campaignId: input.campaignId,
        contentItemId: input.contentItemId ?? null,
        brandIdentityId: input.brandIdentityId ?? null,
        title: input.title.trim(),
        creativeDirection: input.creativeDirection.trim(),
        targetPlatforms: [...input.targetPlatforms],
        assetTypes: [...input.assetTypes],
        status: 'submitted',
        createdAt: timestamp,
        updatedAt: timestamp,
      };
      store.stitchBriefs.unshift(created);
      store.integrationLogs.unshift({
        id: createId('ilog'),
        integrationId: 'int-stitch',
        provider: 'google_stitch',
        level: 'info',
        message: `[Simulated] Submitted Stitch brief "${created.title}"`,
        durationMs: 42,
        timestamp,
      });
      return okResponse(created, 'demo');
    },

    async generateConcepts(input: GenerateStitchConceptsInput) {
      const briefIdx = store.stitchBriefs.findIndex((b) => b.id === input.briefId);
      if (briefIdx === -1) {
        return errorResponse<CreativeAsset[]>(
          [],
          `StitchBrief ${input.briefId} not found`,
        );
      }
      const brief = store.stitchBriefs[briefIdx];
      const timestamp = nowIso();
      const batchId = createId('batch');
      const count = Math.max(1, Math.min(input.variantCount ?? 2, 4));
      const generated: CreativeAsset[] = [];

      for (let i = 0; i < count; i += 1) {
        const platform = brief.targetPlatforms[i % brief.targetPlatforms.length] ?? 'x';
        const assetType = brief.assetTypes[i % brief.assetTypes.length] ?? 'social_card';
        const asset: CreativeAsset = {
          id: createId('asset'),
          batchId,
          repositoryId: brief.repositoryId,
          campaignId: brief.campaignId,
          contentItemId: brief.contentItemId,
          brandIdentityId: brief.brandIdentityId,
          title: `${brief.title} — Stitch Concept ${i + 1}`,
          type: assetType,
          targetPlatform: platform,
          aspectRatio: platform === 'instagram' ? '4:5' : '16:9',
          width: platform === 'instagram' ? 1080 : 1200,
          height: platform === 'instagram' ? 1350 : 675,
          imageUrl: null,
          svgContent: buildSimulatedSvg(`${brief.title} v${i + 1}`, platform),
          promptUsed: brief.creativeDirection,
          sourceProvider: 'stitch',
          currentRevisionNumber: 1,
          revisionIds: [],
          evaluationScores: {
            overall: 87,
            clarity: 89,
            technicalAccuracy: 88,
            brandAlignment: 90,
            platformFit: 85,
            hookStrength: 84,
            humanTone: 86,
          },
          status: 'in_review',
          createdAt: timestamp,
          updatedAt: timestamp,
        };
        store.creativeAssets.unshift(asset);
        generated.push(asset);
      }

      store.stitchBriefs[briefIdx] = {
        ...brief,
        status: 'completed',
        updatedAt: timestamp,
      };
      store.integrationLogs.unshift({
        id: createId('ilog'),
        integrationId: 'int-stitch',
        provider: 'google_stitch',
        level: 'info',
        message: `[Simulated] Generated ${generated.length} Stitch concept(s) for brief "${brief.title}"`,
        durationMs: 310,
        timestamp,
      });
      return okResponse(generated, 'demo');
    },

    async importAsset(input: ImportStitchAssetInput) {
      const brief = store.stitchBriefs.find((b) => b.id === input.briefId);
      const timestamp = nowIso();
      const asset: CreativeAsset = {
        id: createId('asset'),
        batchId: input.batchId,
        repositoryId: brief?.repositoryId ?? store.repositories[0]?.id ?? 'repo_1',
        campaignId: brief?.campaignId ?? store.campaigns[0]?.id ?? 'camp_1',
        contentItemId: brief?.contentItemId ?? null,
        brandIdentityId: brief?.brandIdentityId ?? null,
        title: input.title,
        type: input.type,
        targetPlatform: input.targetPlatform,
        aspectRatio: input.targetPlatform === 'instagram' ? '4:5' : '16:9',
        width: input.targetPlatform === 'instagram' ? 1080 : 1200,
        height: input.targetPlatform === 'instagram' ? 1350 : 675,
        imageUrl: input.imageUrl ?? null,
        svgContent:
          input.svgContent ?? buildSimulatedSvg(input.title, input.targetPlatform),
        promptUsed: input.promptUsed,
        sourceProvider: 'stitch',
        currentRevisionNumber: 1,
        revisionIds: [],
        evaluationScores: null,
        status: 'draft',
        createdAt: timestamp,
        updatedAt: timestamp,
      };
      store.creativeAssets.unshift(asset);
      return okResponse(asset, 'demo');
    },

    async sendRevisionInstruction(input: SendStitchRevisionInput) {
      const assetIdx = store.creativeAssets.findIndex((a) => a.id === input.assetId);
      if (assetIdx === -1) {
        return errorResponse(
          store.creativeRevisions[0],
          `CreativeAsset ${input.assetId} not found`,
        );
      }
      const asset = store.creativeAssets[assetIdx];
      const nextRevNum = asset.currentRevisionNumber + 1;
      const timestamp = nowIso();
      const newSvg = buildSimulatedSvg(
        `${asset.title} (Rev ${nextRevNum})`,
        asset.targetPlatform,
      );
      const prevScore = asset.evaluationScores ?? {
        overall: 80,
        clarity: 80,
        technicalAccuracy: 82,
        brandAlignment: 80,
        platformFit: 79,
        hookStrength: 78,
        humanTone: 81,
      };
      const newScores: QualityScoreBreakdown = {
        overall: Math.min(99, prevScore.overall + 5),
        clarity: Math.min(99, prevScore.clarity + 6),
        technicalAccuracy: Math.min(99, prevScore.technicalAccuracy + 3),
        brandAlignment: Math.min(99, prevScore.brandAlignment + 5),
        platformFit: Math.min(99, prevScore.platformFit + 4),
        hookStrength: Math.min(99, prevScore.hookStrength + 5),
        humanTone: Math.min(99, prevScore.humanTone + 4),
      };

      const revision: CreativeRevision = {
        id: createId('crev'),
        assetId: asset.id,
        campaignId: asset.campaignId,
        revisionNumber: nextRevNum,
        previousImageUrl: asset.imageUrl,
        previousSvg: asset.svgContent,
        newImageUrl: asset.imageUrl,
        newSvg,
        changesMade: [input.instruction],
        reasonForChange: input.reasonForChange,
        evaluationScores: newScores,
        metadata: {
          provider: 'stitch',
          modelName: store.stitchAdapterStatus.activeModel,
          promptDelta: input.instruction,
          reviewerAgent: 'stitch_design',
          durationMs: 245,
        },
        createdAt: timestamp,
      };

      store.creativeRevisions.push(revision);
      store.creativeAssets[assetIdx] = {
        ...asset,
        svgContent: newSvg,
        currentRevisionNumber: nextRevNum,
        revisionIds: [...asset.revisionIds, revision.id],
        evaluationScores: newScores,
        status: 'in_review',
        updatedAt: timestamp,
      };
      store.integrationLogs.unshift({
        id: createId('ilog'),
        integrationId: 'int-stitch',
        provider: 'google_stitch',
        level: 'info',
        message: `[Simulated] Applied Stitch revision #${nextRevNum} to "${asset.title}"`,
        durationMs: 245,
        timestamp,
      });

      return okResponse(revision, 'demo');
    },

    async getLogs(limit = 25) {
      const logs = store.integrationLogs
        .filter((l) => l.provider === 'google_stitch')
        .slice(0, limit);
      return okResponse(logs, 'demo');
    },
  };

  // --------------------------------------------------------------------------
  // 7. Writing & Copy Evaluation Service
  // --------------------------------------------------------------------------
  const writing: WritingService = {
    async listVariants(filter?: ContentVariantFilter) {
      const results = store.contentVariants.filter((v) => {
        if (filter?.contentItemId && v.contentItemId !== filter.contentItemId) {
          return false;
        }
        if (filter?.platform && v.platform !== filter.platform) return false;
        if (filter?.status && v.status !== filter.status) return false;
        return true;
      });
      return okResponse(results, 'demo');
    },

    async listRevisions(variantId: EntityId) {
      const results = store.writingRevisions
        .filter((r) => r.variantId === variantId)
        .sort((a, b) => a.revisionNumber - b.revisionNumber);
      return okResponse(results, 'demo');
    },

    async generateVariations(input: GenerateVariationsInput) {
      const item = store.contentItems.find((i) => i.id === input.contentItemId);
      if (!item) {
        return errorResponse<ContentVariant[]>(
          [],
          `ContentItem ${input.contentItemId} not found`,
        );
      }
      const timestamp = nowIso();
      const countPerPlatform = Math.max(1, Math.min(input.countPerPlatform ?? 1, 3));
      const createdVariants: ContentVariant[] = [];

      for (const platform of input.platforms) {
        for (let i = 0; i < countPerPlatform; i += 1) {
          const bodyCopy = `${item.coreMessage}\n\n[${platform.toUpperCase()} simulated draft #${i + 1}${input.toneOverride ? ` • Tone: ${input.toneOverride}` : ''}]`;
          const variant: ContentVariant = {
            id: createId('var'),
            contentItemId: item.id,
            platform,
            headline: platform === 'reddit' || platform === 'linkedin' ? item.title : null,
            bodyCopy,
            hashtags: platform === 'x' || platform === 'instagram' ? ['#devtools', '#opensource'] : [],
            callToAction: 'Read the architecture notes on GitHub',
            utmUrl: null,
            characterCount: bodyCopy.length,
            selectedAssetIds: [],
            writingRevisionIds: [],
            qualityScore: {
              overall: 85,
              clarity: 87,
              technicalAccuracy: 89,
              brandAlignment: 86,
              platformFit: 84,
              hookStrength: 82,
              humanTone: 84,
            },
            factCheckStatus: 'verified',
            status: 'draft',
            createdAt: timestamp,
            updatedAt: timestamp,
          };
          store.contentVariants.unshift(variant);
          item.variantIds.push(variant.id);
          createdVariants.push(variant);
        }
      }

      return okResponse(createdVariants, 'demo');
    },

    async evaluateCopy(variantId: EntityId) {
      const idx = store.contentVariants.findIndex((v) => v.id === variantId);
      if (idx === -1) {
        return errorResponse<CopyEvaluationResult>(
          {
            variantId,
            qualityScore: {
              overall: 0,
              clarity: 0,
              technicalAccuracy: 0,
              brandAlignment: 0,
              platformFit: 0,
              hookStrength: 0,
              humanTone: 0,
            },
            factCheckStatus: 'pending',
            antiHypeFlags: [],
            suggestedImprovements: [],
          },
          `ContentVariant ${variantId} not found`,
        );
      }

      const variant = store.contentVariants[idx];
      const hypeTerms = ['revolutionary', 'game-changer', '10x', 'unprecedented', 'magic'];
      const lower = variant.bodyCopy.toLowerCase();
      const antiHypeFlags = hypeTerms.filter((term) => lower.includes(term));

      const penalty = antiHypeFlags.length * 8;
      const qualityScore: QualityScoreBreakdown = {
        overall: Math.max(50, 90 - penalty),
        clarity: 89,
        technicalAccuracy: 92,
        brandAlignment: Math.max(55, 90 - penalty),
        platformFit: 87,
        hookStrength: 85,
        humanTone: Math.max(55, 89 - penalty),
      };

      const factCheckStatus = antiHypeFlags.length > 0 ? 'flagged' : 'verified';
      store.contentVariants[idx] = {
        ...variant,
        qualityScore,
        factCheckStatus,
        updatedAt: nowIso(),
      };

      const result: CopyEvaluationResult = {
        variantId,
        qualityScore,
        factCheckStatus,
        antiHypeFlags: antiHypeFlags.map(
          (term) => `Avoid hype phrase "${term}" — replace with concrete metrics or behavior.`,
        ),
        suggestedImprovements:
          antiHypeFlags.length > 0
            ? ['Replace superlatives with verifiable benchmarks or code behavior.']
            : ['Copy passes anti-hype and technical clarity checks.'],
      };
      return okResponse(result, 'estimated');
    },

    async translateOrAdapt(input: TranslateOrAdaptInput) {
      const idx = store.contentVariants.findIndex((v) => v.id === input.variantId);
      if (idx === -1) {
        return errorResponse(
          store.contentVariants[0],
          `ContentVariant ${input.variantId} not found`,
        );
      }
      const source = store.contentVariants[idx];
      const targetPlatform = input.targetPlatform ?? source.platform;
      const adaptedBody = input.targetLanguage
        ? `[Adapted to ${input.targetLanguage}${input.preserveTechnicalTerms ? ' • technical terms preserved' : ''}]\n${source.bodyCopy}`
        : `[Adapted for ${targetPlatform}]\n${source.bodyCopy}`;
      const timestamp = nowIso();
      const adapted: ContentVariant = {
        ...source,
        id: createId('var'),
        platform: targetPlatform,
        bodyCopy: adaptedBody,
        characterCount: adaptedBody.length,
        status: 'draft',
        createdAt: timestamp,
        updatedAt: timestamp,
      };
      store.contentVariants.unshift(adapted);
      return okResponse(adapted, 'demo');
    },
  };

  // --------------------------------------------------------------------------
  // 8. Brand Identity Service
  // --------------------------------------------------------------------------
  const brand: BrandService = {
    async getMasterIdentity() {
      const master =
        store.brandIdentities.find((b) => b.scope === 'master') ??
        store.brandIdentities[0];
      return okResponse(master, 'demo');
    },

    async updateMasterIdentity(updates: UpdateBrandIdentityInput) {
      const idx = store.brandIdentities.findIndex((b) => b.scope === 'master');
      if (idx === -1) {
        return errorResponse(store.brandIdentities[0], 'Master brand identity not found');
      }
      const updated: BrandIdentity = {
        ...store.brandIdentities[idx],
        ...cloneData(updates),
        updatedAt: nowIso(),
      };
      store.brandIdentities[idx] = updated;
      return okResponse(updated, 'demo');
    },

    async listProjectIdentities(repositoryId?: EntityId) {
      const results = store.brandIdentities.filter((b) => {
        if (b.scope !== 'project') return false;
        if (repositoryId && b.repositoryId !== repositoryId) return false;
        return true;
      });
      return okResponse(results, 'demo');
    },

    async updateProjectIdentity(identityId: EntityId, updates: UpdateBrandIdentityInput) {
      const idx = store.brandIdentities.findIndex((b) => b.id === identityId);
      if (idx === -1) {
        return errorResponse(
          store.brandIdentities[0],
          `BrandIdentity ${identityId} not found`,
        );
      }
      const updated: BrandIdentity = {
        ...store.brandIdentities[idx],
        ...cloneData(updates),
        updatedAt: nowIso(),
      };
      store.brandIdentities[idx] = updated;
      return okResponse(updated, 'demo');
    },
  };

  // --------------------------------------------------------------------------
  // 9. Community Intelligence Service
  // --------------------------------------------------------------------------
  const community: CommunityService = {
    async listDiscussions(filter?: CommunityDiscussionFilter) {
      const results = store.communityDiscussions.filter((d) => {
        if (filter?.repositoryId && d.repositoryId !== filter.repositoryId) return false;
        if (filter?.platform && d.platform !== filter.platform) return false;
        if (filter?.status && d.status !== filter.status) return false;
        if (filter?.riskLevel && d.riskLevel !== filter.riskLevel) return false;
        return true;
      });
      return okResponse(results, 'demo');
    },

    async researchDiscussion(discussionId: EntityId) {
      const idx = store.communityDiscussions.findIndex((d) => d.id === discussionId);
      if (idx === -1) {
        return errorResponse(
          store.communityDiscussions[0],
          `CommunityDiscussion ${discussionId} not found`,
        );
      }
      const updated: CommunityDiscussion = {
        ...store.communityDiscussions[idx],
        status: 'researching',
        updatedAt: nowIso(),
      };
      store.communityDiscussions[idx] = updated;
      return okResponse(updated, 'demo');
    },

    async prepareResponse(input: PrepareCommunityResponseInput) {
      const idx = store.communityDiscussions.findIndex(
        (d) => d.id === input.discussionId,
      );
      if (idx === -1) {
        return errorResponse(
          store.communityDiscussions[0],
          `CommunityDiscussion ${input.discussionId} not found`,
        );
      }
      const discussion = store.communityDiscussions[idx];
      const repo = store.repositories.find((r) => r.id === discussion.repositoryId);
      const repoLink =
        input.includeRepositoryLink && repo ? `\n\nReference: ${repo.url}` : '';
      const toneNote = input.toneGuidance ? ` (${input.toneGuidance})` : '';
      const draftedResponse = `Here is a practical breakdown for "${discussion.threadTitle}"${toneNote}:\n\nWe ran into the same constraint when building ${repo?.name ?? 'this project'}. Sharing the exact pattern and trade-offs here in case it helps.${repoLink}`;

      const updated: CommunityDiscussion = {
        ...discussion,
        draftedResponse,
        status: 'ready_for_review',
        updatedAt: nowIso(),
      };
      store.communityDiscussions[idx] = updated;
      return okResponse(updated, 'demo');
    },

    async markContributionPublished(input: MarkContributionPublishedInput) {
      const idx = store.communityDiscussions.findIndex(
        (d) => d.id === input.discussionId,
      );
      if (idx === -1) {
        return errorResponse(
          store.communityDiscussions[0],
          `CommunityDiscussion ${input.discussionId} not found`,
        );
      }
      const timestamp = nowIso();
      const updated: CommunityDiscussion = {
        ...store.communityDiscussions[idx],
        draftedResponse:
          input.finalResponseText ?? store.communityDiscussions[idx].draftedResponse,
        threadUrl: input.publishedUrl ?? store.communityDiscussions[idx].threadUrl,
        status: 'published',
        publishedAt: timestamp,
        updatedAt: timestamp,
      };
      store.communityDiscussions[idx] = updated;
      return okResponse(updated, 'demo');
    },
  };

  // --------------------------------------------------------------------------
  // 10. Publishing & Policy Service
  // --------------------------------------------------------------------------
  const publishing: PublishingService = {
    async listAccounts(platform?: Platform) {
      const results = platform
        ? store.publishingAccounts.filter((a) => a.platform === platform)
        : store.publishingAccounts;
      return okResponse(results, 'demo');
    },

    async connectAccount(input: ConnectAccountInput) {
      if (!input.handle?.trim()) {
        return errorResponse(
          store.publishingAccounts[0],
          'Account handle is required.',
        );
      }
      const timestamp = nowIso();
      const handle = input.handle.trim();
      const existingIdx = store.publishingAccounts.findIndex(
        (a) => a.platform === input.platform && a.handle === handle,
      );
      if (existingIdx !== -1) {
        const updated: PublishingAccount = {
          ...store.publishingAccounts[existingIdx],
          displayName:
            input.displayName ?? store.publishingAccounts[existingIdx].displayName,
          // Phase 1 never claims a real external OAuth connection
          status: 'demo_mode',
          provenance: 'demo',
          lastSyncedAt: timestamp,
          updatedAt: timestamp,
        };
        store.publishingAccounts[existingIdx] = updated;
        return okResponse(updated, 'demo');
      }

      const created: PublishingAccount = {
        id: createId('acct'),
        platform: input.platform,
        handle: input.handle,
        displayName: input.displayName ?? input.handle,
        profileUrl: `https://example.invalid/${input.platform}/${input.handle.replace(/^@/, '')}`,
        avatarUrl: null,
        followerCount: 0,
        provenance: 'demo',
        status: 'demo_mode',
        scopes: ['publish:simulated'],
        lastSyncedAt: timestamp,
        createdAt: timestamp,
        updatedAt: timestamp,
      };
      store.publishingAccounts.push(created);
      return okResponse(created, 'demo');
    },

    async disconnectAccount(accountId: EntityId) {
      const idx = store.publishingAccounts.findIndex((a) => a.id === accountId);
      if (idx === -1) {
        return errorResponse(
          store.publishingAccounts[0],
          `PublishingAccount ${accountId} not found`,
        );
      }
      const updated: PublishingAccount = {
        ...store.publishingAccounts[idx],
        status: 'disconnected',
        updatedAt: nowIso(),
      };
      store.publishingAccounts[idx] = updated;
      return okResponse(updated, 'demo');
    },

    async listScheduledPosts(filter?: ScheduledPostFilter) {
      const results = store.scheduledPosts.filter((p) => {
        if (filter?.repositoryId && p.repositoryId !== filter.repositoryId) return false;
        if (filter?.campaignId && p.campaignId !== filter.campaignId) return false;
        if (filter?.platform && p.platform !== filter.platform) return false;
        if (filter?.status && p.status !== filter.status) return false;
        return true;
      });
      return okResponse(results, 'demo');
    },

    async listPublishedPosts(filter?: PublishedPostFilter) {
      let results = store.publishedPosts.filter((p) => {
        if (filter?.repositoryId && p.repositoryId !== filter.repositoryId) return false;
        if (filter?.campaignId && p.campaignId !== filter.campaignId) return false;
        if (filter?.platform && p.platform !== filter.platform) return false;
        if (!withinDateRange(p.publishedAt, filter)) return false;
        return true;
      });
      const offset = filter?.offset ?? 0;
      const limit = filter?.limit ?? results.length;
      results = results.slice(offset, offset + limit);
      return okResponse(results, 'demo');
    },

    async schedulePost(input: SchedulePostInput) {
      if (
        !input.repositoryId?.trim() ||
        !input.campaignId?.trim() ||
        !input.contentItemId?.trim() ||
        !input.variantId?.trim() ||
        !input.accountId?.trim()
      ) {
        return errorResponse(
          store.scheduledPosts[0],
          'repositoryId, campaignId, contentItemId, variantId, and accountId are required.',
        );
      }
      if (!input.scheduledFor || Number.isNaN(Date.parse(input.scheduledFor))) {
        return errorResponse(
          store.scheduledPosts[0],
          'Valid scheduledFor ISO timestamp is required.',
        );
      }
      const timestamp = nowIso();
      const policy = store.publishingPolicy;
      const requiresApprovalByPolicy =
        policy.mode === 'manual_selected_platforms'
          ? policy.selectedPlatforms.includes(input.platform)
          : policy.mode === 'manual_selected_campaigns'
            ? policy.selectedCampaignIds.includes(input.campaignId)
            : false;
      const approvalRequired =
        input.approvalRequired ?? requiresApprovalByPolicy;

      const created: ScheduledPost = {
        id: createId('sched'),
        repositoryId: input.repositoryId,
        campaignId: input.campaignId,
        contentItemId: input.contentItemId,
        variantId: input.variantId,
        accountId: input.accountId,
        platform: input.platform,
        scheduledFor: input.scheduledFor,
        timezone: input.timezone,
        approvalRequired,
        approved: !approvalRequired,
        approvedBy: approvalRequired ? null : 'autonomous_policy',
        retryCount: 0,
        maxRetries: 3,
        lastError: null,
        status: approvalRequired ? 'awaiting_approval' : 'scheduled',
        createdAt: timestamp,
        updatedAt: timestamp,
      };
      store.scheduledPosts.unshift(created);
      const itemIdx = store.contentItems.findIndex((i) => i.id === input.contentItemId);
      if (itemIdx !== -1 && store.contentItems[itemIdx].status === 'ready') {
        store.contentItems[itemIdx].status = 'scheduled';
        store.contentItems[itemIdx].updatedAt = timestamp;
      }
      return okResponse(created, 'demo');
    },

    async retryFailedPost(scheduledPostId: EntityId) {
      const idx = store.scheduledPosts.findIndex((p) => p.id === scheduledPostId);
      if (idx === -1) {
        return errorResponse(
          store.scheduledPosts[0],
          `ScheduledPost ${scheduledPostId} not found`,
        );
      }
      const post = store.scheduledPosts[idx];
      const updated: ScheduledPost = {
        ...post,
        retryCount: post.retryCount + 1,
        lastError: null,
        status: 'scheduled',
        updatedAt: nowIso(),
      };
      store.scheduledPosts[idx] = updated;
      return okResponse(updated, 'demo');
    },

    async getPolicy() {
      return okResponse(store.publishingPolicy, 'demo');
    },

    async updatePolicy(updates: UpdatePublishingPolicyInput) {
      store.publishingPolicy = {
        ...store.publishingPolicy,
        ...cloneData(updates),
        updatedAt: nowIso(),
      };
      return okResponse(store.publishingPolicy, 'demo');
    },
  };

  // --------------------------------------------------------------------------
  // 11. Analytics Service
  // --------------------------------------------------------------------------
  function filterSnapshots(filter?: AnalyticsQueryFilter): AnalyticsSnapshot[] {
    return store.analyticsSnapshots.filter((s) => {
      if (filter?.repositoryId && s.repositoryId !== filter.repositoryId) return false;
      if (filter?.campaignId && s.campaignId !== filter.campaignId) return false;
      if (filter?.platform && filter.platform !== 'all' && s.platform !== filter.platform) {
        return false;
      }
      if (!withinDateRange(s.capturedAt, filter)) return false;
      return true;
    });
  }

  const analytics: AnalyticsService = {
    async getOverviewMetrics(filter?: AnalyticsQueryFilter) {
      const snapshots = filterSnapshots(filter);
      const totalImpressions30d = snapshots.reduce((sum, s) => sum + s.impressions, 0);
      const totalEngagements = snapshots.reduce(
        (sum, s) => sum + s.likes + s.comments + s.shares + s.saves,
        0,
      );
      const avgEngagementRate =
        totalImpressions30d > 0
          ? Number(((totalEngagements / totalImpressions30d) * 100).toFixed(2))
          : 0;
      const attributedClicks30d = store.attributionRecords
        .filter((r) => {
          if (filter?.repositoryId && r.repositoryId !== filter.repositoryId) return false;
          if (filter?.campaignId && r.campaignId !== filter.campaignId) return false;
          if (filter?.platform && filter.platform !== 'all' && r.platform !== filter.platform) {
            return false;
          }
          return true;
        })
        .reduce((sum, r) => sum + r.clicks, 0);

      const overview: OverviewMetrics = {
        activeRepositories: store.repositories.filter(
          (r) => r.promotionEnabled && !r.excluded,
        ).length,
        activeCampaigns: store.campaigns.filter((c) => c.status === 'active').length,
        scheduledPosts: store.scheduledPosts.filter(
          (p) => p.status === 'scheduled' || p.status === 'awaiting_approval',
        ).length,
        publishedPosts30d: store.publishedPosts.length,
        totalImpressions30d,
        avgEngagementRate,
        attributedClicks30d,
        pendingApprovals:
          store.scheduledPosts.filter((p) => p.status === 'awaiting_approval').length +
          store.contentItems.filter((i) => i.requiresApproval && !i.approvedAt).length,
        provenance: 'demo',
        capturedAt: nowIso(),
      };
      return okResponse(overview, 'demo');
    },

    async getSocialAnalytics(filter?: AnalyticsQueryFilter) {
      const snapshots = filterSnapshots(filter);
      const impressions = snapshots.reduce((sum, s) => sum + s.impressions, 0);
      const engagements = snapshots.reduce(
        (sum, s) => sum + s.likes + s.comments + s.shares + s.saves,
        0,
      );
      const clicks = snapshots.reduce((sum, s) => sum + s.clicks, 0);
      const engagementRate =
        impressions > 0 ? Number(((engagements / impressions) * 100).toFixed(2)) : 0;

      const social: SocialAnalytics = {
        platform: filter?.platform ?? 'all',
        impressions,
        engagements,
        clicks,
        engagementRate,
        snapshots,
        provenance: 'demo',
      };
      return okResponse(social, 'demo');
    },

    async getGitHubAnalytics(
      repositoryId: EntityId | 'all' = 'all',
      range?: DateRangeFilter,
    ) {
      const repos =
        repositoryId === 'all'
          ? store.repositories
          : store.repositories.filter((r) => r.id === repositoryId);
      const snapshots = store.analyticsSnapshots.filter((s) => {
        if (repositoryId !== 'all' && s.repositoryId !== repositoryId) return false;
        if (!withinDateRange(s.capturedAt, range)) return false;
        return true;
      });
      const data: GitHubAnalytics = {
        repositoryId,
        totalStars: repos.reduce((sum, r) => sum + r.stars, 0),
        starsDelta30d: snapshots.reduce((sum, s) => sum + s.starsDelta, 0),
        totalForks: repos.reduce((sum, r) => sum + r.forks, 0),
        forksDelta30d: snapshots.reduce((sum, s) => sum + s.forksDelta, 0),
        referralVisits30d: snapshots.reduce((sum, s) => sum + s.githubVisits, 0),
        provenance: 'estimated',
      };
      return okResponse(data, 'estimated');
    },

    async compareByDimension(
      dimension: DimensionComparison['dimension'],
      filter?: AnalyticsQueryFilter,
    ) {
      const snapshots = filterSnapshots(filter);
      const buckets = new Map<
        string,
        {
          key: string;
          label: string;
          postsCount: number;
          impressions: number;
          engagements: number;
          clicks: number;
          provenance: MetricProvenance;
        }
      >();

      for (const snap of snapshots) {
        let key = 'unknown';
        let label = 'Unknown';
        if (dimension === 'platform') {
          key = snap.platform;
          label = snap.platform.toUpperCase();
        } else if (dimension === 'repository') {
          key = snap.repositoryId ?? 'none';
          label =
            store.repositories.find((r) => r.id === snap.repositoryId)?.name ??
            'Unassigned';
        } else if (dimension === 'category') {
          const camp = store.campaigns.find((c) => c.id === snap.campaignId);
          key = camp?.category ?? 'evergreen';
          label = key.replace(/_/g, ' ');
        } else {
          const camp = store.campaigns.find((c) => c.id === snap.campaignId);
          key = camp?.origin ?? 'event_driven';
          label = key.replace(/_/g, ' ');
        }

        const existing = buckets.get(key) ?? {
          key,
          label,
          postsCount: 0,
          impressions: 0,
          engagements: 0,
          clicks: 0,
          provenance: snap.provenance,
        };
        existing.postsCount += 1;
        existing.impressions += snap.impressions;
        existing.engagements += snap.likes + snap.comments + snap.shares + snap.saves;
        existing.clicks += snap.clicks;
        buckets.set(key, existing);
      }

      const rows = Array.from(buckets.values()).map((b) => ({
        ...b,
        engagementRate:
          b.impressions > 0
            ? Number(((b.engagements / b.impressions) * 100).toFixed(2))
            : 0,
      }));

      const comparison: DimensionComparison = { dimension, rows };
      return okResponse(comparison, 'demo');
    },

    async listSnapshots(filter?: AnalyticsQueryFilter) {
      return okResponse(filterSnapshots(filter), 'demo');
    },
  };

  // --------------------------------------------------------------------------
  // 12. Attribution Service
  // --------------------------------------------------------------------------
  const attribution: AttributionService = {
    async listRecords(filter?: AttributionFilter) {
      const results = store.attributionRecords.filter((r) => {
        if (filter?.repositoryId && r.repositoryId !== filter.repositoryId) return false;
        if (filter?.campaignId && r.campaignId !== filter.campaignId) return false;
        if (filter?.platform && r.platform !== filter.platform) return false;
        if (!withinDateRange(r.recordedAt, filter)) return false;
        return true;
      });
      return okResponse(results, 'estimated');
    },

    async createUtmLink(input: CreateUtmLinkInput) {
      if (!input.repositoryId?.trim() || !input.campaignId?.trim()) {
        return errorResponse(
          store.utmLinks[0],
          'repositoryId and campaignId are required.',
        );
      }
      if (!input.baseUrl?.trim() || !input.utmContent?.trim()) {
        return errorResponse(
          store.utmLinks[0],
          'baseUrl and utmContent are required.',
        );
      }
      const campaign = store.campaigns.find((c) => c.id === input.campaignId);
      const utmSource = input.utmSource ?? input.platform;
      const utmMedium = input.utmMedium ?? 'social';
      const utmCampaign = input.utmCampaign ?? campaign?.utmCampaign ?? input.campaignId;
      const separator = input.baseUrl.includes('?') ? '&' : '?';
      const params = new URLSearchParams({
        utm_source: utmSource,
        utm_medium: utmMedium,
        utm_campaign: utmCampaign,
        utm_content: input.utmContent,
      });
      const link: UtmLink = {
        id: createId('utm'),
        repositoryId: input.repositoryId,
        campaignId: input.campaignId,
        platform: input.platform,
        baseUrl: input.baseUrl,
        fullUrl: `${input.baseUrl}${separator}${params.toString()}`,
        utmSource,
        utmMedium,
        utmCampaign,
        utmContent: input.utmContent,
        createdAt: nowIso(),
      };
      store.utmLinks.unshift(link);
      return okResponse(link, 'demo');
    },

    async getAttributionSummary(filter?: AttributionFilter) {
      const records = store.attributionRecords.filter((r) => {
        if (filter?.repositoryId && r.repositoryId !== filter.repositoryId) return false;
        if (filter?.campaignId && r.campaignId !== filter.campaignId) return false;
        if (filter?.platform && r.platform !== filter.platform) return false;
        if (!withinDateRange(r.recordedAt, filter)) return false;
        return true;
      });

      const platformClicks = new Map<Platform, number>();
      const campaignClicks = new Map<EntityId, number>();
      let directAttributedVisits = 0;
      let inferredAttributedVisits = 0;
      let unavailableCount = 0;
      let totalTrackedClicks = 0;

      for (const r of records) {
        totalTrackedClicks += r.clicks;
        if (r.attributionMethod === 'direct') {
          directAttributedVisits += r.githubReferrals;
        } else if (r.attributionMethod === 'inferred') {
          inferredAttributedVisits += r.githubReferrals;
        } else {
          unavailableCount += 1;
        }
        platformClicks.set(r.platform, (platformClicks.get(r.platform) ?? 0) + r.clicks);
        campaignClicks.set(
          r.campaignId,
          (campaignClicks.get(r.campaignId) ?? 0) + r.clicks,
        );
      }

      const topPlatformEntry = Array.from(platformClicks.entries()).sort(
        (a, b) => b[1] - a[1],
      )[0];
      const topCampaignEntry = Array.from(campaignClicks.entries()).sort(
        (a, b) => b[1] - a[1],
      )[0];

      const summary: AttributionSummary = {
        totalTrackedClicks,
        directAttributedVisits,
        inferredAttributedVisits,
        unavailableCount,
        topConvertingPlatform: topPlatformEntry?.[0] ?? null,
        topConvertingCampaignId: topCampaignEntry?.[0] ?? null,
        provenance: 'estimated',
      };
      return okResponse(summary, 'estimated');
    },
  };

  // --------------------------------------------------------------------------
  // 13. Experimentation Service
  // --------------------------------------------------------------------------
  function getArmTotals(experiment: Experiment, armId: EntityId): { impressions: number; conversions: number } {
    const results = store.experimentResults.filter(
      (r) => r.experimentId === experiment.id && r.armId === armId,
    );
    if (results.length === 0) {
      const arm = experiment.arms.find((a) => a.id === armId);
      return { impressions: arm?.sampleSize ?? 0, conversions: 0 };
    }
    const impressions = results.reduce((sum, r) => sum + r.impressions, 0);
    const conversions =
      experiment.primaryMetric === 'engagement_rate'
        ? results.reduce((sum, r) => sum + r.engagements, 0)
        : results.reduce((sum, r) => sum + r.clicks, 0);
    return { impressions, conversions };
  }

  function computeExperimentEvaluation(experiment: Experiment) {
    const arm1 = experiment.arms[0];
    const arm2 = experiment.arms[1];
    if (!arm1 || !arm2) {
      return evaluateTwoProportionExperiment({
        n1: 0,
        conversions1: 0,
        n2: 0,
        conversions2: 0,
      });
    }
    const t1 = getArmTotals(experiment, arm1.id);
    const t2 = getArmTotals(experiment, arm2.id);
    return evaluateTwoProportionExperiment({
      n1: t1.impressions,
      conversions1: t1.conversions,
      n2: t2.impressions,
      conversions2: t2.conversions,
    });
  }

  const experiments: ExperimentService = {
    async list(filter?: ExperimentFilter) {
      const results = store.experiments
        .filter((e) => {
          if (filter?.repositoryId && e.repositoryId !== filter.repositoryId) return false;
          if (filter?.campaignId && e.campaignId !== filter.campaignId) return false;
          if (filter?.status && e.status !== filter.status) return false;
          return true;
        })
        .map((e) => ({
          ...e,
          provenance: 'demo' as const,
          evaluation: computeExperimentEvaluation(e),
        }));
      return okResponse(results, 'demo');
    },

    async getById(experimentId: EntityId) {
      const found = store.experiments.find((e) => e.id === experimentId) ?? null;
      if (!found) {
        return okResponse(null, 'demo');
      }
      return okResponse(
        {
          ...found,
          provenance: 'demo' as const,
          evaluation: computeExperimentEvaluation(found),
        },
        'demo',
      );
    },

    async getResults(experimentId: EntityId) {
      if (!experimentId?.trim()) {
        return errorResponse<ExperimentResult[]>([], 'experimentId is required.');
      }
      const results = store.experimentResults.filter(
        (r) => r.experimentId === experimentId,
      );
      return okResponse(results, 'demo');
    },

    async evaluate(experimentId: EntityId) {
      const found = store.experiments.find((e) => e.id === experimentId);
      if (!found) {
        return errorResponse(null, `Experiment ${experimentId} not found`);
      }
      return okResponse(computeExperimentEvaluation(found), 'demo');
    },

    async create(input: CreateExperimentInput) {
      if (!input.repositoryId?.trim() || !input.campaignId?.trim()) {
        return errorResponse(
          store.experiments[0],
          'repositoryId and campaignId are required.',
        );
      }
      if (!input.name?.trim() || !input.hypothesis?.trim()) {
        return errorResponse(
          store.experiments[0],
          'Experiment name and falsifiable hypothesis are required.',
        );
      }
      if (!input.arms || input.arms.length < 2) {
        return errorResponse(
          store.experiments[0],
          'At least two experiment arms (control and variant) are required.',
        );
      }
      if (input.arms.some((a) => !a.label?.trim())) {
        return errorResponse(
          store.experiments[0],
          'Each experiment arm must have a non-empty label.',
        );
      }
      const timestamp = nowIso();
      const created: Experiment = {
        id: createId('exp'),
        repositoryId: input.repositoryId,
        campaignId: input.campaignId,
        name: input.name.trim(),
        hypothesis: input.hypothesis.trim(),
        variableTested: input.variableTested,
        primaryMetric: input.primaryMetric,
        arms: input.arms.map((arm) => ({
          id: createId('arm'),
          label: arm.label.trim(),
          description: arm.description.trim(),
          contentVariantId: arm.contentVariantId ?? null,
          sampleSize: 0,
        })),
        winningArmId: null,
        confidenceLevel: 0,
        provenance: 'demo',
        status: 'running',
        startedAt: timestamp,
        endedAt: null,
        createdAt: timestamp,
        updatedAt: timestamp,
      };
      created.evaluation = computeExperimentEvaluation(created);
      store.experiments.unshift(created);
      return okResponse(created, 'demo');
    },

    async recordObservation(input: RecordObservationInput) {
      const expIdx = store.experiments.findIndex((e) => e.id === input.experimentId);
      if (expIdx === -1) {
        return errorResponse(
          store.experimentResults[0],
          `Experiment ${input.experimentId} not found`,
        );
      }
      const exp = store.experiments[expIdx];
      const arm = exp.arms.find((a) => a.id === input.armId);
      if (!arm) {
        return errorResponse(
          store.experimentResults[0],
          `Arm ${input.armId} not found in experiment ${input.experimentId}`,
        );
      }
      if (!Number.isFinite(input.impressions) || input.impressions <= 0) {
        return errorResponse(
          store.experimentResults[0],
          'impressions must be greater than 0.',
        );
      }
      if (
        !Number.isFinite(input.engagements) ||
        input.engagements < 0 ||
        !Number.isFinite(input.clicks) ||
        input.clicks < 0 ||
        input.clicks > input.impressions
      ) {
        return errorResponse(
          store.experimentResults[0],
          'engagements and clicks must be non-negative, and clicks cannot exceed impressions.',
        );
      }

      arm.sampleSize += input.impressions;
      const timestamp = nowIso();
      const conversionRate = Number(((input.clicks / input.impressions) * 100).toFixed(2));
      const result: ExperimentResult = {
        id: createId('expres'),
        experimentId: input.experimentId,
        armId: input.armId,
        impressions: input.impressions,
        engagements: input.engagements,
        clicks: input.clicks,
        conversionRate,
        upliftPercent: 0,
        isWinner: false,
        statisticalSignificance: 0,
        provenance: 'demo',
        status: 'preliminary',
        evaluatedAt: timestamp,
        createdAt: timestamp,
        updatedAt: timestamp,
      };
      store.experimentResults.push(result);

      const evaluation = computeExperimentEvaluation(exp);
      const isInsufficient =
        evaluation.inconclusiveReason?.startsWith('Insufficient') ?? false;
      result.statisticalSignificance = Number((1 - evaluation.pValue).toFixed(4));
      result.upliftPercent =
        evaluation.relativeEffect !== null
          ? Number((evaluation.relativeEffect * 100).toFixed(1))
          : 0;
      result.evaluation = evaluation;
      result.inconclusiveReason = evaluation.inconclusiveReason;
      result.status = evaluation.isStatisticallySignificant
        ? 'conclusive'
        : isInsufficient
          ? 'inconclusive'
          : 'preliminary';

      exp.confidenceLevel = Number((1 - evaluation.pValue).toFixed(4));
      exp.evaluation = evaluation;
      exp.provenance = 'demo';
      if (exp.status !== 'concluded' && exp.status !== 'cancelled') {
        exp.status = isInsufficient ? 'insufficient_data' : 'running';
      }
      exp.updatedAt = timestamp;

      return okResponse(result, 'demo');
    },

    async concludeExperiment(input: ConcludeExperimentInput) {
      const idx = store.experiments.findIndex((e) => e.id === input.experimentId);
      if (idx === -1) {
        return errorResponse(
          store.experiments[0],
          `Experiment ${input.experimentId} not found`,
        );
      }
      const exp = store.experiments[idx];
      const evaluation = computeExperimentEvaluation(exp);
      const timestamp = nowIso();
      const isInsufficient =
        evaluation.inconclusiveReason?.startsWith('Insufficient') ?? false;

      if (!evaluation.isStatisticallySignificant) {
        const updated: Experiment = {
          ...exp,
          winningArmId: null,
          confidenceLevel: Number((1 - evaluation.pValue).toFixed(4)),
          evaluation,
          provenance: 'demo',
          status: isInsufficient ? 'insufficient_data' : 'running',
          endedAt: null,
          updatedAt: timestamp,
        };
        store.experiments[idx] = updated;
        return errorResponse(
          updated,
          evaluation.inconclusiveReason ??
            'Cannot declare a winner: experiment has not reached statistical significance (p < 0.05).',
          'demo',
        );
      }

      const inferredWinnerId =
        evaluation.absoluteEffect >= 0 ? exp.arms[1]?.id ?? null : exp.arms[0]?.id ?? null;
      const winningArmId = input.winningArmId ?? inferredWinnerId;
      if (winningArmId && !exp.arms.some((a) => a.id === winningArmId)) {
        return errorResponse(
          exp,
          `Winning arm ${winningArmId} does not belong to experiment ${exp.id}`,
          'demo',
        );
      }

      const updated: Experiment = {
        ...exp,
        winningArmId,
        confidenceLevel: Number((1 - evaluation.pValue).toFixed(4)),
        evaluation,
        provenance: 'demo',
        status: 'concluded',
        endedAt: timestamp,
        updatedAt: timestamp,
      };
      store.experiments[idx] = updated;
      return okResponse(updated, 'demo');
    },
  };

  // --------------------------------------------------------------------------
  // 14. Multi-Agent Service
  // --------------------------------------------------------------------------
  const agents: AgentService = {
    async listAgents(filter?: AgentFilter) {
      const results = store.agents.filter((a) => {
        if (filter?.role && a.role !== filter.role) return false;
        if (filter?.status && a.status !== filter.status) return false;
        return true;
      });
      return okResponse(results, 'demo');
    },

    async getAgent(agentId: EntityId) {
      const found = store.agents.find((a) => a.id === agentId) ?? null;
      return okResponse(found, 'demo');
    },

    async listTasks(filter?: AgentTaskFilter) {
      const results = store.agentTasks.filter((t) => {
        if (filter?.agentId && t.agentId !== filter.agentId) return false;
        if (filter?.agentRole && t.agentRole !== filter.agentRole) return false;
        if (
          filter?.workflowExecutionId &&
          t.workflowExecutionId !== filter.workflowExecutionId
        ) {
          return false;
        }
        if (filter?.status && t.status !== filter.status) return false;
        return true;
      });
      return okResponse(results, 'demo');
    },

    async assignTask(input: AssignAgentTaskInput) {
      const agent = store.agents.find((a) => a.id === input.agentId);
      if (!agent) {
        return errorResponse(
          store.agentTasks[0],
          `Agent ${input.agentId} not found`,
        );
      }
      if (!input.title?.trim() || !input.inputSummary?.trim()) {
        return errorResponse(
          store.agentTasks[0],
          'Task title and inputSummary are required.',
        );
      }
      const timestamp = nowIso();
      const task: AgentTask = {
        id: createId('task'),
        agentId: input.agentId,
        agentRole: agent.role,
        workflowExecutionId: input.workflowExecutionId ?? null,
        repositoryId: input.repositoryId ?? null,
        campaignId: input.campaignId ?? null,
        title: input.title.trim(),
        inputSummary: input.inputSummary.trim(),
        outputSummary: null,
        priority: input.priority ?? 'normal',
        status: 'queued',
        errorMessage: null,
        startedAt: null,
        completedAt: null,
        createdAt: timestamp,
        updatedAt: timestamp,
      };
      store.agentTasks.unshift(task);
      return okResponse(task, 'demo');
    },

    async updatePermissions(agentId: EntityId, permissions) {
      const idx = store.agents.findIndex((a) => a.id === agentId);
      if (idx === -1) {
        return errorResponse(store.agents[0], `Agent ${agentId} not found`);
      }
      const updated: Agent = {
        ...store.agents[idx],
        permissions: {
          ...store.agents[idx].permissions,
          ...permissions,
        },
        updatedAt: nowIso(),
      };
      store.agents[idx] = updated;
      return okResponse(updated, 'demo');
    },
  };

  // --------------------------------------------------------------------------
  // 15. Workflow Execution Service
  // --------------------------------------------------------------------------
  const workflows: WorkflowService = {
    async listExecutions(filter?: WorkflowExecutionFilter) {
      const results = store.workflowExecutions.filter((w) => {
        if (filter?.repositoryId && w.repositoryId !== filter.repositoryId) return false;
        if (filter?.campaignId && w.campaignId !== filter.campaignId) return false;
        if (filter?.status && w.status !== filter.status) return false;
        if (filter?.triggerType && w.triggerType !== filter.triggerType) return false;
        return true;
      });
      return okResponse(results, 'demo');
    },

    async getExecution(executionId: EntityId) {
      const found =
        store.workflowExecutions.find((w) => w.id === executionId) ?? null;
      return okResponse(found, 'demo');
    },
  };

  // --------------------------------------------------------------------------
  // 16. Integration Service
  // --------------------------------------------------------------------------
  const integrations: IntegrationService = {
    async listIntegrations(filter?: IntegrationFilter) {
      const results = store.integrations.filter((i) => {
        if (filter?.provider && i.provider !== filter.provider) return false;
        if (filter?.category && i.category !== filter.category) return false;
        if (filter?.status && i.status !== filter.status) return false;
        return true;
      });
      return okResponse(results, 'demo');
    },

    async configureIntegration(input: ConfigureIntegrationInput) {
      const idx = store.integrations.findIndex((i) => i.id === input.integrationId);
      if (idx === -1) {
        return errorResponse(
          store.integrations[0],
          `Integration ${input.integrationId} not found`,
        );
      }
      const timestamp = nowIso();
      // Phase 1 truth: integrations are always simulated and never falsely marked live 'connected'.
      const updated: Integration = {
        ...store.integrations[idx],
        endpointUrl:
          input.endpointUrl !== undefined
            ? input.endpointUrl
            : store.integrations[idx].endpointUrl,
        configSummary: stripSensitiveKeys(input.configSummary),
        isConfigured: true,
        isSimulated: true,
        status: 'simulated',
        lastError: null,
        updatedAt: timestamp,
      };
      store.integrations[idx] = updated;
      store.integrationLogs.unshift({
        id: createId('ilog'),
        integrationId: updated.id,
        provider: updated.provider,
        level: 'info',
        message: redactSensitiveText(
          `[Simulated] Updated configuration for ${updated.displayName} (secrets redacted, not persisted)`,
        ),
        durationMs: 18,
        timestamp,
      });
      return okResponse(updated, 'demo');
    },

    async testConnection(integrationId: EntityId) {
      const idx = store.integrations.findIndex((i) => i.id === integrationId);
      const timestamp = nowIso();
      if (idx === -1) {
        return errorResponse<IntegrationTestResult>(
          {
            integrationId,
            provider: 'github',
            success: false,
            latencyMs: null,
            message: `Integration ${integrationId} not found`,
            checkedAt: timestamp,
          },
          `Integration ${integrationId} not found`,
        );
      }
      const integration = store.integrations[idx];
      store.integrations[idx] = {
        ...integration,
        lastTestedAt: timestamp,
        updatedAt: timestamp,
      };
      const isDegradedOrError =
        integration.status === 'degraded' || integration.status === 'error';
      const isDisconnected =
        !integration.isConfigured ||
        integration.status === 'disconnected' ||
        integration.status === 'not_configured';
      const success = !isDegradedOrError && !isDisconnected;
      const message = isDisconnected
        ? `Simulated check failed: ${integration.displayName} is not configured (Phase 1 mock adapter).`
        : isDegradedOrError
          ? `Simulated check reported ${integration.status}: ${integration.lastError ?? 'Adapter degraded'} (Phase 1 mock adapter).`
          : `Simulated check passed for ${integration.displayName} (Phase 1 mock adapter — no external network call made).`;
      const result: IntegrationTestResult = {
        integrationId,
        provider: integration.provider,
        success,
        latencyMs: success ? 38 : null,
        message: redactSensitiveText(message),
        checkedAt: timestamp,
      };
      store.integrationLogs.unshift({
        id: createId('ilog'),
        integrationId,
        provider: integration.provider,
        level: success ? 'info' : 'warn',
        message: result.message,
        durationMs: 38,
        timestamp,
      });
      return okResponse(result, 'demo');
    },

    async getLogs(integrationId?: EntityId, limit = 50) {
      const logs = store.integrationLogs
        .filter((l) => (!integrationId ? true : l.integrationId === integrationId))
        .slice(0, limit);
      return okResponse(logs, 'demo');
    },
  };

  // --------------------------------------------------------------------------
  // 17. Learning Engine Service
  // --------------------------------------------------------------------------
  const learning: LearningService = {
    async listRecords(filter?: LearningRecordFilter) {
      const results = store.learningRecords.filter((r) => {
        if (filter?.repositoryId && r.repositoryId !== filter.repositoryId) return false;
        if (filter?.platform && filter.platform !== 'all' && r.platform !== filter.platform) {
          return false;
        }
        if (filter?.category && filter.category !== 'all' && r.category !== filter.category) {
          return false;
        }
        if (filter?.status && r.status !== filter.status) return false;
        return true;
      });
      return okResponse(results, 'demo');
    },

    async getPatterns(platform?: Platform, repositoryId?: EntityId) {
      const matching = store.learningRecords.filter((r) => {
        if (platform && r.platform !== 'all' && r.platform !== platform) return false;
        if (repositoryId && r.repositoryId && r.repositoryId !== repositoryId) {
          return false;
        }
        return true;
      });
      const patterns: LearningPattern[] = matching.map((r) => ({
        id: r.id,
        title: r.patternTitle,
        description: r.observation,
        platforms:
          r.platform === 'all'
            ? ['x', 'reddit', 'instagram', 'linkedin']
            : [r.platform],
        confidenceScore: r.confidenceScore,
        upliftEstimatePercent: Math.round(r.confidenceScore * 24),
        provenance: r.provenance,
      }));
      return okResponse(patterns, 'estimated');
    },

    async applyLearningUpdate(input: ApplyLearningUpdateInput) {
      const idx = store.learningRecords.findIndex((r) => r.id === input.recordId);
      if (idx === -1) {
        return errorResponse(
          store.learningRecords[0],
          `LearningRecord ${input.recordId} not found`,
        );
      }
      const existing = store.learningRecords[idx];
      const appliedIds =
        input.targetCampaignId &&
        !existing.appliedToCampaignIds.includes(input.targetCampaignId)
          ? [...existing.appliedToCampaignIds, input.targetCampaignId]
          : existing.appliedToCampaignIds;

      const updated: LearningRecord = {
        ...existing,
        appliedToCampaignIds: appliedIds,
        status: input.status ?? 'applied',
        updatedAt: nowIso(),
      };
      store.learningRecords[idx] = updated;
      return okResponse(updated, 'demo');
    },
  };

  // --------------------------------------------------------------------------
  // 18. Notification Service
  // --------------------------------------------------------------------------
  const notifications: NotificationService = {
    async list(filter?: NotificationFilter) {
      const results = store.notifications.filter((n) => {
        if (filter?.status && n.status !== filter.status) return false;
        if (filter?.category && n.category !== filter.category) return false;
        if (filter?.severity && n.severity !== filter.severity) return false;
        return true;
      });
      return okResponse(results, 'demo');
    },

    async markRead(notificationId: EntityId) {
      const idx = store.notifications.findIndex((n) => n.id === notificationId);
      if (idx === -1) {
        return errorResponse(
          store.notifications[0],
          `Notification ${notificationId} not found`,
        );
      }
      const timestamp = nowIso();
      const updated: Notification = {
        ...store.notifications[idx],
        status: 'read',
        readAt: timestamp,
        updatedAt: timestamp,
      };
      store.notifications[idx] = updated;
      return okResponse(updated, 'demo');
    },

    async markAllRead() {
      const timestamp = nowIso();
      let updatedCount = 0;
      store.notifications = store.notifications.map((n) => {
        if (n.status === 'unread') {
          updatedCount += 1;
          return {
            ...n,
            status: 'read',
            readAt: timestamp,
            updatedAt: timestamp,
          };
        }
        return n;
      });
      return okResponse({ updatedCount }, 'demo');
    },
  };

  // --------------------------------------------------------------------------
  // 19. System Settings Service
  // --------------------------------------------------------------------------
  const settings: SettingsService = {
    async getSettings() {
      return okResponse(store.systemSettings, 'demo');
    },

    async updateSettings(updates: UpdateSystemSettingsInput) {
      if (updates.workspaceName !== undefined && !updates.workspaceName.trim()) {
        return errorResponse(
          store.systemSettings,
          'workspaceName cannot be empty.',
        );
      }
      if (
        updates.minQualityScoreThreshold !== undefined &&
        (updates.minQualityScoreThreshold < 0 || updates.minQualityScoreThreshold > 100)
      ) {
        return errorResponse(
          store.systemSettings,
          'minQualityScoreThreshold must be between 0 and 100.',
        );
      }
      if (
        updates.maxConcurrentWorkflows !== undefined &&
        updates.maxConcurrentWorkflows < 1
      ) {
        return errorResponse(
          store.systemSettings,
          'maxConcurrentWorkflows must be at least 1.',
        );
      }
      if (
        updates.githubAutoScanIntervalMinutes !== undefined &&
        updates.githubAutoScanIntervalMinutes < 1
      ) {
        return errorResponse(
          store.systemSettings,
          'githubAutoScanIntervalMinutes must be at least 1.',
        );
      }
      store.systemSettings = {
        ...store.systemSettings,
        ...cloneData(updates),
        updatedAt: nowIso(),
      };
      saveSafeSystemSettings(store.systemSettings);
      return okResponse(store.systemSettings, 'demo');
    },
  };

  return {
    github,
    repositories,
    campaigns,
    content,
    creative,
    stitch,
    writing,
    brand,
    community,
    publishing,
    analytics,
    attribution,
    experiments,
    agents,
    workflows,
    integrations,
    learning,
    notifications,
    settings,
  };
}
