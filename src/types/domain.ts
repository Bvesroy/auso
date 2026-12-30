/**
 * AUSO — Autonomous GitHub Social Media Growth Engine
 * Core Domain Models, Shared Knowledge Memory Boundaries, and Value Types.
 */

// ============================================================================
// 1. Primitive & Cross-Cutting Value Types
// ============================================================================

export type EntityId = string;
export type IsoTimestamp = string;

/**
 * Tracks the truthfulness and origin of any metric or data payload.
 * Never fabricate live numbers: demo/estimated/unavailable must be explicit.
 */
export type MetricProvenance = 'live' | 'demo' | 'estimated' | 'unavailable';

export type Platform =
  | 'instagram'
  | 'x'
  | 'reddit'
  | 'linkedin'
  | 'threads'
  | 'hackernews';

export type PostStatus =
  | 'idea'
  | 'researching'
  | 'draft'
  | 'generating'
  | 'revising'
  | 'quality_evaluation'
  | 'ready'
  | 'scheduled'
  | 'publishing'
  | 'published'
  | 'failed'
  | 'paused';

export type CampaignCategory =
  | 'new_product_announcement'
  | 'feature_launch'
  | 'product_demo'
  | 'tutorial'
  | 'technical_explanation'
  | 'problem_solution'
  | 'comparison'
  | 'use_case'
  | 'developer_education'
  | 'project_milestone'
  | 'community_contribution'
  | 'evergreen';

export type ContentOrigin = 'event_driven' | 'evergreen' | 'opportunity_driven';

export type ApprovalPolicyMode =
  | 'autonomous'
  | 'manual_selected_campaigns'
  | 'manual_selected_platforms'
  | 'manual_high_risk';

export type AgentRole =
  | 'central_orchestrator'
  | 'github_research'
  | 'audience_research'
  | 'community_intelligence'
  | 'campaign_strategy'
  | 'creative_director'
  | 'stitch_design'
  | 'content_writing'
  | 'editor_critic'
  | 'fact_checking'
  | 'platform_specialist'
  | 'publishing'
  | 'analytics'
  | 'experimentation'
  | 'learning';

export type RiskLevel = 'low' | 'medium' | 'high';

export type FactCheckStatus = 'pending' | 'verified' | 'flagged' | 'failed';

export type AttributionMethod = 'direct' | 'inferred' | 'unavailable';

export interface ProvenanceValue<T> {
  value: T;
  provenance: MetricProvenance;
  updatedAt: IsoTimestamp;
  note?: string;
}

export interface QualityScoreBreakdown {
  overall: number; // 0 - 100
  clarity: number;
  technicalAccuracy: number;
  brandAlignment: number;
  platformFit: number;
  hookStrength: number;
  humanTone: number;
}

// ============================================================================
// 2. GitHub & Project Intelligence Entities
// ============================================================================

export type RepositoryVisibility = 'public' | 'private' | 'internal';

export type RepositoryPromotionStatus =
  | 'active'
  | 'paused'
  | 'excluded'
  | 'pending_review';

export interface Repository {
  id: EntityId;
  githubId: number;
  owner: string;
  name: string;
  fullName: string;
  url: string;
  description: string;
  visibility: RepositoryVisibility;
  defaultBranch: string;
  primaryLanguage: string | null;
  topics: string[];
  stars: number;
  forks: number;
  openIssues: number;
  watchers: number;
  lastCommitAt: IsoTimestamp;
  lastReleaseTag: string | null;
  lastReleaseAt: IsoTimestamp | null;
  promotionStatus: RepositoryPromotionStatus;
  promotionEnabled: boolean;
  excluded: boolean;
  profileId: EntityId | null;
  brandIdentityId: EntityId | null;
  provenance: MetricProvenance;
  createdAt: IsoTimestamp;
  updatedAt: IsoTimestamp;
}

export interface ProjectLink {
  label: string;
  url: string;
  type: 'docs' | 'demo' | 'website' | 'video' | 'other';
}

export interface ProjectScreenshot {
  id: EntityId;
  title: string;
  url: string;
  caption?: string;
  sourcePath?: string;
}

export interface CommitSummary {
  sha: string;
  message: string;
  author: string;
  committedAt: IsoTimestamp;
  filesChanged: number;
  url: string;
}

export interface ReleaseSummary {
  id: string;
  tagName: string;
  name: string;
  bodySummary: string;
  publishedAt: IsoTimestamp;
  prerelease: boolean;
  url: string;
}

export interface MilestoneSummary {
  id: string;
  title: string;
  description: string;
  state: 'open' | 'closed';
  dueOn: IsoTimestamp | null;
  progressPercent: number;
}

export interface ProjectPerformanceSummary {
  totalImpressions: number;
  totalEngagements: number;
  totalClicks: number;
  attributedStarsDelta: number;
  topPlatform: Platform | null;
  topCampaignCategory: CampaignCategory | null;
  provenance: MetricProvenance;
  lastEvaluatedAt: IsoTimestamp;
}

export interface ProjectPromotionSettings {
  enabled: boolean;
  preferredPlatforms: Platform[];
  excludedCategories: CampaignCategory[];
  maxPostsPerWeek: number;
  approvalPolicyOverride?: ApprovalPolicyMode;
  allowEvergreen: boolean;
  allowCommunityContributions: boolean;
}

export type ProjectProfileStatus = 'incomplete' | 'ready' | 'stale' | 'archived';

/**
 * Comprehensive structured intelligence profile for a GitHub repository (21 core fields + metadata).
 */
export interface ProjectProfile {
  id: EntityId;
  repositoryId: EntityId;
  status: ProjectProfileStatus;
  // 21 required domain fields
  repoName: string;
  url: string;
  description: string;
  readmeOverview: string;
  mainTechnologies: string[];
  keyFeatures: string[];
  targetAudience: string[];
  projectObjectives: string[];
  useCases: string[];
  documentationLinks: ProjectLink[];
  demoLinks: ProjectLink[];
  screenshots: ProjectScreenshot[];
  recentCommits: CommitSummary[];
  releases: ReleaseSummary[];
  milestones: MilestoneSummary[];
  knownLimitations: string[];
  campaignHistoryIds: EntityId[];
  contentHistoryIds: EntityId[];
  performanceSummary: ProjectPerformanceSummary;
  brandIdentityId: EntityId | null;
  promotionSettings: ProjectPromotionSettings;
  lastScannedAt: IsoTimestamp;
  createdAt: IsoTimestamp;
  updatedAt: IsoTimestamp;
}

export type ProjectEventType =
  | 'push'
  | 'release'
  | 'pull_request_merged'
  | 'milestone_reached'
  | 'star_spike'
  | 'issue_trending'
  | 'readme_updated';

export type ProjectEventStatus =
  | 'detected'
  | 'evaluated'
  | 'campaign_triggered'
  | 'ignored';

export interface ProjectEvent {
  id: EntityId;
  repositoryId: EntityId;
  type: ProjectEventType;
  title: string;
  summary: string;
  significanceScore: number; // 0 - 100
  sourceUrl: string;
  rawPayloadSummary: Record<string, string | number | boolean>;
  status: ProjectEventStatus;
  triggeredCampaignId: EntityId | null;
  occurredAt: IsoTimestamp;
  createdAt: IsoTimestamp;
  updatedAt: IsoTimestamp;
}

// ============================================================================
// 3. Brand, Audience & Community Intelligence Entities
// ============================================================================

export type BrandScope = 'master' | 'project';

export type BrandStatus = 'active' | 'draft' | 'archived';

export interface BrandColorPalette {
  primary: string;
  secondary: string;
  accent: string;
  background: string;
  surface: string;
  textPrimary: string;
  textMuted: string;
}

export interface BrandTypography {
  headingFont: string;
  bodyFont: string;
  monoFont: string;
}

export interface BrandVoiceGuidelines {
  toneKeywords: string[];
  writingStyle: string;
  doList: string[];
  dontList: string[];
  preferredCtaStyle: string;
  antiHypeRules: string[];
}

export interface BrandIdentity {
  id: EntityId;
  scope: BrandScope;
  repositoryId: EntityId | null; // null when scope === 'master'
  inheritsFromMasterId: EntityId | null;
  name: string;
  tagline: string;
  logoUrl: string | null;
  logoSvg: string | null;
  palette: BrandColorPalette;
  typography: BrandTypography;
  voice: BrandVoiceGuidelines;
  visualMotifs: string[];
  status: BrandStatus;
  createdAt: IsoTimestamp;
  updatedAt: IsoTimestamp;
}

export type AudienceProfileStatus = 'active' | 'refining' | 'archived';

export interface AudienceProfile {
  id: EntityId;
  repositoryId: EntityId | null; // null if global persona
  name: string;
  roleTitle: string;
  experienceLevel: 'beginner' | 'intermediate' | 'senior' | 'staff_plus' | 'mixed';
  primaryPlatforms: Platform[];
  technicalInterests: string[];
  painPoints: string[];
  decisionDrivers: string[];
  preferredFormats: string[];
  activeHoursUtc: string[];
  estimatedReachScore: number; // 0 - 100
  status: AudienceProfileStatus;
  createdAt: IsoTimestamp;
  updatedAt: IsoTimestamp;
}

export type CommunityDiscussionStatus =
  | 'discovered'
  | 'researching'
  | 'response_drafted'
  | 'ready_for_review'
  | 'published'
  | 'dismissed';

export interface CommunityDiscussion {
  id: EntityId;
  repositoryId: EntityId;
  platform: Platform;
  communityName: string; // e.g., r/typescript, Hacker News, X thread
  threadTitle: string;
  threadUrl: string;
  authorHandle: string;
  snippet: string;
  relevanceScore: number; // 0 - 100
  sentiment: 'positive' | 'neutral' | 'question' | 'pain_point';
  opportunityType: 'helpful_answer' | 'showcase' | 'comparison' | 'bug_workaround';
  draftedResponse: string | null;
  riskLevel: RiskLevel;
  status: CommunityDiscussionStatus;
  discoveredAt: IsoTimestamp;
  publishedAt: IsoTimestamp | null;
  createdAt: IsoTimestamp;
  updatedAt: IsoTimestamp;
}

// ============================================================================
// 4. Campaign & Content Pipeline Entities
// ============================================================================

export type CampaignStatus =
  | 'draft'
  | 'active'
  | 'paused'
  | 'completed'
  | 'archived';

export interface Campaign {
  id: EntityId;
  repositoryId: EntityId;
  name: string;
  objective: string;
  category: CampaignCategory;
  origin: ContentOrigin;
  triggerEventId: EntityId | null;
  targetPlatforms: Platform[];
  audienceProfileIds: EntityId[];
  brandIdentityId: EntityId | null;
  approvalPolicy: ApprovalPolicyMode;
  status: CampaignStatus;
  startDate: IsoTimestamp;
  endDate: IsoTimestamp | null;
  budgetedPostCount: number;
  publishedPostCount: number;
  utmCampaign: string;
  createdAt: IsoTimestamp;
  updatedAt: IsoTimestamp;
}

export interface CampaignTemplate {
  id: EntityId;
  name: string;
  category: CampaignCategory;
  description: string;
  recommendedPlatforms: Platform[];
  defaultPostCount: number;
  suggestedAngles: string[];
}

export type ContentIdeaStatus =
  | 'proposed'
  | 'approved'
  | 'converted'
  | 'rejected'
  | 'duplicate';

export interface ContentIdea {
  id: EntityId;
  repositoryId: EntityId;
  campaignId: EntityId | null;
  title: string;
  angle: string;
  hookHypothesis: string;
  category: CampaignCategory;
  origin: ContentOrigin;
  targetPlatforms: Platform[];
  sourceEventId: EntityId | null;
  sourceDiscussionId: EntityId | null;
  noveltyScore: number; // 0 - 100
  similarityWarning: string | null;
  status: ContentIdeaStatus;
  createdByAgent: AgentRole;
  createdAt: IsoTimestamp;
  updatedAt: IsoTimestamp;
}

export type ContentFormat =
  | 'single_post'
  | 'thread'
  | 'carousel'
  | 'code_card'
  | 'diagram_explainer'
  | 'video_script'
  | 'long_form_post';

export interface ContentItem {
  id: EntityId;
  repositoryId: EntityId;
  campaignId: EntityId;
  ideaId: EntityId | null;
  title: string;
  coreMessage: string;
  category: CampaignCategory;
  origin: ContentOrigin;
  format: ContentFormat;
  targetPlatforms: Platform[];
  status: PostStatus;
  riskLevel: RiskLevel;
  requiresApproval: boolean;
  approvedBy: string | null;
  approvedAt: IsoTimestamp | null;
  variantIds: EntityId[];
  creativeBatchIds: EntityId[];
  qualityScore: QualityScoreBreakdown | null;
  factCheckStatus: FactCheckStatus;
  createdAt: IsoTimestamp;
  updatedAt: IsoTimestamp;
}

export type ContentVariantStatus =
  | 'draft'
  | 'revising'
  | 'quality_evaluation'
  | 'ready'
  | 'scheduled'
  | 'published'
  | 'rejected';

export interface ContentVariant {
  id: EntityId;
  contentItemId: EntityId;
  platform: Platform;
  headline: string | null;
  bodyCopy: string;
  hashtags: string[];
  callToAction: string;
  utmUrl: string | null;
  characterCount: number;
  selectedAssetIds: EntityId[];
  writingRevisionIds: EntityId[];
  qualityScore: QualityScoreBreakdown | null;
  factCheckStatus: FactCheckStatus;
  status: ContentVariantStatus;
  createdAt: IsoTimestamp;
  updatedAt: IsoTimestamp;
}

// ============================================================================
// 5. Creative, Stitch Design & Writing Revision Entities
// ============================================================================

export type CreativeAssetType =
  | 'carousel_slide'
  | 'social_card'
  | 'architecture_diagram'
  | 'code_snippet_visual'
  | 'release_banner'
  | 'comparison_graphic';

export type CreativeAssetStatus =
  | 'generating'
  | 'draft'
  | 'in_review'
  | 'approved'
  | 'rejected'
  | 'archived';

export type CreativeSourceProvider = 'stitch' | 'svg_engine' | 'uploaded' | 'mock';

export interface CreativeAsset {
  id: EntityId;
  batchId: EntityId;
  repositoryId: EntityId;
  campaignId: EntityId;
  contentItemId: EntityId | null;
  brandIdentityId: EntityId | null;
  title: string;
  type: CreativeAssetType;
  targetPlatform: Platform;
  aspectRatio: '1:1' | '4:5' | '16:9' | '9:16' | '1.91:1';
  width: number;
  height: number;
  imageUrl: string | null;
  svgContent: string | null;
  promptUsed: string;
  sourceProvider: CreativeSourceProvider;
  currentRevisionNumber: number;
  revisionIds: EntityId[];
  evaluationScores: QualityScoreBreakdown | null;
  status: CreativeAssetStatus;
  createdAt: IsoTimestamp;
  updatedAt: IsoTimestamp;
}

export type CreativeBatchStatus =
  | 'queued'
  | 'generating'
  | 'evaluating'
  | 'completed'
  | 'partial_failure'
  | 'failed';

export interface CreativeBatch {
  id: EntityId;
  repositoryId: EntityId;
  campaignId: EntityId;
  contentItemId: EntityId | null;
  name: string;
  briefSummary: string;
  targetPlatforms: Platform[];
  assetIds: EntityId[];
  requestedCount: number;
  completedCount: number;
  status: CreativeBatchStatus;
  createdByAgent: AgentRole;
  createdAt: IsoTimestamp;
  updatedAt: IsoTimestamp;
}

export interface CreativeRevisionMetadata {
  provider: CreativeSourceProvider;
  modelName?: string;
  promptDelta?: string;
  reviewerAgent?: AgentRole;
  durationMs?: number;
}

/**
 * Immutable revision history entry for visual/creative assets.
 */
export interface CreativeRevision {
  readonly id: EntityId;
  readonly assetId: EntityId;
  readonly campaignId: EntityId;
  readonly revisionNumber: number;
  readonly previousImageUrl: string | null;
  readonly previousSvg: string | null;
  readonly newImageUrl: string | null;
  readonly newSvg: string | null;
  readonly changesMade: string[];
  readonly reasonForChange: string;
  readonly evaluationScores: QualityScoreBreakdown;
  readonly metadata: CreativeRevisionMetadata;
  readonly createdAt: IsoTimestamp;
}

export interface PhraseChange {
  before: string;
  after: string;
  reason: string;
}

export interface WritingRevision {
  readonly id: EntityId;
  readonly variantId: EntityId;
  readonly contentItemId: EntityId;
  readonly revisionNumber: number;
  readonly originalCopy: string;
  readonly currentCopy: string;
  readonly revisionReason: string;
  readonly changedPhrases: PhraseChange[];
  readonly hookImproved: boolean;
  readonly humanisationChanges: string[];
  readonly factCheckStatus: FactCheckStatus;
  readonly qualityScoreBefore: number;
  readonly qualityScoreAfter: number;
  readonly reviewerAgent: AgentRole;
  readonly createdAt: IsoTimestamp;
}

// ============================================================================
// 6. Publishing & Account Entities
// ============================================================================

export type PublishingAccountStatus =
  | 'connected'
  | 'disconnected'
  | 'token_expired'
  | 'rate_limited'
  | 'demo_mode';

export interface PublishingAccount {
  id: EntityId;
  platform: Platform;
  handle: string;
  displayName: string;
  profileUrl: string;
  avatarUrl: string | null;
  followerCount: number;
  provenance: MetricProvenance;
  status: PublishingAccountStatus;
  scopes: string[];
  lastSyncedAt: IsoTimestamp;
  createdAt: IsoTimestamp;
  updatedAt: IsoTimestamp;
}

export type ScheduledPostStatus =
  | 'scheduled'
  | 'awaiting_approval'
  | 'publishing'
  | 'published'
  | 'failed'
  | 'paused'
  | 'cancelled';

export interface ScheduledPost {
  id: EntityId;
  repositoryId: EntityId;
  campaignId: EntityId;
  contentItemId: EntityId;
  variantId: EntityId;
  accountId: EntityId;
  platform: Platform;
  scheduledFor: IsoTimestamp;
  timezone: string;
  approvalRequired: boolean;
  approved: boolean;
  approvedBy: string | null;
  retryCount: number;
  maxRetries: number;
  lastError: string | null;
  status: ScheduledPostStatus;
  createdAt: IsoTimestamp;
  updatedAt: IsoTimestamp;
}

export type PublishedPostStatus = 'live' | 'deleted' | 'archived' | 'simulated';

export interface PublishedPost {
  id: EntityId;
  scheduledPostId: EntityId | null;
  repositoryId: EntityId;
  campaignId: EntityId;
  contentItemId: EntityId;
  variantId: EntityId;
  accountId: EntityId;
  platform: Platform;
  externalPostId: string;
  externalUrl: string;
  publishedCopy: string;
  assetUrls: string[];
  utmUrl: string | null;
  provenance: MetricProvenance;
  status: PublishedPostStatus;
  publishedAt: IsoTimestamp;
  createdAt: IsoTimestamp;
  updatedAt: IsoTimestamp;
}

export interface PublishingPolicy {
  mode: ApprovalPolicyMode;
  selectedCampaignIds: EntityId[];
  selectedPlatforms: Platform[];
  highRiskRequiresApproval: boolean;
  quietHoursUtc: { startHour: number; endHour: number } | null;
  maxDailyPostsPerPlatform: Record<Platform, number>;
  updatedAt: IsoTimestamp;
}

// ============================================================================
// 7. Analytics, Attribution & Experimentation Entities
// ============================================================================

export interface AnalyticsSnapshot {
  id: EntityId;
  repositoryId: EntityId | null;
  campaignId: EntityId | null;
  publishedPostId: EntityId | null;
  platform: Platform | 'all';
  periodStart: IsoTimestamp;
  periodEnd: IsoTimestamp;
  impressions: number;
  reach: number;
  likes: number;
  comments: number;
  shares: number;
  saves: number;
  clicks: number;
  engagementRate: number; // percentage 0 - 100
  githubVisits: number;
  starsDelta: number;
  forksDelta: number;
  provenance: MetricProvenance;
  status: 'final' | 'partial' | 'simulated';
  capturedAt: IsoTimestamp;
  createdAt: IsoTimestamp;
  updatedAt: IsoTimestamp;
}

export interface AttributionRecord {
  id: EntityId;
  repositoryId: EntityId;
  campaignId: EntityId;
  publishedPostId: EntityId | null;
  platform: Platform;
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
  utmContent: string;
  utmRepo: string;
  utmPlatform: Platform;
  landingUrl: string;
  attributionMethod: AttributionMethod;
  clicks: number;
  githubReferrals: number;
  estimatedStarsInfluenced: number;
  confidenceScore: number; // 0 - 1
  provenance: MetricProvenance;
  status: 'tracked' | 'inferred' | 'unavailable';
  recordedAt: IsoTimestamp;
  createdAt: IsoTimestamp;
  updatedAt: IsoTimestamp;
}

export type ExperimentStatus =
  | 'draft'
  | 'running'
  | 'insufficient_data'
  | 'paused'
  | 'concluded'
  | 'cancelled';

export interface TwoProportionEvaluation {
  n1: number;
  n2: number;
  conversions1: number;
  conversions2: number;
  p1: number;
  p2: number;
  absoluteEffect: number;
  relativeEffect: number | null;
  ci95Low: number;
  ci95High: number;
  zScore: number;
  pValue: number;
  mde: number;
  power: number;
  isStatisticallySignificant: boolean;
  inconclusiveReason: string | null;
  provenance: MetricProvenance;
}

export interface ExperimentVariantArm {
  id: EntityId;
  label: string;
  description: string;
  contentVariantId: EntityId | null;
  sampleSize: number;
}

export interface Experiment {
  id: EntityId;
  repositoryId: EntityId;
  campaignId: EntityId;
  name: string;
  hypothesis: string;
  variableTested: 'hook' | 'visual_style' | 'cta' | 'posting_time' | 'format' | 'tone';
  primaryMetric: 'engagement_rate' | 'ctr' | 'github_visits' | 'stars_delta';
  arms: ExperimentVariantArm[];
  winningArmId: EntityId | null;
  confidenceLevel: number; // 0 - 1
  evaluation?: TwoProportionEvaluation;
  provenance?: MetricProvenance;
  status: ExperimentStatus;
  startedAt: IsoTimestamp;
  endedAt: IsoTimestamp | null;
  createdAt: IsoTimestamp;
  updatedAt: IsoTimestamp;
}

export interface ExperimentResult {
  id: EntityId;
  experimentId: EntityId;
  armId: EntityId;
  impressions: number;
  engagements: number;
  clicks: number;
  conversionRate: number;
  upliftPercent: number;
  isWinner: boolean;
  statisticalSignificance: number; // 0 - 1
  evaluation?: TwoProportionEvaluation;
  inconclusiveReason?: string | null;
  provenance: MetricProvenance;
  status: 'preliminary' | 'conclusive' | 'inconclusive';
  evaluatedAt: IsoTimestamp;
  createdAt: IsoTimestamp;
  updatedAt: IsoTimestamp;
}

// ============================================================================
// 8. Multi-Agent, Workflow, Integration, Learning & System Entities
// ============================================================================

export type AgentStatus = 'idle' | 'working' | 'waiting' | 'paused' | 'error';

export interface AgentPermissions {
  canPublishExternally: boolean;
  canModifyBrand: boolean;
  canTriggerCampaigns: boolean;
  requiresHumanSignoffForHighRisk: boolean;
}

export interface Agent {
  id: EntityId;
  role: AgentRole;
  displayName: string;
  description: string;
  status: AgentStatus;
  currentTaskId: EntityId | null;
  permissions: AgentPermissions;
  tasksCompleted: number;
  successRate: number; // 0 - 100
  avgLatencyMs: number;
  lastActiveAt: IsoTimestamp;
  createdAt: IsoTimestamp;
  updatedAt: IsoTimestamp;
}

export type AgentTaskStatus =
  | 'queued'
  | 'in_progress'
  | 'awaiting_review'
  | 'completed'
  | 'failed'
  | 'cancelled';

export interface AgentTask {
  id: EntityId;
  agentId: EntityId;
  agentRole: AgentRole;
  workflowExecutionId: EntityId | null;
  repositoryId: EntityId | null;
  campaignId: EntityId | null;
  title: string;
  inputSummary: string;
  outputSummary: string | null;
  priority: 'low' | 'normal' | 'high' | 'urgent';
  status: AgentTaskStatus;
  errorMessage: string | null;
  startedAt: IsoTimestamp | null;
  completedAt: IsoTimestamp | null;
  createdAt: IsoTimestamp;
  updatedAt: IsoTimestamp;
}

export type WorkflowStatus =
  | 'pending'
  | 'running'
  | 'paused'
  | 'completed'
  | 'failed'
  | 'cancelled';

export interface WorkflowStepRecord {
  stepId: string;
  name: string;
  agentRole: AgentRole;
  status: WorkflowStatus;
  startedAt: IsoTimestamp | null;
  completedAt: IsoTimestamp | null;
  summary: string | null;
}

export interface WorkflowExecution {
  id: EntityId;
  name: string;
  triggerType: 'github_event' | 'scheduled_cadence' | 'manual' | 'community_signal';
  repositoryId: EntityId | null;
  campaignId: EntityId | null;
  steps: WorkflowStepRecord[];
  currentStepIndex: number;
  status: WorkflowStatus;
  startedAt: IsoTimestamp;
  completedAt: IsoTimestamp | null;
  createdAt: IsoTimestamp;
  updatedAt: IsoTimestamp;
}

export type IntegrationProvider =
  | 'github'
  | 'google_stitch'
  | 'x_api'
  | 'instagram_graph'
  | 'reddit_api'
  | 'linkedin_api'
  | 'threads_api'
  | 'hackernews'
  | 'llm_provider'
  | 'utm_tracker';

export type IntegrationStatus =
  | 'connected'
  | 'disconnected'
  | 'not_configured'
  | 'configured'
  | 'degraded'
  | 'error'
  | 'simulated';

export interface Integration {
  id: EntityId;
  provider: IntegrationProvider;
  displayName: string;
  category: 'source' | 'design' | 'publishing' | 'ai' | 'analytics';
  status: IntegrationStatus;
  isConfigured: boolean;
  isSimulated: boolean;
  endpointUrl: string | null;
  lastTestedAt: IsoTimestamp | null;
  lastError: string | null;
  configSummary: Record<string, string | boolean | number>;
  createdAt: IsoTimestamp;
  updatedAt: IsoTimestamp;
}

export type LearningRecordStatus = 'candidate' | 'validated' | 'applied' | 'retired';

export interface LearningRecord {
  id: EntityId;
  repositoryId: EntityId | null;
  platform: Platform | 'all';
  category: CampaignCategory | 'all';
  patternTitle: string;
  observation: string;
  recommendation: string;
  confidenceScore: number; // 0 - 1
  sampleCount: number;
  impactMetric: string;
  appliedToCampaignIds: EntityId[];
  provenance: MetricProvenance;
  status: LearningRecordStatus;
  discoveredAt: IsoTimestamp;
  createdAt: IsoTimestamp;
  updatedAt: IsoTimestamp;
}

export type NotificationSeverity = 'info' | 'success' | 'warning' | 'error';

export type NotificationStatus = 'unread' | 'read' | 'archived';

export interface Notification {
  id: EntityId;
  title: string;
  message: string;
  severity: NotificationSeverity;
  category: 'approval' | 'publishing' | 'github' | 'agent' | 'system';
  actionRoute: string | null;
  relatedEntityId: EntityId | null;
  status: NotificationStatus;
  readAt: IsoTimestamp | null;
  createdAt: IsoTimestamp;
  updatedAt: IsoTimestamp;
}

export interface AuditLog {
  id: EntityId;
  actorType: 'user' | 'agent' | 'system';
  actorId: string;
  action: string;
  entityType: string;
  entityId: EntityId | null;
  summary: string;
  metadata: Record<string, string | number | boolean | null>;
  status: 'success' | 'failure' | 'blocked';
  timestamp: IsoTimestamp;
  createdAt: IsoTimestamp;
}

export interface SystemSettings {
  id: EntityId;
  workspaceName: string;
  demoModeEnabled: boolean;
  defaultApprovalPolicy: ApprovalPolicyMode;
  defaultTimezone: string;
  githubAutoScanIntervalMinutes: number;
  maxConcurrentWorkflows: number;
  factCheckRequiredBeforePublish: boolean;
  minQualityScoreThreshold: number; // 0 - 100
  utmTrackingEnabled: boolean;
  updatedBy: string;
  createdAt: IsoTimestamp;
  updatedAt: IsoTimestamp;
}

// ============================================================================
// 9. Supporting Boundary & Adapter Types (for Services & UI)
// ============================================================================

export interface GitHubConnectionStatus {
  connected: boolean;
  username: string | null;
  avatarUrl: string | null;
  scopes: string[];
  rateLimitRemaining: number | null;
  lastSyncedAt: IsoTimestamp | null;
  provenance: MetricProvenance;
}

export interface PipelineStats {
  totalIdeas: number;
  byStatus: Record<PostStatus, number>;
  awaitingApprovalCount: number;
  readyToScheduleCount: number;
  failedCount: number;
}

export interface DuplicateCheckResult {
  isDuplicate: boolean;
  highestSimilarity: number; // 0 - 1
  matchingContentIds: EntityId[];
  reason: string | null;
}

export interface StitchAdapterStatus {
  connected: boolean;
  mode: 'live' | 'mock_adapter' | 'unavailable';
  activeModel: string;
  latencyMs: number | null;
  lastCheckedAt: IsoTimestamp;
}

export interface StitchBrief {
  id: EntityId;
  repositoryId: EntityId;
  campaignId: EntityId;
  contentItemId: EntityId | null;
  brandIdentityId: EntityId | null;
  title: string;
  creativeDirection: string;
  targetPlatforms: Platform[];
  assetTypes: CreativeAssetType[];
  status: 'draft' | 'submitted' | 'generating' | 'completed' | 'failed';
  createdAt: IsoTimestamp;
  updatedAt: IsoTimestamp;
}

export interface IntegrationLog {
  id: EntityId;
  integrationId: EntityId;
  provider: IntegrationProvider;
  level: 'info' | 'warn' | 'error';
  message: string;
  durationMs: number | null;
  timestamp: IsoTimestamp;
}

export interface UtmLink {
  id: EntityId;
  repositoryId: EntityId;
  campaignId: EntityId;
  platform: Platform;
  baseUrl: string;
  fullUrl: string;
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
  utmContent: string;
  createdAt: IsoTimestamp;
}

export interface AttributionSummary {
  totalTrackedClicks: number;
  directAttributedVisits: number;
  inferredAttributedVisits: number;
  unavailableCount: number;
  topConvertingPlatform: Platform | null;
  topConvertingCampaignId: EntityId | null;
  provenance: MetricProvenance;
}

export interface OverviewMetrics {
  activeRepositories: number;
  activeCampaigns: number;
  scheduledPosts: number;
  publishedPosts30d: number;
  totalImpressions30d: number;
  avgEngagementRate: number;
  attributedClicks30d: number;
  pendingApprovals: number;
  provenance: MetricProvenance;
  capturedAt: IsoTimestamp;
}

export interface SocialAnalytics {
  platform: Platform | 'all';
  impressions: number;
  engagements: number;
  clicks: number;
  engagementRate: number;
  snapshots: AnalyticsSnapshot[];
  provenance: MetricProvenance;
}

export interface GitHubAnalytics {
  repositoryId: EntityId | 'all';
  totalStars: number;
  starsDelta30d: number;
  totalForks: number;
  forksDelta30d: number;
  referralVisits30d: number;
  provenance: MetricProvenance;
}

export interface DimensionComparison {
  dimension: 'platform' | 'category' | 'origin' | 'repository';
  rows: Array<{
    key: string;
    label: string;
    postsCount: number;
    impressions: number;
    engagements: number;
    clicks: number;
    engagementRate: number;
    provenance: MetricProvenance;
  }>;
}

export interface LearningPattern {
  id: EntityId;
  title: string;
  description: string;
  platforms: Platform[];
  confidenceScore: number;
  upliftEstimatePercent: number;
  provenance: MetricProvenance;
}

// ============================================================================
// 10. Shared Knowledge Memory Boundary Interfaces
// ============================================================================

export interface ProjectMemory {
  repositoryId: EntityId;
  profile: ProjectProfile;
  recentEvents: ProjectEvent[];
  activeCampaignIds: EntityId[];
  knownTechnicalConstraints: string[];
  lastSyncedAt: IsoTimestamp;
}

export interface BrandMemory {
  masterIdentity: BrandIdentity;
  projectIdentities: Record<EntityId, BrandIdentity>;
  resolvedToneRules: string[];
  forbiddenClaims: string[];
  lastUpdatedAt: IsoTimestamp;
}

export interface AudienceMemory {
  profiles: AudienceProfile[];
  activeDiscussions: CommunityDiscussion[];
  topResonatingTopics: string[];
  platformTimingPreferences: Record<Platform, string[]>;
  lastUpdatedAt: IsoTimestamp;
}

export interface ContentMemory {
  recentIdeas: ContentIdea[];
  recentItems: ContentItem[];
  publishedPostFingerprints: Array<{
    contentItemId: EntityId;
    repositoryId: EntityId;
    angleSummary: string;
    publishedAt: IsoTimestamp;
  }>;
  topPerformingHooks: string[];
  lastUpdatedAt: IsoTimestamp;
}

export interface LearningMemory {
  validatedRecords: LearningRecord[];
  activeExperiments: Experiment[];
  recentResults: ExperimentResult[];
  platformPlaybooks: Record<Platform, string[]>;
  lastUpdatedAt: IsoTimestamp;
}

export interface SharedKnowledgeMemory {
  project: ProjectMemory;
  brand: BrandMemory;
  audience: AudienceMemory;
  content: ContentMemory;
  learning: LearningMemory;
}
