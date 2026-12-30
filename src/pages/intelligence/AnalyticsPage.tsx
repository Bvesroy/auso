import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  BarChart3,
  Download,
  ExternalLink,
  Eye,
  GitFork,
  Heart,
  Link2,
  MessageSquare,
  MousePointerClick,
  RefreshCw,
  Share2,
  Star,
  Video,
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
  DataTable,
  EmptyState,
  LineChart,
  MetricCard,
  PageHeader,
  ProvenanceBadge,
  Select,
  Tabs,
  type DataTableColumn,
  type SelectOption,
} from '@/components/ui';
import { useServices } from '@/context/ServicesContext';
import type {
  AnalyticsSnapshot,
  AttributionRecord,
  Campaign,
  ContentItem,
  ContentVariant,
  CreativeAsset,
  GitHubAnalytics,
  MetricProvenance,
  Platform,
  Repository,
} from '@/types/domain';
import type { DateRangeFilter } from '@/types/services';

type TimeRangeKey = '7d' | '14d' | '30d' | '90d' | 'all';
type ComparisonDimensionKey =
  | 'project'
  | 'campaign'
  | 'platform'
  | 'content_category'
  | 'visual_style'
  | 'writing_approach'
  | 'language';

interface ComparisonRow {
  key: string;
  label: string;
  postsCount: number;
  impressions: number;
  reach: number;
  engagements: number;
  clicks: number;
  ctr: number;
  engagementRate: number;
  provenance: MetricProvenance;
}

const TIME_RANGE_OPTIONS: SelectOption[] = [
  { value: '7d', label: 'Last 7 days' },
  { value: '14d', label: 'Last 14 days' },
  { value: '30d', label: 'Last 30 days' },
  { value: '90d', label: 'Last 90 days' },
  { value: 'all', label: 'All time' },
];

const DIMENSION_OPTIONS: SelectOption[] = [
  { value: 'project', label: 'Project' },
  { value: 'campaign', label: 'Campaign' },
  { value: 'platform', label: 'Platform' },
  { value: 'content_category', label: 'Content Category' },
  { value: 'visual_style', label: 'Visual Style' },
  { value: 'writing_approach', label: 'Writing Approach' },
  { value: 'language', label: 'Language' },
];

function computeDateRange(range: TimeRangeKey): DateRangeFilter | undefined {
  if (range === 'all') return undefined;
  const daysMap: Record<Exclude<TimeRangeKey, 'all'>, number> = {
    '7d': 7,
    '14d': 14,
    '30d': 30,
    '90d': 90,
  };
  const end = new Date();
  const start = new Date(end.getTime() - daysMap[range] * 86_400_000);
  return {
    startDate: start.toISOString(),
    endDate: end.toISOString(),
  };
}

function formatNumber(n: number): string {
  return n.toLocaleString();
}

function formatLabel(raw: string): string {
  return raw
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function AnalyticsPage() {
  const services = useServices();

  const [timeRange, setTimeRange] = useState<TimeRangeKey>('30d');
  const [dimension, setDimension] = useState<ComparisonDimensionKey>('platform');
  const [selectedRepoId, setSelectedRepoId] = useState<string>('all');
  const [selectedPlatform, setSelectedPlatform] = useState<Platform | 'all'>('all');
  const [activeTab, setActiveTab] = useState<string>('overview');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [snapshots, setSnapshots] = useState<AnalyticsSnapshot[]>([]);
  const [githubAnalytics, setGithubAnalytics] = useState<GitHubAnalytics | null>(null);
  const [repositories, setRepositories] = useState<Repository[]>([]);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [contentItems, setContentItems] = useState<ContentItem[]>([]);
  const [variants, setVariants] = useState<ContentVariant[]>([]);
  const [creativeAssets, setCreativeAssets] = useState<CreativeAsset[]>([]);
  const [attributionRecords, setAttributionRecords] = useState<AttributionRecord[]>([]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const range = computeDateRange(timeRange);
      const queryFilter = {
        ...range,
        repositoryId: selectedRepoId === 'all' ? undefined : selectedRepoId,
        platform: selectedPlatform,
      };

      const [
        socialRes,
        ghRes,
        repoRes,
        campRes,
        itemRes,
        varRes,
        assetRes,
        attrRes,
      ] = await Promise.all([
        services.analytics.getSocialAnalytics(queryFilter),
        services.analytics.getGitHubAnalytics(selectedRepoId, range),
        services.repositories.list(),
        services.campaigns.list(),
        services.content.listItems(),
        services.writing.listVariants(),
        services.creative.listAssets(),
        services.attribution.listRecords({
          ...range,
          repositoryId: selectedRepoId === 'all' ? undefined : selectedRepoId,
          platform: selectedPlatform === 'all' ? undefined : selectedPlatform,
        }),
      ]);

      if (socialRes.error) setError(socialRes.error);
      setSnapshots(socialRes.data.snapshots);
      setGithubAnalytics(ghRes.data);
      setRepositories(repoRes.data);
      setCampaigns(campRes.data);
      setContentItems(itemRes.data);
      setVariants(varRes.data);
      setCreativeAssets(assetRes.data);
      setAttributionRecords(attrRes.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load analytics');
    } finally {
      setLoading(false);
    }
  }, [services, timeRange, selectedRepoId, selectedPlatform]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const repoOptions: SelectOption[] = useMemo(
    () => [
      { value: 'all', label: 'All Repositories' },
      ...repositories.map((r) => ({ value: r.id, label: r.fullName })),
    ],
    [repositories],
  );

  const platformOptions: SelectOption[] = useMemo(
    () => [
      { value: 'all', label: 'All Platforms' },
      { value: 'x', label: 'X (Twitter)' },
      { value: 'reddit', label: 'Reddit' },
      { value: 'linkedin', label: 'LinkedIn' },
      { value: 'instagram', label: 'Instagram' },
      { value: 'threads', label: 'Threads' },
      { value: 'hackernews', label: 'Hacker News' },
    ],
    [],
  );

  // Aggregate social metrics strictly from captured snapshots — never fabricate missing fields
  const socialTotals = useMemo(() => {
    const impressions = snapshots.reduce((s, x) => s + x.impressions, 0);
    const reach = snapshots.reduce((s, x) => s + x.reach, 0);
    const likes = snapshots.reduce((s, x) => s + x.likes, 0);
    const comments = snapshots.reduce((s, x) => s + x.comments, 0);
    const shares = snapshots.reduce((s, x) => s + x.shares, 0);
    const saves = snapshots.reduce((s, x) => s + x.saves, 0);
    const clicks = snapshots.reduce((s, x) => s + x.clicks, 0);
    const engagements = likes + comments + shares + saves;
    const engagementRate =
      impressions > 0 ? Number(((engagements / impressions) * 100).toFixed(2)) : 0;
    const ctr = impressions > 0 ? Number(((clicks / impressions) * 100).toFixed(2)) : 0;
    const provenance: MetricProvenance =
      snapshots.length === 0
        ? 'unavailable'
        : snapshots.every((s) => s.provenance === 'live')
          ? 'live'
          : snapshots.some((s) => s.provenance === 'estimated')
            ? 'estimated'
            : 'demo';

    return {
      impressions,
      reach,
      likes,
      comments,
      shares,
      saves,
      clicks,
      engagements,
      engagementRate,
      ctr,
      provenance,
    };
  }, [snapshots]);

  // Dimension comparison rows across all 7 requested dimensions
  const comparisonRows: ComparisonRow[] = useMemo(() => {
    const buckets = new Map<
      string,
      {
        key: string;
        label: string;
        postsCount: number;
        impressions: number;
        reach: number;
        engagements: number;
        clicks: number;
        provenance: MetricProvenance;
      }
    >();

    const repoById = new Map(repositories.map((r) => [r.id, r]));
    const campaignById = new Map(campaigns.map((c) => [c.id, c]));

    const addToBucket = (
      key: string,
      label: string,
      snap: AnalyticsSnapshot,
      provenanceOverride?: MetricProvenance,
    ) => {
      const existing = buckets.get(key) ?? {
        key,
        label,
        postsCount: 0,
        impressions: 0,
        reach: 0,
        engagements: 0,
        clicks: 0,
        provenance: provenanceOverride ?? snap.provenance,
      };
      existing.postsCount += 1;
      existing.impressions += snap.impressions;
      existing.reach += snap.reach;
      existing.engagements += snap.likes + snap.comments + snap.shares + snap.saves;
      existing.clicks += snap.clicks;
      buckets.set(key, existing);
    };

    for (const snap of snapshots) {
      const repo = snap.repositoryId ? repoById.get(snap.repositoryId) : undefined;
      const camp = snap.campaignId ? campaignById.get(snap.campaignId) : undefined;

      if (dimension === 'project') {
        addToBucket(
          snap.repositoryId ?? 'unassigned',
          repo?.fullName ?? 'Unassigned Repository',
          snap,
        );
      } else if (dimension === 'campaign') {
        addToBucket(
          snap.campaignId ?? 'unassigned',
          camp?.name ?? 'Unassigned Campaign',
          snap,
        );
      } else if (dimension === 'platform') {
        addToBucket(snap.platform, formatLabel(snap.platform), snap);
      } else if (dimension === 'content_category') {
        const cat = camp?.category ?? 'evergreen';
        addToBucket(cat, formatLabel(cat), snap);
      } else if (dimension === 'visual_style') {
        const matchingAsset = creativeAssets.find(
          (a) =>
            (snap.campaignId && a.campaignId === snap.campaignId) ||
            (snap.repositoryId && a.repositoryId === snap.repositoryId),
        );
        const styleKey = matchingAsset?.type ?? 'no_visual_asset';
        const styleLabel = matchingAsset
          ? formatLabel(matchingAsset.type)
          : 'Text-only / Unlinked';
        addToBucket(
          styleKey,
          styleLabel,
          snap,
          matchingAsset ? 'estimated' : 'unavailable',
        );
      } else if (dimension === 'writing_approach') {
        const matchingItem = contentItems.find(
          (item) =>
            (snap.campaignId && item.campaignId === snap.campaignId) &&
            (snap.platform === 'all' || item.targetPlatforms.includes(snap.platform)),
        );
        const approachKey = matchingItem?.format ?? 'standard_post';
        const approachLabel = matchingItem
          ? formatLabel(matchingItem.format)
          : 'Standard Post';
        addToBucket(
          approachKey,
          approachLabel,
          snap,
          matchingItem ? 'estimated' : snap.provenance,
        );
      } else if (dimension === 'language') {
        const lang = repo?.primaryLanguage ?? 'Unknown';
        addToBucket(lang.toLowerCase(), lang, snap, repo?.primaryLanguage ? 'estimated' : 'unavailable');
      }
    }

    // Also surface variant language/tone metadata if writing_approach has variants
    if (dimension === 'writing_approach' && buckets.size === 0 && variants.length > 0) {
      return variants.slice(0, 5).map((v) => ({
        key: v.id,
        label: v.platform.toUpperCase(),
        postsCount: 1,
        impressions: 0,
        reach: 0,
        engagements: 0,
        clicks: 0,
        ctr: 0,
        engagementRate: 0,
        provenance: 'unavailable' as MetricProvenance,
      }));
    }

    return Array.from(buckets.values())
      .map((b) => ({
        ...b,
        ctr: b.impressions > 0 ? Number(((b.clicks / b.impressions) * 100).toFixed(2)) : 0,
        engagementRate:
          b.impressions > 0
            ? Number(((b.engagements / b.impressions) * 100).toFixed(2))
            : 0,
      }))
      .sort((a, b) => b.impressions - a.impressions);
  }, [snapshots, dimension, repositories, campaigns, creativeAssets, contentItems, variants]);

  // Time-series chart data
  const trendSeries = useMemo(() => {
    const sorted = [...snapshots].sort(
      (a, b) => new Date(a.capturedAt).getTime() - new Date(b.capturedAt).getTime(),
    );
    const byDate = new Map<
      string,
      { label: string; impressions: number; engagements: number; clicks: number }
    >();

    for (const snap of sorted) {
      const dateLabel = new Date(snap.capturedAt).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
      });
      const cur = byDate.get(dateLabel) ?? {
        label: dateLabel,
        impressions: 0,
        engagements: 0,
        clicks: 0,
      };
      cur.impressions += snap.impressions;
      cur.engagements += snap.likes + snap.comments + snap.shares + snap.saves;
      cur.clicks += snap.clicks;
      byDate.set(dateLabel, cur);
    }

    const points = Array.from(byDate.values());
    return [
      {
        name: 'Impressions',
        color: 'var(--accent-primary)',
        points: points.map((p) => ({ label: p.label, value: p.impressions })),
      },
      {
        name: 'Engagements',
        color: 'var(--status-success)',
        points: points.map((p) => ({ label: p.label, value: p.engagements })),
      },
      {
        name: 'Link Clicks',
        color: 'var(--status-warning)',
        points: points.map((p) => ({ label: p.label, value: p.clicks })),
      },
    ];
  }, [snapshots]);

  const comparisonBarData = useMemo(
    () =>
      comparisonRows.slice(0, 8).map((row) => ({
        label: row.label.length > 14 ? `${row.label.slice(0, 12)}…` : row.label,
        value: row.impressions,
        secondaryValue: row.engagements,
      })),
    [comparisonRows],
  );

  // Traffic sources derived from attribution records
  const trafficSources = useMemo(() => {
    const map = new Map<
      string,
      { source: string; clicks: number; referrals: number; method: string; provenance: MetricProvenance }
    >();
    for (const rec of attributionRecords) {
      const key = `${rec.utmSource} (${rec.utmMedium})`;
      const cur = map.get(key) ?? {
        source: key,
        clicks: 0,
        referrals: 0,
        method: rec.attributionMethod,
        provenance: rec.provenance,
      };
      cur.clicks += rec.clicks;
      cur.referrals += rec.githubReferrals;
      map.set(key, cur);
    }
    return Array.from(map.values()).sort((a, b) => b.referrals - a.referrals);
  }, [attributionRecords]);

  // Releases from tracked repositories
  const trackedReleases = useMemo(() => {
    const filtered =
      selectedRepoId === 'all'
        ? repositories
        : repositories.filter((r) => r.id === selectedRepoId);
    return filtered.filter((r) => r.lastReleaseTag !== null);
  }, [repositories, selectedRepoId]);

  const comparisonColumns: DataTableColumn<ComparisonRow>[] = [
    {
      key: 'label',
      header: DIMENSION_OPTIONS.find((d) => d.value === dimension)?.label ?? 'Dimension',
      sortable: true,
      render: (row) => (
        <span className="font-medium text-[var(--text-primary)]">{row.label}</span>
      ),
    },
    {
      key: 'postsCount',
      header: 'Snapshots',
      align: 'right',
      sortable: true,
      render: (row) => <span className="font-mono tabular-nums">{row.postsCount}</span>,
    },
    {
      key: 'impressions',
      header: 'Impressions',
      align: 'right',
      sortable: true,
      render: (row) => (
        <span className="font-mono tabular-nums">{formatNumber(row.impressions)}</span>
      ),
    },
    {
      key: 'reach',
      header: 'Reach',
      align: 'right',
      sortable: true,
      render: (row) => (
        <span className="font-mono tabular-nums">{formatNumber(row.reach)}</span>
      ),
    },
    {
      key: 'engagements',
      header: 'Engagements',
      align: 'right',
      sortable: true,
      render: (row) => (
        <span className="font-mono tabular-nums">{formatNumber(row.engagements)}</span>
      ),
    },
    {
      key: 'engagementRate',
      header: 'Eng. Rate',
      align: 'right',
      sortable: true,
      render: (row) => (
        <span className="font-mono tabular-nums">{row.engagementRate}%</span>
      ),
    },
    {
      key: 'clicks',
      header: 'Link Clicks',
      align: 'right',
      sortable: true,
      render: (row) => (
        <span className="font-mono tabular-nums">{formatNumber(row.clicks)}</span>
      ),
    },
    {
      key: 'ctr',
      header: 'CTR',
      align: 'right',
      sortable: true,
      render: (row) => <span className="font-mono tabular-nums">{row.ctr}%</span>,
    },
    {
      key: 'provenance',
      header: 'Provenance',
      render: (row) => <ProvenanceBadge provenance={row.provenance} />,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Analytics"
        description="Cross-channel social performance and GitHub repository impact with explicit metric provenance."
        badge={<ProvenanceBadge provenance={socialTotals.provenance} />}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Select
              aria-label="Time range"
              value={timeRange}
              onChange={(e) => setTimeRange(e.target.value as TimeRangeKey)}
              options={TIME_RANGE_OPTIONS}
              className="w-36"
            />
            <Select
              aria-label="Repository filter"
              value={selectedRepoId}
              onChange={(e) => setSelectedRepoId(e.target.value)}
              options={repoOptions}
              className="w-48"
            />
            <Select
              aria-label="Platform filter"
              value={selectedPlatform}
              onChange={(e) => setSelectedPlatform(e.target.value as Platform | 'all')}
              options={platformOptions}
              className="w-40"
            />
            <Button
              variant="secondary"
              size="md"
              icon={<RefreshCw className="h-3.5 w-3.5" />}
              loading={loading}
              onClick={() => void loadData()}
            >
              Refresh
            </Button>
          </div>
        }
      />

      {error && (
        <Card className="border-[var(--status-danger)]/40">
          <CardContent className="flex items-center justify-between gap-3 py-3 text-xs text-[var(--status-danger)]">
            <span>{error}</span>
            <Button size="sm" variant="secondary" onClick={() => void loadData()}>
              Retry
            </Button>
          </CardContent>
        </Card>
      )}

      <Tabs
        tabs={[
          { id: 'overview', label: 'Social & Dimension Comparison' },
          { id: 'github', label: 'GitHub Impact & Traffic' },
        ]}
        activeTab={activeTab}
        onChange={setActiveTab}
      />

      {activeTab === 'overview' && (
        <div className="space-y-6">
          {/* Primary Social KPIs */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Social Performance Metrics
              </h2>
              <span className="text-[11px] text-[var(--text-muted)]">
                {snapshots.length} captured snapshots in window
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
              <MetricCard
                label="Reach"
                value={
                  socialTotals.provenance === 'unavailable'
                    ? '—'
                    : formatNumber(socialTotals.reach)
                }
                provenance={socialTotals.provenance}
                icon={<Eye className="h-4 w-4" />}
                subtitle="Unique accounts reached"
              />
              <MetricCard
                label="Impressions"
                value={
                  socialTotals.provenance === 'unavailable'
                    ? '—'
                    : formatNumber(socialTotals.impressions)
                }
                provenance={socialTotals.provenance}
                icon={<BarChart3 className="h-4 w-4" />}
                subtitle="Total post views"
              />
              <MetricCard
                label="Engagement Rate"
                value={
                  socialTotals.provenance === 'unavailable'
                    ? '—'
                    : `${socialTotals.engagementRate}%`
                }
                provenance={socialTotals.provenance}
                icon={<Activity className="h-4 w-4" />}
                subtitle={`${formatNumber(socialTotals.engagements)} total engagements`}
              />
              <MetricCard
                label="Link Clicks & CTR"
                value={
                  socialTotals.provenance === 'unavailable'
                    ? '—'
                    : formatNumber(socialTotals.clicks)
                }
                provenance={socialTotals.provenance}
                icon={<MousePointerClick className="h-4 w-4" />}
                subtitle={`CTR ${socialTotals.ctr}%`}
              />
              <MetricCard
                label="Video Views"
                value="Unavailable"
                provenance="unavailable"
                icon={<Video className="h-4 w-4" />}
                subtitle="Video telemetry not yet ingested"
              />
            </div>

            {/* Granular Engagement Breakdown */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <MetricCard
                label="Likes"
                value={
                  socialTotals.provenance === 'unavailable'
                    ? '—'
                    : formatNumber(socialTotals.likes)
                }
                provenance={socialTotals.provenance}
                icon={<Heart className="h-4 w-4" />}
              />
              <MetricCard
                label="Comments"
                value={
                  socialTotals.provenance === 'unavailable'
                    ? '—'
                    : formatNumber(socialTotals.comments)
                }
                provenance={socialTotals.provenance}
                icon={<MessageSquare className="h-4 w-4" />}
              />
              <MetricCard
                label="Shares / Reposts"
                value={
                  socialTotals.provenance === 'unavailable'
                    ? '—'
                    : formatNumber(socialTotals.shares)
                }
                provenance={socialTotals.provenance}
                icon={<Share2 className="h-4 w-4" />}
              />
              <MetricCard
                label="Saves / Bookmarks"
                value={
                  socialTotals.provenance === 'unavailable'
                    ? '—'
                    : formatNumber(socialTotals.saves)
                }
                provenance={socialTotals.provenance}
                icon={<Link2 className="h-4 w-4" />}
              />
            </div>
          </section>

          {/* Charts */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <CardTitle>Engagement & Reach Trend</CardTitle>
                    <CardDescription>
                      Time-series impressions, engagements, and link clicks
                    </CardDescription>
                  </div>
                  <ProvenanceBadge provenance={socialTotals.provenance} />
                </div>
              </CardHeader>
              <CardContent>
                <LineChart series={trendSeries} height={220} />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <CardTitle>
                      Comparison by{' '}
                      {DIMENSION_OPTIONS.find((d) => d.value === dimension)?.label}
                    </CardTitle>
                    <CardDescription>
                      Primary bar: Impressions · Secondary bar: Engagements
                    </CardDescription>
                  </div>
                  <ProvenanceBadge
                    provenance={comparisonRows[0]?.provenance ?? 'unavailable'}
                  />
                </div>
              </CardHeader>
              <CardContent>
                <BarChart data={comparisonBarData} height={220} />
              </CardContent>
            </Card>
          </div>

          {/* Dimension Comparison Table */}
          <Card>
            <CardHeader>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <CardTitle>Dimension Breakdown</CardTitle>
                  <CardDescription>
                    Compare performance across Project, Campaign, Platform, Content
                    Category, Visual Style, Writing Approach, or Language
                  </CardDescription>
                </div>
                <div className="flex items-center gap-2">
                  <Select
                    aria-label="Comparison dimension"
                    value={dimension}
                    onChange={(e) =>
                      setDimension(e.target.value as ComparisonDimensionKey)
                    }
                    options={DIMENSION_OPTIONS}
                    className="w-48"
                  />
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {comparisonRows.length === 0 ? (
                <EmptyState
                  title="No comparison data in selected window"
                  description="Adjust the time range, repository, or platform filter to inspect dimension metrics."
                />
              ) : (
                <DataTable
                  columns={comparisonColumns}
                  data={comparisonRows}
                  keyExtractor={(row) => row.key}
                  searchable
                  searchPlaceholder="Filter dimension rows..."
                  pageSize={8}
                />
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {activeTab === 'github' && (
        <div className="space-y-6">
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                GitHub Repository & Traffic Analytics
              </h2>
              <ProvenanceBadge provenance={githubAnalytics?.provenance ?? 'unavailable'} />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
              <MetricCard
                label="Referral Visits"
                value={
                  githubAnalytics ? formatNumber(githubAnalytics.referralVisits30d) : '—'
                }
                provenance={githubAnalytics?.provenance ?? 'unavailable'}
                icon={<ExternalLink className="h-4 w-4" />}
                subtitle="Tracked social referrals to GitHub"
              />
              <MetricCard
                label="Unique Visitors"
                value="Unavailable"
                provenance="unavailable"
                icon={<Eye className="h-4 w-4" />}
                subtitle="Requires GitHub Traffic API OAuth scope"
              />
              <MetricCard
                label="Stars (Delta)"
                value={
                  githubAnalytics
                    ? `${formatNumber(githubAnalytics.totalStars)} (+${githubAnalytics.starsDelta30d})`
                    : '—'
                }
                provenance={githubAnalytics?.provenance ?? 'unavailable'}
                icon={<Star className="h-4 w-4" />}
                subtitle="Total stars & window delta"
              />
              <MetricCard
                label="Forks (Delta)"
                value={
                  githubAnalytics
                    ? `${formatNumber(githubAnalytics.totalForks)} (+${githubAnalytics.forksDelta30d})`
                    : '—'
                }
                provenance={githubAnalytics?.provenance ?? 'unavailable'}
                icon={<GitFork className="h-4 w-4" />}
                subtitle="Total forks & window delta"
              />
              <MetricCard
                label="Release Downloads"
                value="Unavailable"
                provenance="unavailable"
                icon={<Download className="h-4 w-4" />}
                subtitle="Asset download counts not synced"
              />
            </div>
          </section>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {/* Traffic Sources */}
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <CardTitle>Traffic Sources</CardTitle>
                    <CardDescription>
                      Inbound UTM & inferred social referral sources to GitHub
                    </CardDescription>
                  </div>
                  <ProvenanceBadge
                    provenance={trafficSources.length > 0 ? 'estimated' : 'unavailable'}
                  />
                </div>
              </CardHeader>
              <CardContent>
                {trafficSources.length === 0 ? (
                  <EmptyState
                    title="No referral traffic recorded"
                    description="Create UTM links in Conversion Attribution to track inbound repository traffic."
                  />
                ) : (
                  <div className="space-y-2.5">
                    {trafficSources.map((src) => (
                      <div
                        key={src.source}
                        className="flex items-center justify-between rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/40 px-3 py-2"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-[var(--text-primary)] truncate">
                            {src.source}
                          </p>
                          <p className="text-[11px] text-[var(--text-muted)]">
                            Method: {src.method} · {formatNumber(src.clicks)} clicks
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-mono text-xs font-semibold tabular-nums text-[var(--text-primary)]">
                            {formatNumber(src.referrals)} visits
                          </span>
                          <ProvenanceBadge provenance={src.provenance} />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Releases */}
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <CardTitle>Tracked Releases</CardTitle>
                    <CardDescription>
                      Latest releases on promoted GitHub repositories
                    </CardDescription>
                  </div>
                  <ProvenanceBadge
                    provenance={trackedReleases[0]?.provenance ?? 'unavailable'}
                  />
                </div>
              </CardHeader>
              <CardContent>
                {trackedReleases.length === 0 ? (
                  <EmptyState
                    title="No releases detected"
                    description="Repositories with tagged GitHub releases will appear here."
                  />
                ) : (
                  <div className="space-y-2.5">
                    {trackedReleases.map((repo) => (
                      <div
                        key={repo.id}
                        className="flex items-center justify-between rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/40 px-3 py-2"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-medium text-[var(--text-primary)] truncate">
                              {repo.fullName}
                            </span>
                            <Badge variant="info">{repo.lastReleaseTag}</Badge>
                          </div>
                          <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                            Released{' '}
                            {repo.lastReleaseAt
                              ? new Date(repo.lastReleaseAt).toLocaleDateString()
                              : 'Unknown'}
                            {' · '}
                            {formatNumber(repo.stars)} stars
                          </p>
                        </div>
                        <ProvenanceBadge provenance={repo.provenance} />
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
