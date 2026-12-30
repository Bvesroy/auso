import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Bot,
  CalendarClock,
  CheckCircle2,
  ExternalLink,
  FolderGit2,
  GitBranch,
  Layers,
  Megaphone,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import {
  Badge,
  BarChart,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  LineChart,
  MetricCard,
  PageHeader,
  ProvenanceBadge,
  Sparkline,
  StatusPill,
} from '@/components/ui';
import { useServices } from '@/context/ServicesContext';
import type {
  Agent,
  AnalyticsSnapshot,
  AttributionRecord,
  AttributionSummary,
  Campaign,
  ContentIdea,
  ContentItem,
  ContentVariant,
  CreativeAsset,
  DimensionComparison,
  GitHubAnalytics,
  IntegrationLog,
  MetricProvenance,
  Notification,
  OverviewMetrics,
  ProjectEvent,
  PublishedPost,
  PublishingAccount,
  PublishingPolicy,
  Repository,
  ScheduledPost,
  SocialAnalytics,
  SystemSettings,
  WorkflowExecution,
} from '@/types/domain';
import {
  buildUnifiedActivityStream,
  formatRelativeTime,
  formatShortDate,
  type ActivitySeverity,
} from './activityUtils';

interface OverviewState {
  settings: SystemSettings | null;
  policy: PublishingPolicy | null;
  agents: Agent[];
  repositories: Repository[];
  campaigns: Campaign[];
  ideas: ContentIdea[];
  contentItems: ContentItem[];
  creativeAssets: CreativeAsset[];
  variants: ContentVariant[];
  accounts: PublishingAccount[];
  scheduledPosts: ScheduledPost[];
  publishedPosts: PublishedPost[];
  overviewMetrics: OverviewMetrics | null;
  socialAnalytics: SocialAnalytics | null;
  githubAnalytics: GitHubAnalytics | null;
  platformComparison: DimensionComparison | null;
  attributionSummary: AttributionSummary | null;
  attributionRecords: AttributionRecord[];
  repoEvents: ProjectEvent[];
  workflowExecutions: WorkflowExecution[];
  integrationLogs: IntegrationLog[];
  notifications: Notification[];
  simulated: boolean;
}

const SEVERITY_VARIANT: Record<ActivitySeverity, 'info' | 'success' | 'warning' | 'danger'> = {
  info: 'info',
  success: 'success',
  warning: 'warning',
  error: 'danger',
};

function formatCompactNumber(n: number): string {
  if (Math.abs(n) >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (Math.abs(n) >= 1_000) return `${(n / 1_000).toFixed(1)}k`;
  return n.toLocaleString();
}

export function OverviewPage() {
  const services = useServices();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [state, setState] = useState<OverviewState | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [
        settingsRes,
        policyRes,
        agentsRes,
        reposRes,
        campaignsRes,
        ideasRes,
        itemsRes,
        assetsRes,
        variantsRes,
        accountsRes,
        scheduledRes,
        publishedRes,
        overviewRes,
        socialRes,
        githubAnalyticsRes,
        platformCompRes,
        attrSummaryRes,
        attrRecordsRes,
        repoEventsRes,
        workflowsRes,
        logsRes,
        notificationsRes,
      ] = await Promise.all([
        services.settings.getSettings(),
        services.publishing.getPolicy(),
        services.agents.listAgents(),
        services.repositories.list(),
        services.campaigns.list(),
        services.content.listIdeas(),
        services.content.listItems(),
        services.creative.listAssets(),
        services.writing.listVariants(),
        services.publishing.listAccounts(),
        services.publishing.listScheduledPosts(),
        services.publishing.listPublishedPosts(),
        services.analytics.getOverviewMetrics(),
        services.analytics.getSocialAnalytics(),
        services.analytics.getGitHubAnalytics('all'),
        services.analytics.compareByDimension('platform'),
        services.attribution.getAttributionSummary(),
        services.attribution.listRecords(),
        services.github.getRepoEvents({ limit: 25 }),
        services.workflows.listExecutions(),
        services.integrations.getLogs(undefined, 20),
        services.notifications.list(),
      ]);

      setState({
        settings: settingsRes.data,
        policy: policyRes.data,
        agents: agentsRes.data,
        repositories: reposRes.data,
        campaigns: campaignsRes.data,
        ideas: ideasRes.data,
        contentItems: itemsRes.data,
        creativeAssets: assetsRes.data,
        variants: variantsRes.data,
        accounts: accountsRes.data,
        scheduledPosts: scheduledRes.data,
        publishedPosts: publishedRes.data,
        overviewMetrics: overviewRes.data,
        socialAnalytics: socialRes.data,
        githubAnalytics: githubAnalyticsRes.data,
        platformComparison: platformCompRes.data,
        attributionSummary: attrSummaryRes.data,
        attributionRecords: attrRecordsRes.data,
        repoEvents: repoEventsRes.data,
        workflowExecutions: workflowsRes.data,
        integrationLogs: logsRes.data,
        notifications: notificationsRes.data,
        simulated:
          settingsRes.simulated ||
          overviewRes.simulated ||
          Boolean(settingsRes.data?.demoModeEnabled),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load command overview.');
    } finally {
      setLoading(false);
    }
  }, [services]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const projectStats = useMemo(() => {
    if (!state) return null;
    const now = Date.now();
    const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
    const fourteenDaysMs = 14 * 24 * 60 * 60 * 1000;

    const connected = state.repositories.length;
    const active = state.repositories.filter(
      (r) => r.promotionEnabled && !r.excluded,
    ).length;
    const newlyDiscovered = state.repositories.filter(
      (r) => now - Date.parse(r.createdAt) <= fourteenDaysMs,
    ).length;
    const recentlyUpdated = state.repositories.filter(
      (r) => now - Date.parse(r.lastCommitAt) <= sevenDaysMs,
    ).length;
    const awaitingAnalysis = state.repositories.filter(
      (r) => !r.profileId || r.promotionStatus === 'pending_review',
    ).length;

    return { connected, active, newlyDiscovered, recentlyUpdated, awaitingAnalysis };
  }, [state]);

  const campaignStats = useMemo(() => {
    if (!state) return null;
    const now = Date.now();
    const active = state.campaigns.filter((c) => c.status === 'active').length;
    const preparing = state.campaigns.filter((c) => c.status === 'draft').length;
    const published = state.campaigns.filter(
      (c) => c.publishedPostCount > 0 || c.status === 'completed',
    ).length;
    const upcoming = state.campaigns.filter(
      (c) =>
        (c.status === 'active' || c.status === 'draft') &&
        Date.parse(c.startDate) > now,
    ).length;
    const pausedCampaignIds = new Set(
      state.campaigns.filter((c) => c.status === 'paused').map((c) => c.id),
    );
    const approvalCampaignIds = new Set(
      state.contentItems
        .filter((i) => i.requiresApproval && !i.approvedAt)
        .map((i) => i.campaignId),
    );
    const requiringAttention = new Set([
      ...pausedCampaignIds,
      ...approvalCampaignIds,
    ]).size;

    return { active, preparing, published, upcoming, requiringAttention };
  }, [state]);

  const contentStats = useMemo(() => {
    if (!state) return null;
    const ideasGenerated = state.ideas.length;
    const designsGenerated = state.creativeAssets.length;
    const copyVariations = state.variants.length;
    const awaitingEvaluation = state.contentItems.filter(
      (i) =>
        i.status === 'quality_evaluation' ||
        (i.requiresApproval && !i.approvedAt),
    ).length;
    const scheduled = state.scheduledPosts.filter(
      (p) => p.status === 'scheduled' || p.status === 'awaiting_approval',
    ).length;
    const published = state.publishedPosts.length;
    const failed =
      state.scheduledPosts.filter((p) => p.status === 'failed').length +
      state.contentItems.filter((i) => i.status === 'failed').length;

    return {
      ideasGenerated,
      designsGenerated,
      copyVariations,
      awaitingEvaluation,
      scheduled,
      published,
      failed,
    };
  }, [state]);

  const growthCards = useMemo(() => {
    if (!state) return [];
    const snapshots: AnalyticsSnapshot[] = state.socialAnalytics?.snapshots ?? [];
    const reachTotal = snapshots.reduce((sum, s) => sum + s.reach, 0);
    const impressionsTotal =
      state.overviewMetrics?.totalImpressions30d ??
      state.socialAnalytics?.impressions ??
      0;
    const engagementsTotal = state.socialAnalytics?.engagements ?? 0;
    const clicksTotal =
      state.socialAnalytics?.clicks ??
      state.attributionSummary?.totalTrackedClicks ??
      0;
    const githubReferrals = state.githubAnalytics?.referralVisits30d ?? 0;
    const totalStars = state.githubAnalytics?.totalStars ?? 0;
    const starsDelta = state.githubAnalytics?.starsDelta30d ?? 0;
    const totalForks = state.githubAnalytics?.totalForks ?? 0;
    const forksDelta = state.githubAnalytics?.forksDelta30d ?? 0;
    const attributedConversions =
      state.attributionRecords.reduce(
        (sum, r) => sum + r.estimatedStarsInfluenced,
        0,
      ) ||
      (state.attributionSummary
        ? state.attributionSummary.directAttributedVisits +
          state.attributionSummary.inferredAttributedVisits
        : 0);

    const socialProv: MetricProvenance =
      state.socialAnalytics?.provenance ?? 'demo';
    const ghProv: MetricProvenance =
      state.githubAnalytics?.provenance ?? 'estimated';
    const attrProv: MetricProvenance =
      state.attributionSummary?.provenance ?? 'estimated';

    const candidates: Array<{
      id: string;
      label: string;
      value: string;
      subtitle?: string;
      provenance: MetricProvenance;
      rawValue: number;
    }> = [
      {
        id: 'reach',
        label: 'Total Reach',
        value: formatCompactNumber(reachTotal),
        subtitle: 'Unique accounts reached',
        provenance: socialProv,
        rawValue: reachTotal,
      },
      {
        id: 'impressions',
        label: 'Impressions (30d)',
        value: formatCompactNumber(impressionsTotal),
        subtitle: 'Cross-platform views',
        provenance: state.overviewMetrics?.provenance ?? socialProv,
        rawValue: impressionsTotal,
      },
      {
        id: 'engagement',
        label: 'Engagements',
        value: formatCompactNumber(engagementsTotal),
        subtitle: state.socialAnalytics
          ? `${state.socialAnalytics.engagementRate}% avg rate`
          : undefined,
        provenance: socialProv,
        rawValue: engagementsTotal,
      },
      {
        id: 'clicks',
        label: 'Link Clicks',
        value: formatCompactNumber(clicksTotal),
        subtitle: 'UTM & tracked clicks',
        provenance: socialProv,
        rawValue: clicksTotal,
      },
      {
        id: 'github_referrals',
        label: 'GitHub Referrals',
        value: formatCompactNumber(githubReferrals),
        subtitle: 'Repo visits from social',
        provenance: ghProv,
        rawValue: githubReferrals,
      },
      {
        id: 'stars',
        label: 'GitHub Stars',
        value: formatCompactNumber(totalStars),
        subtitle: starsDelta > 0 ? `+${starsDelta} in 30d` : undefined,
        provenance: ghProv,
        rawValue: totalStars,
      },
      {
        id: 'forks',
        label: 'GitHub Forks',
        value: formatCompactNumber(totalForks),
        subtitle: forksDelta > 0 ? `+${forksDelta} in 30d` : undefined,
        provenance: ghProv,
        rawValue: totalForks,
      },
      {
        id: 'conversions',
        label: 'Attributed Conversions',
        value: formatCompactNumber(attributedConversions),
        subtitle: 'Influenced stars & visits',
        provenance: attrProv,
        rawValue: attributedConversions,
      },
    ];

    // Only display metrics with actual non-zero data
    return candidates.filter((c) => c.rawValue > 0);
  }, [state]);

  const growthLineSeries = useMemo(() => {
    const snapshots = state?.socialAnalytics?.snapshots ?? [];
    if (snapshots.length === 0) return [];

    const byDate = new Map<
      string,
      { label: string; impressions: number; engagements: number; clicks: number; ts: number }
    >();

    for (const snap of snapshots) {
      const dateKey = snap.capturedAt.slice(0, 10);
      const existing = byDate.get(dateKey) ?? {
        label: formatShortDate(snap.capturedAt),
        impressions: 0,
        engagements: 0,
        clicks: 0,
        ts: Date.parse(snap.capturedAt),
      };
      existing.impressions += snap.impressions;
      existing.engagements +=
        snap.likes + snap.comments + snap.shares + snap.saves;
      existing.clicks += snap.clicks;
      byDate.set(dateKey, existing);
    }

    const sorted = Array.from(byDate.values()).sort((a, b) => a.ts - b.ts);
    return [
      {
        name: 'Impressions',
        color: 'var(--accent-primary)',
        points: sorted.map((d) => ({ label: d.label, value: d.impressions })),
      },
      {
        name: 'Engagements',
        color: 'var(--status-success)',
        points: sorted.map((d) => ({ label: d.label, value: d.engagements })),
      },
      {
        name: 'Clicks',
        color: 'var(--status-warning)',
        points: sorted.map((d) => ({ label: d.label, value: d.clicks })),
      },
    ];
  }, [state]);

  const platformBarData = useMemo(() => {
    const rows = state?.platformComparison?.rows ?? [];
    return rows.map((row) => ({
      label: row.label,
      value: row.impressions,
      secondaryValue: row.engagements,
    }));
  }, [state]);

  const postsPerPlatform = useMemo(() => {
    if (!state) return new Map<string, number>();
    const map = new Map<string, number>();
    for (const post of state.publishedPosts) {
      map.set(post.platform, (map.get(post.platform) ?? 0) + 1);
    }
    return map;
  }, [state]);

  const timelineEvents = useMemo(() => {
    if (!state) return [];
    return buildUnifiedActivityStream({
      repositories: state.repositories,
      repoEvents: state.repoEvents,
      workflowExecutions: state.workflowExecutions,
      publishedPosts: state.publishedPosts,
      integrationLogs: state.integrationLogs,
      notifications: state.notifications,
    }).slice(0, 10);
  }, [state]);

  if (loading && !state) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Command Centre"
          description="Autonomous GitHub social growth engine overview."
        />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, idx) => (
            <Card key={idx} className="h-24 animate-pulse bg-[var(--bg-elevated)]" />
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-6">
        <PageHeader title="Command Centre" />
        <EmptyState
          icon={<AlertTriangle className="h-5 w-5 text-[var(--status-danger)]" />}
          title="Unable to load Command Centre"
          description={error}
          action={
            <Button variant="primary" onClick={() => void loadData()}>
              Retry
            </Button>
          }
        />
      </div>
    );
  }

  if (!state) return null;

  const activePolicyMode =
    state.policy?.mode ?? state.settings?.defaultApprovalPolicy ?? 'autonomous';
  const workingAgents = state.agents.filter(
    (a) => a.status === 'working' || a.status === 'waiting',
  ).length;
  const errorAgents = state.agents.filter((a) => a.status === 'error').length;
  const connectedPlatformsCount = state.accounts.filter(
    (a) => a.status === 'connected' || a.status === 'demo_mode',
  ).length;

  const impressionSparkValues =
    growthLineSeries[0]?.points.map((p) => p.value) ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Command Centre"
        description="Real-time operational overview across repositories, campaigns, content pipeline, agents, and growth."
        badge={
          <Badge variant={state.simulated ? 'info' : 'success'} dot>
            {state.simulated ? 'Simulated Mode' : 'Live Engine'}
          </Badge>
        }
        actions={
          <Button
            variant="secondary"
            size="sm"
            icon={<RefreshCw className="h-3.5 w-3.5" />}
            loading={loading}
            onClick={() => void loadData()}
          >
            Refresh
          </Button>
        }
      />

      {/* Engine Health Summary Banner */}
      <Card className="border-[var(--border-subtle)] bg-[var(--bg-surface)]">
        <CardContent className="flex flex-col gap-3 py-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--accent-subtle)] text-[var(--accent-primary)]">
              <ShieldCheck className="h-4 w-4" />
            </div>
            <div className="space-y-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-semibold text-[var(--text-primary)]">
                  {state.settings?.workspaceName ?? 'AUSO Growth Engine'}
                </span>
                <Badge variant="default">
                  Policy: {activePolicyMode.replace(/_/g, ' ')}
                </Badge>
                <Badge variant={errorAgents > 0 ? 'danger' : 'success'} dot>
                  {workingAgents} active / {state.agents.length} agents
                </Badge>
              </div>
              <p className="text-xs text-[var(--text-secondary)]">
                {state.simulated
                  ? 'Simulated mode is active — metrics and publishing actions run against deterministic sandbox adapters without external side effects.'
                  : 'Engine operating in live mode with autonomous orchestration enabled.'}
              </p>
            </div>
          </div>

          {impressionSparkValues.length >= 2 && (
            <div className="flex items-center gap-3 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-1.5">
              <div className="text-right">
                <div className="text-[10px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
                  30d Trend
                </div>
                <div className="text-xs font-semibold tabular-nums text-[var(--text-primary)]">
                  {formatCompactNumber(
                    state.overviewMetrics?.totalImpressions30d ?? 0,
                  )}{' '}
                  views
                </div>
              </div>
              <Sparkline values={impressionSparkValues} width={88} height={26} />
            </div>
          )}
        </CardContent>
      </Card>

      {/* Growth Statistics (Only metrics with data, ProvenanceBadge on every MetricCard) */}
      {growthCards.length > 0 && (
        <section aria-labelledby="growth-stats-heading" className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2
              id="growth-stats-heading"
              className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]"
            >
              <TrendingUp className="h-3.5 w-3.5" />
              <span>Growth &amp; Attribution</span>
            </h2>
            <span className="text-[11px] text-[var(--text-muted)]">
              Showing {growthCards.length} active metrics with verified provenance
            </span>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {growthCards.map((card) => (
              <MetricCard
                key={card.id}
                label={card.label}
                value={card.value}
                subtitle={card.subtitle}
                provenance={card.provenance}
              />
            ))}
          </div>
        </section>
      )}

      {/* Domain Operational Summaries: Projects, Campaigns, Content */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Project Statistics */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <FolderGit2 className="h-4 w-4 text-[var(--accent-primary)]" />
                <span>Projects</span>
              </CardTitle>
              <Badge variant="neutral">
                {projectStats?.connected ?? 0} repos
              </Badge>
            </div>
            <CardDescription>
              Connected GitHub repositories &amp; discovery state
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5 text-xs">
            <StatRow label="Connected Repositories" value={projectStats?.connected ?? 0} />
            <StatRow label="Active Promotion" value={projectStats?.active ?? 0} tone="success" />
            <StatRow label="Newly Discovered (14d)" value={projectStats?.newlyDiscovered ?? 0} tone="info" />
            <StatRow label="Recently Updated (7d)" value={projectStats?.recentlyUpdated ?? 0} />
            <StatRow
              label="Awaiting Analysis"
              value={projectStats?.awaitingAnalysis ?? 0}
              tone={projectStats && projectStats.awaitingAnalysis > 0 ? 'warning' : 'neutral'}
            />
          </CardContent>
        </Card>

        {/* Campaign Statistics */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <Megaphone className="h-4 w-4 text-[var(--accent-primary)]" />
                <span>Campaigns</span>
              </CardTitle>
              <Badge variant="neutral">
                {state.campaigns.length} total
              </Badge>
            </div>
            <CardDescription>
              Autonomous &amp; scheduled promotional initiatives
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5 text-xs">
            <StatRow label="Active Campaigns" value={campaignStats?.active ?? 0} tone="success" />
            <StatRow label="Preparing (Draft)" value={campaignStats?.preparing ?? 0} tone="info" />
            <StatRow label="Published / Completed" value={campaignStats?.published ?? 0} />
            <StatRow label="Upcoming Starts" value={campaignStats?.upcoming ?? 0} />
            <StatRow
              label="Requiring Attention"
              value={campaignStats?.requiringAttention ?? 0}
              tone={
                campaignStats && campaignStats.requiringAttention > 0
                  ? 'warning'
                  : 'neutral'
              }
            />
          </CardContent>
        </Card>

        {/* Content Pipeline Statistics */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <Layers className="h-4 w-4 text-[var(--accent-primary)]" />
                <span>Content Pipeline</span>
              </CardTitle>
              <Badge variant="neutral">
                {state.contentItems.length} items
              </Badge>
            </div>
            <CardDescription>
              Ideas, Stitch visuals, copy variants &amp; queue state
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            <StatRow label="Ideas Generated" value={contentStats?.ideasGenerated ?? 0} />
            <StatRow label="Designs Generated" value={contentStats?.designsGenerated ?? 0} />
            <StatRow label="Copy Variations" value={contentStats?.copyVariations ?? 0} />
            <StatRow
              label="Awaiting Evaluation"
              value={contentStats?.awaitingEvaluation ?? 0}
              tone={
                contentStats && contentStats.awaitingEvaluation > 0
                  ? 'warning'
                  : 'neutral'
              }
            />
            <StatRow label="Scheduled Posts" value={contentStats?.scheduled ?? 0} tone="info" />
            <StatRow label="Published Posts" value={contentStats?.published ?? 0} tone="success" />
            <StatRow
              label="Failed"
              value={contentStats?.failed ?? 0}
              tone={contentStats && contentStats.failed > 0 ? 'danger' : 'neutral'}
            />
          </CardContent>
        </Card>
      </div>

      {/* Charts: Growth Trajectory & Platform Breakdown */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <CardTitle>Growth Trajectory</CardTitle>
              <ProvenanceBadge
                provenance={state.socialAnalytics?.provenance ?? 'demo'}
              />
            </div>
            <CardDescription>
              Impressions, engagements, and tracked clicks across recent snapshots
            </CardDescription>
          </CardHeader>
          <CardContent>
            <LineChart series={growthLineSeries} height={220} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <CardTitle>Platform Breakdown</CardTitle>
              <ProvenanceBadge
                provenance={state.socialAnalytics?.provenance ?? 'demo'}
              />
            </div>
            <CardDescription>
              Impressions (primary) vs engagements (secondary) by channel
            </CardDescription>
          </CardHeader>
          <CardContent>
            <BarChart data={platformBarData} height={220} />
          </CardContent>
        </Card>
      </div>

      {/* Platform Statistics & Chronological Activity Timeline */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
        {/* Platform Accounts & Performance */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-[var(--accent-primary)]" />
                <span>Connected Platforms</span>
              </CardTitle>
              <Badge variant="neutral">
                {connectedPlatformsCount}/{state.accounts.length} active
              </Badge>
            </div>
            <CardDescription>
              Account health, posts published, and engagement rate
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {state.accounts.length === 0 ? (
              <EmptyState
                title="No platforms connected"
                description="Connect a social publishing account to see channel performance."
              />
            ) : (
              <div className="divide-y divide-[var(--border-subtle)]">
                {state.accounts.map((account) => {
                  const perf = state.platformComparison?.rows.find(
                    (r) => r.key === account.platform,
                  );
                  const publishedCount =
                    postsPerPlatform.get(account.platform) ?? perf?.postsCount ?? 0;
                  return (
                    <div
                      key={account.id}
                      className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold uppercase text-[var(--text-primary)]">
                            {account.platform}
                          </span>
                          <span className="truncate text-xs text-[var(--text-secondary)]">
                            {account.handle}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 text-[11px] text-[var(--text-muted)] tabular-nums">
                          <span>{publishedCount} posts</span>
                          {perf && (
                            <>
                              <span>•</span>
                              <span>{formatCompactNumber(perf.impressions)} impr</span>
                              <span>•</span>
                              <span>{perf.engagementRate}% eng</span>
                            </>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <ProvenanceBadge provenance={account.provenance} />
                        <StatusPill status={account.status} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Chronological Activity Timeline */}
        <Card className="lg:col-span-3">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <Activity className="h-4 w-4 text-[var(--accent-primary)]" />
                <span>Recent Activity Timeline</span>
              </CardTitle>
              <Badge variant="neutral">{timelineEvents.length} recent</Badge>
            </div>
            <CardDescription>
              Chronological stream of GitHub events, agent workflows, publishing &amp; system logs
            </CardDescription>
          </CardHeader>
          <CardContent>
            {timelineEvents.length === 0 ? (
              <EmptyState
                icon={<CalendarClock className="h-5 w-5" />}
                title="No activity recorded yet"
                description="Repository events, agent workflows, and publishing logs will appear here."
              />
            ) : (
              <ol className="space-y-3">
                {timelineEvents.map((ev) => (
                  <li
                    key={ev.id}
                    className="flex items-start justify-between gap-3 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/40 px-3 py-2.5"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant={SEVERITY_VARIANT[ev.severity]} dot>
                          {ev.category}
                        </Badge>
                        {ev.repositoryName && (
                          <span className="inline-flex items-center gap-1 rounded bg-[var(--bg-elevated)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-secondary)]">
                            <GitBranch className="h-2.5 w-2.5" />
                            {ev.repositoryName}
                          </span>
                        )}
                        {ev.statusLabel && <StatusPill status={ev.statusLabel} />}
                      </div>
                      <p className="text-xs font-medium text-[var(--text-primary)]">
                        {ev.title}
                      </p>
                      <p className="text-[11px] text-[var(--text-secondary)] line-clamp-2">
                        {ev.description}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1 text-[11px] text-[var(--text-muted)]">
                      <span className="font-mono tabular-nums">
                        {formatRelativeTime(ev.timestamp)}
                      </span>
                      <span className="inline-flex items-center gap-1 text-[10px]">
                        <Bot className="h-3 w-3" />
                        {ev.actor}
                      </span>
                      {ev.sourceUrl && (
                        <a
                          href={ev.sourceUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-0.5 text-[10px] text-[var(--accent-primary)] hover:underline"
                        >
                          <span>View</span>
                          <ExternalLink className="h-2.5 w-2.5" />
                        </a>
                      )}
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Agent Roster Quick Strip */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-[var(--accent-primary)]" />
              <span>Multi-Agent Fleet Status</span>
            </CardTitle>
            <Badge variant="neutral">{state.agents.length} specialized agents</Badge>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5">
            {state.agents.slice(0, 10).map((agent) => (
              <div
                key={agent.id}
                className="flex items-center justify-between gap-2 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/40 px-2.5 py-2"
              >
                <div className="min-w-0">
                  <div className="truncate text-xs font-medium text-[var(--text-primary)]">
                    {agent.displayName}
                  </div>
                  <div className="text-[10px] font-mono text-[var(--text-muted)] tabular-nums">
                    {agent.tasksCompleted} tasks • {agent.successRate}%
                  </div>
                </div>
                <StatusPill status={agent.status} />
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

interface StatRowProps {
  label: string;
  value: number;
  tone?: 'neutral' | 'success' | 'warning' | 'danger' | 'info';
}

function StatRow({ label, value, tone = 'neutral' }: StatRowProps) {
  const toneClass =
    tone === 'success'
      ? 'text-[var(--status-success)]'
      : tone === 'warning'
        ? 'text-[var(--status-warning)]'
        : tone === 'danger'
          ? 'text-[var(--status-danger)]'
          : tone === 'info'
            ? 'text-[var(--status-info)]'
            : 'text-[var(--text-primary)]';

  return (
    <div className="flex items-center justify-between border-b border-[var(--border-subtle)]/60 pb-1.5 last:border-b-0 last:pb-0">
      <span className="text-[var(--text-secondary)]">{label}</span>
      <span className={`font-mono font-semibold tabular-nums ${toneClass}`}>
        {value.toLocaleString()}
      </span>
    </div>
  );
}
