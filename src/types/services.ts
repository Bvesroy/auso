/**
 * AUSO — Autonomous GitHub Social Media Growth Engine
 * Provider-Independent Async Service Boundary Interfaces.
 */

import type {
  Agent,
  AgentPermissions,
  AgentRole,
  AgentStatus,
  AgentTask,
  AgentTaskStatus,
  AnalyticsSnapshot,
  ApprovalPolicyMode,
  AttributionRecord,
  AttributionSummary,
  BrandIdentity,
  BrandStatus,
  Campaign,
  CampaignCategory,
  CampaignStatus,
  CampaignTemplate,
  CommunityDiscussion,
  CommunityDiscussionStatus,
  ContentFormat,
  ContentIdea,
  ContentIdeaStatus,
  ContentItem,
  ContentOrigin,
  ContentVariant,
  CreativeAsset,
  CreativeAssetStatus,
  CreativeAssetType,
  CreativeBatch,
  CreativeRevision,
  DimensionComparison,
  DuplicateCheckResult,
  EntityId,
  Experiment,
  ExperimentResult,
  ExperimentStatus,
  FactCheckStatus,
  GitHubAnalytics,
  GitHubConnectionStatus,
  Integration,
  IntegrationLog,
  IntegrationProvider,
  IsoTimestamp,
  LearningPattern,
  LearningRecord,
  LearningRecordStatus,
  MetricProvenance,
  Notification,
  NotificationStatus,
  OverviewMetrics,
  PipelineStats,
  Platform,
  PostStatus,
  ProjectEvent,
  ProjectProfile,
  PublishedPost,
  PublishingAccount,
  PublishingPolicy,
  QualityScoreBreakdown,
  Repository,
  RepositoryPromotionStatus,
  RiskLevel,
  ScheduledPost,
  ScheduledPostStatus,
  SocialAnalytics,
  StitchAdapterStatus,
  StitchBrief,
  SystemSettings,
  TwoProportionEvaluation,
  UtmLink,
  WorkflowExecution,
  WorkflowStatus,
  WritingRevision,
} from './domain';

// ============================================================================
// Core Service Envelope & Shared Query Types
// ============================================================================

export interface ServiceResponse<T> {
  data: T;
  simulated: boolean;
  provenance: MetricProvenance;
  timestamp: string;
  error?: string;
}

export interface DateRangeFilter {
  startDate?: IsoTimestamp;
  endDate?: IsoTimestamp;
}

export interface PaginationParams {
  limit?: number;
  offset?: number;
}

// ============================================================================
// 1. GitHub Service
// ============================================================================

export interface GitHubConnectInput {
  accessToken?: string;
  username?: string;
  scopes?: string[];
  mode?: 'oauth' | 'pat' | 'demo';
}

export interface GitHubScanOptions {
  includePrivate?: boolean;
  includeArchived?: boolean;
  topics?: string[];
  forceRefresh?: boolean;
}

export interface GitHubRepoEventsFilter {
  repositoryId?: EntityId;
  types?: ProjectEvent['type'][];
  since?: IsoTimestamp;
  limit?: number;
}

export interface GitHubService {
  connect(input: GitHubConnectInput): Promise<ServiceResponse<GitHubConnectionStatus>>;
  disconnect(): Promise<ServiceResponse<GitHubConnectionStatus>>;
  getConnectionStatus(): Promise<ServiceResponse<GitHubConnectionStatus>>;
  scanRepositories(options?: GitHubScanOptions): Promise<ServiceResponse<Repository[]>>;
  getRepoEvents(filter?: GitHubRepoEventsFilter): Promise<ServiceResponse<ProjectEvent[]>>;
}

// ============================================================================
// 2. Repository & Project Intelligence Service
// ============================================================================

export interface RepositoryListFilter {
  promotionStatus?: RepositoryPromotionStatus;
  promotionEnabled?: boolean;
  excluded?: boolean;
  language?: string;
  search?: string;
}

export type UpdateProjectProfileInput = Partial<
  Omit<ProjectProfile, 'id' | 'repositoryId' | 'createdAt' | 'updatedAt'>
>;

export interface RepositoryService {
  list(filter?: RepositoryListFilter): Promise<ServiceResponse<Repository[]>>;
  getById(repositoryId: EntityId): Promise<ServiceResponse<Repository | null>>;
  getProfile(repositoryId: EntityId): Promise<ServiceResponse<ProjectProfile | null>>;
  updateProfile(
    repositoryId: EntityId,
    updates: UpdateProjectProfileInput,
  ): Promise<ServiceResponse<ProjectProfile>>;
  togglePromotion(
    repositoryId: EntityId,
    enabled: boolean,
  ): Promise<ServiceResponse<Repository>>;
  excludeRepository(
    repositoryId: EntityId,
    excluded: boolean,
  ): Promise<ServiceResponse<Repository>>;
}

// ============================================================================
// 3. Campaign Service
// ============================================================================

export interface CampaignListFilter {
  repositoryId?: EntityId;
  status?: CampaignStatus;
  category?: CampaignCategory;
  origin?: ContentOrigin;
  platform?: Platform;
}

export interface CreateCampaignInput {
  repositoryId: EntityId;
  name: string;
  objective: string;
  category: CampaignCategory;
  origin: ContentOrigin;
  triggerEventId?: EntityId | null;
  targetPlatforms: Platform[];
  audienceProfileIds?: EntityId[];
  brandIdentityId?: EntityId | null;
  approvalPolicy: ApprovalPolicyMode;
  startDate: IsoTimestamp;
  endDate?: IsoTimestamp | null;
  budgetedPostCount: number;
  utmCampaign?: string;
}

export type UpdateCampaignInput = Partial<
  Omit<Campaign, 'id' | 'repositoryId' | 'createdAt' | 'updatedAt'>
>;

export interface CampaignService {
  list(filter?: CampaignListFilter): Promise<ServiceResponse<Campaign[]>>;
  getById(campaignId: EntityId): Promise<ServiceResponse<Campaign | null>>;
  create(input: CreateCampaignInput): Promise<ServiceResponse<Campaign>>;
  update(
    campaignId: EntityId,
    updates: UpdateCampaignInput,
  ): Promise<ServiceResponse<Campaign>>;
  getTemplates(category?: CampaignCategory): Promise<ServiceResponse<CampaignTemplate[]>>;
}

// ============================================================================
// 4. Content Pipeline Service
// ============================================================================

export interface ContentIdeaFilter {
  repositoryId?: EntityId;
  campaignId?: EntityId;
  status?: ContentIdeaStatus;
  category?: CampaignCategory;
  origin?: ContentOrigin;
}

export interface ContentItemFilter {
  repositoryId?: EntityId;
  campaignId?: EntityId;
  status?: PostStatus;
  platform?: Platform;
  format?: ContentFormat;
  requiresApproval?: boolean;
}

export interface CreateContentIdeaInput {
  repositoryId: EntityId;
  campaignId?: EntityId | null;
  title: string;
  angle: string;
  hookHypothesis: string;
  category: CampaignCategory;
  origin: ContentOrigin;
  targetPlatforms: Platform[];
  sourceEventId?: EntityId | null;
  sourceDiscussionId?: EntityId | null;
  createdByAgent?: AgentRole;
}

export interface CheckDuplicatesInput {
  repositoryId: EntityId;
  title: string;
  angle: string;
  excludeContentId?: EntityId;
}

export interface ContentService {
  listIdeas(filter?: ContentIdeaFilter): Promise<ServiceResponse<ContentIdea[]>>;
  listItems(filter?: ContentItemFilter): Promise<ServiceResponse<ContentItem[]>>;
  createIdea(input: CreateContentIdeaInput): Promise<ServiceResponse<ContentIdea>>;
  checkDuplicates(input: CheckDuplicatesInput): Promise<ServiceResponse<DuplicateCheckResult>>;
  getPipelineStats(repositoryId?: EntityId): Promise<ServiceResponse<PipelineStats>>;
}

// ============================================================================
// 5. Creative Service
// ============================================================================

export interface CreativeBatchFilter {
  repositoryId?: EntityId;
  campaignId?: EntityId;
  contentItemId?: EntityId;
}

export interface CreativeAssetFilter {
  batchId?: EntityId;
  repositoryId?: EntityId;
  campaignId?: EntityId;
  platform?: Platform;
  type?: CreativeAssetType;
  status?: CreativeAssetStatus;
}

export interface CreateCreativeBatchInput {
  repositoryId: EntityId;
  campaignId: EntityId;
  contentItemId?: EntityId | null;
  name: string;
  briefSummary: string;
  targetPlatforms: Platform[];
  requestedCount: number;
  createdByAgent?: AgentRole;
}

export interface EvaluateAssetInput {
  assetId: EntityId;
  criteriaNotes?: string;
}

export interface CreativeRevisionComparison {
  assetId: EntityId;
  fromRevision: CreativeRevision;
  toRevision: CreativeRevision;
  scoreDelta: number;
  summaryOfChanges: string[];
}

export interface CreativeService {
  listBatches(filter?: CreativeBatchFilter): Promise<ServiceResponse<CreativeBatch[]>>;
  listAssets(filter?: CreativeAssetFilter): Promise<ServiceResponse<CreativeAsset[]>>;
  getAssetRevisions(assetId: EntityId): Promise<ServiceResponse<CreativeRevision[]>>;
  createBatch(input: CreateCreativeBatchInput): Promise<ServiceResponse<CreativeBatch>>;
  evaluateAsset(input: EvaluateAssetInput): Promise<ServiceResponse<QualityScoreBreakdown>>;
  compareRevisions(
    assetId: EntityId,
    fromRevisionId: EntityId,
    toRevisionId: EntityId,
  ): Promise<ServiceResponse<CreativeRevisionComparison>>;
}

// ============================================================================
// 6. Google Stitch Design Adapter Service
// ============================================================================

export interface StitchBriefFilter {
  repositoryId?: EntityId;
  campaignId?: EntityId;
  status?: StitchBrief['status'];
}

export interface CreateStitchBriefInput {
  repositoryId: EntityId;
  campaignId: EntityId;
  contentItemId?: EntityId | null;
  brandIdentityId?: EntityId | null;
  title: string;
  creativeDirection: string;
  targetPlatforms: Platform[];
  assetTypes: CreativeAssetType[];
}

export interface GenerateStitchConceptsInput {
  briefId: EntityId;
  variantCount?: number;
}

export interface ImportStitchAssetInput {
  briefId: EntityId;
  batchId: EntityId;
  title: string;
  targetPlatform: Platform;
  type: CreativeAssetType;
  imageUrl?: string | null;
  svgContent?: string | null;
  promptUsed: string;
}

export interface SendStitchRevisionInput {
  assetId: EntityId;
  instruction: string;
  reasonForChange: string;
}

export interface StitchService {
  getAdapterStatus(): Promise<ServiceResponse<StitchAdapterStatus>>;
  listBriefs(filter?: StitchBriefFilter): Promise<ServiceResponse<StitchBrief[]>>;
  createBrief(input: CreateStitchBriefInput): Promise<ServiceResponse<StitchBrief>>;
  generateConcepts(
    input: GenerateStitchConceptsInput,
  ): Promise<ServiceResponse<CreativeAsset[]>>;
  importAsset(input: ImportStitchAssetInput): Promise<ServiceResponse<CreativeAsset>>;
  sendRevisionInstruction(
    input: SendStitchRevisionInput,
  ): Promise<ServiceResponse<CreativeRevision>>;
  getLogs(limit?: number): Promise<ServiceResponse<IntegrationLog[]>>;
}

// ============================================================================
// 7. Writing & Copy Evaluation Service
// ============================================================================

export interface ContentVariantFilter {
  contentItemId?: EntityId;
  platform?: Platform;
  status?: ContentVariant['status'];
}

export interface GenerateVariationsInput {
  contentItemId: EntityId;
  platforms: Platform[];
  toneOverride?: string;
  countPerPlatform?: number;
}

export interface CopyEvaluationResult {
  variantId: EntityId;
  qualityScore: QualityScoreBreakdown;
  factCheckStatus: FactCheckStatus;
  antiHypeFlags: string[];
  suggestedImprovements: string[];
}

export interface TranslateOrAdaptInput {
  variantId: EntityId;
  targetPlatform?: Platform;
  targetLanguage?: string;
  preserveTechnicalTerms?: boolean;
}

export interface WritingService {
  listVariants(filter?: ContentVariantFilter): Promise<ServiceResponse<ContentVariant[]>>;
  listRevisions(variantId: EntityId): Promise<ServiceResponse<WritingRevision[]>>;
  generateVariations(
    input: GenerateVariationsInput,
  ): Promise<ServiceResponse<ContentVariant[]>>;
  evaluateCopy(variantId: EntityId): Promise<ServiceResponse<CopyEvaluationResult>>;
  translateOrAdapt(
    input: TranslateOrAdaptInput,
  ): Promise<ServiceResponse<ContentVariant>>;
}

// ============================================================================
// 8. Brand Identity Service
// ============================================================================

export type UpdateBrandIdentityInput = Partial<
  Omit<BrandIdentity, 'id' | 'scope' | 'repositoryId' | 'createdAt' | 'updatedAt'>
> & {
  status?: BrandStatus;
};

export interface BrandService {
  getMasterIdentity(): Promise<ServiceResponse<BrandIdentity>>;
  updateMasterIdentity(
    updates: UpdateBrandIdentityInput,
  ): Promise<ServiceResponse<BrandIdentity>>;
  listProjectIdentities(
    repositoryId?: EntityId,
  ): Promise<ServiceResponse<BrandIdentity[]>>;
  updateProjectIdentity(
    identityId: EntityId,
    updates: UpdateBrandIdentityInput,
  ): Promise<ServiceResponse<BrandIdentity>>;
}

// ============================================================================
// 9. Community Intelligence Service
// ============================================================================

export interface CommunityDiscussionFilter {
  repositoryId?: EntityId;
  platform?: Platform;
  status?: CommunityDiscussionStatus;
  riskLevel?: RiskLevel;
}

export interface PrepareCommunityResponseInput {
  discussionId: EntityId;
  toneGuidance?: string;
  includeRepositoryLink?: boolean;
}

export interface MarkContributionPublishedInput {
  discussionId: EntityId;
  publishedUrl?: string;
  finalResponseText?: string;
}

export interface CommunityService {
  listDiscussions(
    filter?: CommunityDiscussionFilter,
  ): Promise<ServiceResponse<CommunityDiscussion[]>>;
  researchDiscussion(
    discussionId: EntityId,
  ): Promise<ServiceResponse<CommunityDiscussion>>;
  prepareResponse(
    input: PrepareCommunityResponseInput,
  ): Promise<ServiceResponse<CommunityDiscussion>>;
  markContributionPublished(
    input: MarkContributionPublishedInput,
  ): Promise<ServiceResponse<CommunityDiscussion>>;
}

// ============================================================================
// 10. Publishing & Policy Service
// ============================================================================

export interface ConnectAccountInput {
  platform: Platform;
  handle: string;
  displayName?: string;
  authMode?: 'oauth' | 'api_key' | 'demo';
}

export interface ScheduledPostFilter {
  repositoryId?: EntityId;
  campaignId?: EntityId;
  platform?: Platform;
  status?: ScheduledPostStatus;
}

export interface PublishedPostFilter extends DateRangeFilter, PaginationParams {
  repositoryId?: EntityId;
  campaignId?: EntityId;
  platform?: Platform;
}

export interface SchedulePostInput {
  repositoryId: EntityId;
  campaignId: EntityId;
  contentItemId: EntityId;
  variantId: EntityId;
  accountId: EntityId;
  platform: Platform;
  scheduledFor: IsoTimestamp;
  timezone: string;
  approvalRequired?: boolean;
}

export type UpdatePublishingPolicyInput = Partial<Omit<PublishingPolicy, 'updatedAt'>>;

export interface PublishingService {
  listAccounts(platform?: Platform): Promise<ServiceResponse<PublishingAccount[]>>;
  connectAccount(input: ConnectAccountInput): Promise<ServiceResponse<PublishingAccount>>;
  disconnectAccount(accountId: EntityId): Promise<ServiceResponse<PublishingAccount>>;
  listScheduledPosts(
    filter?: ScheduledPostFilter,
  ): Promise<ServiceResponse<ScheduledPost[]>>;
  listPublishedPosts(
    filter?: PublishedPostFilter,
  ): Promise<ServiceResponse<PublishedPost[]>>;
  schedulePost(input: SchedulePostInput): Promise<ServiceResponse<ScheduledPost>>;
  retryFailedPost(scheduledPostId: EntityId): Promise<ServiceResponse<ScheduledPost>>;
  getPolicy(): Promise<ServiceResponse<PublishingPolicy>>;
  updatePolicy(
    updates: UpdatePublishingPolicyInput,
  ): Promise<ServiceResponse<PublishingPolicy>>;
}

// ============================================================================
// 11. Analytics Service
// ============================================================================

export interface AnalyticsQueryFilter extends DateRangeFilter {
  repositoryId?: EntityId;
  campaignId?: EntityId;
  platform?: Platform | 'all';
}

export interface AnalyticsService {
  getOverviewMetrics(
    filter?: AnalyticsQueryFilter,
  ): Promise<ServiceResponse<OverviewMetrics>>;
  getSocialAnalytics(
    filter?: AnalyticsQueryFilter,
  ): Promise<ServiceResponse<SocialAnalytics>>;
  getGitHubAnalytics(
    repositoryId?: EntityId | 'all',
    range?: DateRangeFilter,
  ): Promise<ServiceResponse<GitHubAnalytics>>;
  compareByDimension(
    dimension: DimensionComparison['dimension'],
    filter?: AnalyticsQueryFilter,
  ): Promise<ServiceResponse<DimensionComparison>>;
  listSnapshots?(
    filter?: AnalyticsQueryFilter,
  ): Promise<ServiceResponse<AnalyticsSnapshot[]>>;
}

// ============================================================================
// 12. Attribution Service
// ============================================================================

export interface AttributionFilter extends DateRangeFilter {
  repositoryId?: EntityId;
  campaignId?: EntityId;
  platform?: Platform;
}

export interface CreateUtmLinkInput {
  repositoryId: EntityId;
  campaignId: EntityId;
  platform: Platform;
  baseUrl: string;
  utmContent: string;
  utmMedium?: string;
  utmSource?: string;
  utmCampaign?: string;
}

export interface AttributionService {
  listRecords(filter?: AttributionFilter): Promise<ServiceResponse<AttributionRecord[]>>;
  createUtmLink(input: CreateUtmLinkInput): Promise<ServiceResponse<UtmLink>>;
  getAttributionSummary(
    filter?: AttributionFilter,
  ): Promise<ServiceResponse<AttributionSummary>>;
}

// ============================================================================
// 13. Experimentation Service
// ============================================================================

export interface ExperimentFilter {
  repositoryId?: EntityId;
  campaignId?: EntityId;
  status?: ExperimentStatus;
}

export interface CreateExperimentInput {
  repositoryId: EntityId;
  campaignId: EntityId;
  name: string;
  hypothesis: string;
  variableTested: Experiment['variableTested'];
  primaryMetric: Experiment['primaryMetric'];
  arms: Array<{
    label: string;
    description: string;
    contentVariantId?: EntityId | null;
  }>;
}

export interface RecordObservationInput {
  experimentId: EntityId;
  armId: EntityId;
  impressions: number;
  engagements: number;
  clicks: number;
}

export interface ConcludeExperimentInput {
  experimentId: EntityId;
  winningArmId?: EntityId | null;
  notes?: string;
}

export interface ExperimentService {
  list(filter?: ExperimentFilter): Promise<ServiceResponse<Experiment[]>>;
  getById(experimentId: EntityId): Promise<ServiceResponse<Experiment | null>>;
  getResults(experimentId: EntityId): Promise<ServiceResponse<ExperimentResult[]>>;
  evaluate(experimentId: EntityId): Promise<ServiceResponse<TwoProportionEvaluation | null>>;
  create(input: CreateExperimentInput): Promise<ServiceResponse<Experiment>>;
  recordObservation(
    input: RecordObservationInput,
  ): Promise<ServiceResponse<ExperimentResult>>;
  concludeExperiment(
    input: ConcludeExperimentInput,
  ): Promise<ServiceResponse<Experiment>>;
}

// ============================================================================
// 14. Multi-Agent Service
// ============================================================================

export interface AgentFilter {
  role?: AgentRole;
  status?: AgentStatus;
}

export interface AgentTaskFilter {
  agentId?: EntityId;
  agentRole?: AgentRole;
  workflowExecutionId?: EntityId;
  status?: AgentTaskStatus;
}

export interface AssignAgentTaskInput {
  agentId: EntityId;
  title: string;
  inputSummary: string;
  repositoryId?: EntityId | null;
  campaignId?: EntityId | null;
  workflowExecutionId?: EntityId | null;
  priority?: AgentTask['priority'];
}

export interface AgentService {
  listAgents(filter?: AgentFilter): Promise<ServiceResponse<Agent[]>>;
  getAgent(agentId: EntityId): Promise<ServiceResponse<Agent | null>>;
  listTasks(filter?: AgentTaskFilter): Promise<ServiceResponse<AgentTask[]>>;
  assignTask(input: AssignAgentTaskInput): Promise<ServiceResponse<AgentTask>>;
  updatePermissions(
    agentId: EntityId,
    permissions: Partial<AgentPermissions>,
  ): Promise<ServiceResponse<Agent>>;
}

// ============================================================================
// 15. Workflow Execution Service
// ============================================================================

export interface WorkflowExecutionFilter {
  repositoryId?: EntityId;
  campaignId?: EntityId;
  status?: WorkflowStatus;
  triggerType?: WorkflowExecution['triggerType'];
}

export interface WorkflowService {
  listExecutions(
    filter?: WorkflowExecutionFilter,
  ): Promise<ServiceResponse<WorkflowExecution[]>>;
  getExecution(executionId: EntityId): Promise<ServiceResponse<WorkflowExecution | null>>;
}

// ============================================================================
// 16. Integration Service
// ============================================================================

export interface IntegrationFilter {
  provider?: IntegrationProvider;
  category?: Integration['category'];
  status?: Integration['status'];
}

export interface ConfigureIntegrationInput {
  integrationId: EntityId;
  endpointUrl?: string | null;
  configSummary: Record<string, string | boolean | number>;
  isSimulated?: boolean;
}

export interface IntegrationTestResult {
  integrationId: EntityId;
  provider: IntegrationProvider;
  success: boolean;
  latencyMs: number | null;
  message: string;
  checkedAt: IsoTimestamp;
}

export interface IntegrationService {
  listIntegrations(filter?: IntegrationFilter): Promise<ServiceResponse<Integration[]>>;
  configureIntegration(
    input: ConfigureIntegrationInput,
  ): Promise<ServiceResponse<Integration>>;
  testConnection(integrationId: EntityId): Promise<ServiceResponse<IntegrationTestResult>>;
  getLogs(
    integrationId?: EntityId,
    limit?: number,
  ): Promise<ServiceResponse<IntegrationLog[]>>;
}

// ============================================================================
// 17. Learning Engine Service
// ============================================================================

export interface LearningRecordFilter {
  repositoryId?: EntityId;
  platform?: Platform | 'all';
  category?: CampaignCategory | 'all';
  status?: LearningRecordStatus;
}

export interface ApplyLearningUpdateInput {
  recordId: EntityId;
  targetCampaignId?: EntityId;
  status?: LearningRecordStatus;
}

export interface LearningService {
  listRecords(filter?: LearningRecordFilter): Promise<ServiceResponse<LearningRecord[]>>;
  getPatterns(
    platform?: Platform,
    repositoryId?: EntityId,
  ): Promise<ServiceResponse<LearningPattern[]>>;
  applyLearningUpdate(
    input: ApplyLearningUpdateInput,
  ): Promise<ServiceResponse<LearningRecord>>;
}

// ============================================================================
// 18. Notification Service
// ============================================================================

export interface NotificationFilter {
  status?: NotificationStatus;
  category?: Notification['category'];
  severity?: Notification['severity'];
}

export interface NotificationService {
  list(filter?: NotificationFilter): Promise<ServiceResponse<Notification[]>>;
  markRead(notificationId: EntityId): Promise<ServiceResponse<Notification>>;
  markAllRead(): Promise<ServiceResponse<{ updatedCount: number }>>;
}

// ============================================================================
// 19. System Settings Service
// ============================================================================

export type UpdateSystemSettingsInput = Partial<
  Omit<SystemSettings, 'id' | 'createdAt' | 'updatedAt'>
>;

export interface SettingsService {
  getSettings(): Promise<ServiceResponse<SystemSettings>>;
  updateSettings(
    updates: UpdateSystemSettingsInput,
  ): Promise<ServiceResponse<SystemSettings>>;
}

// ============================================================================
// Aggregate Service Container (Provider-Independent Boundary)
// ============================================================================

export interface AusoServices {
  github: GitHubService;
  repositories: RepositoryService;
  campaigns: CampaignService;
  content: ContentService;
  creative: CreativeService;
  stitch: StitchService;
  writing: WritingService;
  brand: BrandService;
  community: CommunityService;
  publishing: PublishingService;
  analytics: AnalyticsService;
  attribution: AttributionService;
  experiments: ExperimentService;
  agents: AgentService;
  workflows: WorkflowService;
  integrations: IntegrationService;
  learning: LearningService;
  notifications: NotificationService;
  settings: SettingsService;
}
