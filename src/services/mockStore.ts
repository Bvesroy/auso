/**
 * AUSO — In-Memory Mock Store & Service Response Helpers
 *
 * Holds mutable in-memory state for Phase 1 simulated services.
 * Never persists secret tokens or credentials to localStorage.
 *
 * EXPLICIT PERSISTENCE BOUNDARIES (Phase 1):
 * 1. React rerenders: Full `MockStoreState` (campaigns, experiments, integrations,
 *    posts, logs, etc.) survives component rerenders while the singleton
 *    `AusoServices` instance in `ServicesProvider` remains mounted.
 * 2. Route changes: Full `MockStoreState` survives client-side SPA navigation
 *    across routes because `ServicesProvider` wraps the router tree.
 * 3. Browser refresh: ONLY non-secret `SafePersistedSettings` stored in
 *    `window.localStorage` under `auso.phase1.systemSettings` survives a refresh.
 *    All other in-memory mutations reset to `mockData` defaults.
 * 4. Browser restart: ONLY `auso.phase1.systemSettings` in `localStorage`
 *    survives across browser restarts (unless cleared or in private mode).
 *    Secret tokens, API keys, and passwords are NEVER persisted anywhere.
 * 5. Redeployment: In-memory state resets to the newly deployed `mockData`
 *    bundle. `localStorage` (`auso.phase1.systemSettings`) persists on the
 *    client origin unless cleared; there is no server/database persistence in Phase 1.
 */

import type {
  Agent,
  AgentTask,
  AnalyticsSnapshot,
  AttributionRecord,
  AudienceProfile,
  AuditLog,
  BrandIdentity,
  Campaign,
  CampaignTemplate,
  CommunityDiscussion,
  ContentIdea,
  ContentItem,
  ContentVariant,
  CreativeAsset,
  CreativeBatch,
  CreativeRevision,
  EntityId,
  Experiment,
  ExperimentResult,
  GitHubConnectionStatus,
  Integration,
  IntegrationLog,
  IsoTimestamp,
  LearningRecord,
  MetricProvenance,
  Notification,
  ProjectEvent,
  ProjectProfile,
  PublishedPost,
  PublishingAccount,
  PublishingPolicy,
  Repository,
  ScheduledPost,
  StitchAdapterStatus,
  StitchBrief,
  SystemSettings,
  UtmLink,
  WorkflowExecution,
  WritingRevision,
} from '../types/domain';
import type { ServiceResponse } from '../types/services';

export interface MockStoreState {
  githubConnection: GitHubConnectionStatus;
  repositories: Repository[];
  projectProfiles: ProjectProfile[];
  projectEvents: ProjectEvent[];
  brandIdentities: BrandIdentity[];
  audienceProfiles: AudienceProfile[];
  communityDiscussions: CommunityDiscussion[];
  campaigns: Campaign[];
  campaignTemplates: CampaignTemplate[];
  contentIdeas: ContentIdea[];
  contentItems: ContentItem[];
  contentVariants: ContentVariant[];
  writingRevisions: WritingRevision[];
  creativeBatches: CreativeBatch[];
  creativeAssets: CreativeAsset[];
  creativeRevisions: CreativeRevision[];
  stitchAdapterStatus: StitchAdapterStatus;
  stitchBriefs: StitchBrief[];
  integrationLogs: IntegrationLog[];
  publishingAccounts: PublishingAccount[];
  scheduledPosts: ScheduledPost[];
  publishedPosts: PublishedPost[];
  publishingPolicy: PublishingPolicy;
  analyticsSnapshots: AnalyticsSnapshot[];
  attributionRecords: AttributionRecord[];
  utmLinks: UtmLink[];
  experiments: Experiment[];
  experimentResults: ExperimentResult[];
  agents: Agent[];
  agentTasks: AgentTask[];
  workflowExecutions: WorkflowExecution[];
  integrations: Integration[];
  learningRecords: LearningRecord[];
  notifications: Notification[];
  auditLogs: AuditLog[];
  systemSettings: SystemSettings;
}

export function nowIso(): IsoTimestamp {
  return new Date().toISOString();
}

export function createId(prefix: string): EntityId {
  const rand = Math.random().toString(36).slice(2, 7);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export function cloneData<T>(value: T): T {
  if (typeof structuredClone === 'function') {
    return structuredClone(value);
  }
  return JSON.parse(JSON.stringify(value)) as T;
}

export function okResponse<T>(
  data: T,
  provenance: MetricProvenance = 'demo',
): ServiceResponse<T> {
  return {
    data: cloneData(data),
    simulated: true,
    provenance,
    timestamp: nowIso(),
  };
}

export function errorResponse<T>(
  fallbackData: T,
  error: string,
  provenance: MetricProvenance = 'unavailable',
): ServiceResponse<T> {
  return {
    data: cloneData(fallbackData),
    simulated: true,
    provenance,
    timestamp: nowIso(),
    error,
  };
}

const SAFE_SETTINGS_STORAGE_KEY = 'auso.phase1.systemSettings';

export const PERSISTENCE_BOUNDARIES = {
  storageKey: SAFE_SETTINGS_STORAGE_KEY,
  rerender: 'All in-memory MockStoreState survives React component rerenders.',
  routeChange: 'All in-memory MockStoreState survives SPA route changes via ServicesProvider.',
  browserRefresh:
    'Only non-secret SystemSettings (SAFE_SETTINGS_STORAGE_KEY in localStorage) survive browser refresh; all other mutations reset to mockData.',
  browserRestart:
    'Only non-secret SystemSettings in localStorage survive browser restart; secret tokens and credentials are never persisted.',
  redeployment:
    'In-memory state resets to the newly deployed mockData bundle; client localStorage persists on the same origin; no backend/database exists in Phase 1.',
  persistedKeys: [
    'workspaceName',
    'demoModeEnabled',
    'defaultApprovalPolicy',
    'defaultTimezone',
    'githubAutoScanIntervalMinutes',
    'maxConcurrentWorkflows',
    'factCheckRequiredBeforePublish',
    'minQualityScoreThreshold',
    'utmTrackingEnabled',
  ] as const,
  neverPersisted: [
    'accessToken',
    'apiKey',
    'secret',
    'password',
    'credentials',
    'oauthTokens',
  ] as const,
} as const;

type SafePersistedSettings = Pick<
  SystemSettings,
  | 'workspaceName'
  | 'demoModeEnabled'
  | 'defaultApprovalPolicy'
  | 'defaultTimezone'
  | 'githubAutoScanIntervalMinutes'
  | 'maxConcurrentWorkflows'
  | 'factCheckRequiredBeforePublish'
  | 'minQualityScoreThreshold'
  | 'utmTrackingEnabled'
>;

export function loadSafeSystemSettings(): Partial<SafePersistedSettings> | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return null;
    }
    const raw = window.localStorage.getItem(SAFE_SETTINGS_STORAGE_KEY);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as Partial<SafePersistedSettings>;
    if (!parsed || typeof parsed !== 'object') {
      return null;
    }
    const sanitized: Partial<SafePersistedSettings> = {};
    if (typeof parsed.workspaceName === 'string') {
      sanitized.workspaceName = parsed.workspaceName;
    }
    if (typeof parsed.demoModeEnabled === 'boolean') {
      sanitized.demoModeEnabled = parsed.demoModeEnabled;
    }
    if (typeof parsed.defaultApprovalPolicy === 'string') {
      sanitized.defaultApprovalPolicy = parsed.defaultApprovalPolicy;
    }
    if (typeof parsed.defaultTimezone === 'string') {
      sanitized.defaultTimezone = parsed.defaultTimezone;
    }
    if (typeof parsed.githubAutoScanIntervalMinutes === 'number') {
      sanitized.githubAutoScanIntervalMinutes = parsed.githubAutoScanIntervalMinutes;
    }
    if (typeof parsed.maxConcurrentWorkflows === 'number') {
      sanitized.maxConcurrentWorkflows = parsed.maxConcurrentWorkflows;
    }
    if (typeof parsed.factCheckRequiredBeforePublish === 'boolean') {
      sanitized.factCheckRequiredBeforePublish = parsed.factCheckRequiredBeforePublish;
    }
    if (typeof parsed.minQualityScoreThreshold === 'number') {
      sanitized.minQualityScoreThreshold = parsed.minQualityScoreThreshold;
    }
    if (typeof parsed.utmTrackingEnabled === 'boolean') {
      sanitized.utmTrackingEnabled = parsed.utmTrackingEnabled;
    }
    return sanitized;
  } catch {
    return null;
  }
}

export function saveSafeSystemSettings(settings: SystemSettings): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return;
    }
    const safePayload: SafePersistedSettings = {
      workspaceName: settings.workspaceName,
      demoModeEnabled: settings.demoModeEnabled,
      defaultApprovalPolicy: settings.defaultApprovalPolicy,
      defaultTimezone: settings.defaultTimezone,
      githubAutoScanIntervalMinutes: settings.githubAutoScanIntervalMinutes,
      maxConcurrentWorkflows: settings.maxConcurrentWorkflows,
      factCheckRequiredBeforePublish: settings.factCheckRequiredBeforePublish,
      minQualityScoreThreshold: settings.minQualityScoreThreshold,
      utmTrackingEnabled: settings.utmTrackingEnabled,
    };
    window.localStorage.setItem(SAFE_SETTINGS_STORAGE_KEY, JSON.stringify(safePayload));
  } catch {
    // Ignore storage errors in restricted environments
  }
}
