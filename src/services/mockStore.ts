/**
 * AUSO — In-Memory Mock Store & Service Response Helpers
 *
 * Holds mutable in-memory state for Phase 1 simulated services.
 * Never persists secret tokens or credentials to localStorage.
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
