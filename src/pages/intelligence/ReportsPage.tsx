import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FileCode2,
  FileText,
  RefreshCw,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  MetricCard,
  PageHeader,
  ProvenanceBadge,
  Select,
  StatusPill,
  Tabs,
  type SelectOption,
} from '@/components/ui';
import { useServices } from '@/context/ServicesContext';
import type {
  AttributionSummary,
  Campaign,
  DimensionComparison,
  Experiment,
  GitHubAnalytics,
  LearningRecord,
  OverviewMetrics,
  Platform,
  Repository,
  SocialAnalytics,
} from '@/types/domain';
import type { DateRangeFilter } from '@/types/services';

type ReportType = 'executive' | 'campaign';
type TimeRangeKey = '7d' | '30d' | '90d' | 'all';

const REPORT_TYPE_OPTIONS: SelectOption[] = [
  { value: 'executive', label: 'Executive Summary' },
  { value: 'campaign', label: 'Campaign Summary' },
];

const TIME_RANGE_OPTIONS: SelectOption[] = [
  { value: '7d', label: 'Last 7 days' },
  { value: '30d', label: 'Last 30 days' },
  { value: '90d', label: 'Last 90 days' },
  { value: 'all', label: 'All time' },
];

const PLATFORM_OPTIONS: SelectOption[] = [
  { value: 'all', label: 'All Platforms' },
  { value: 'x', label: 'X (Twitter)' },
  { value: 'reddit', label: 'Reddit' },
  { value: 'linkedin', label: 'LinkedIn' },
  { value: 'instagram', label: 'Instagram' },
  { value: 'threads', label: 'Threads' },
  { value: 'hackernews', label: 'Hacker News' },
];

function computeRange(range: TimeRangeKey): DateRangeFilter | undefined {
  if (range === 'all') return undefined;
  const days = range === '7d' ? 7 : range === '30d' ? 30 : 90;
  const end = new Date();
  const start = new Date(end.getTime() - days * 86_400_000);
  return { startDate: start.toISOString(), endDate: end.toISOString() };
}

export function ReportsPage() {
  const services = useServices();

  const [reportType, setReportType] = useState<ReportType>('executive');
  const [timeRange, setTimeRange] = useState<TimeRangeKey>('30d');
  const [selectedRepoId, setSelectedRepoId] = useState<string>('all');
  const [selectedCampaignId, setSelectedCampaignId] = useState<string>('all');
  const [selectedPlatform, setSelectedPlatform] = useState<Platform | 'all'>('all');
  const [previewTab, setPreviewTab] = useState<string>('rendered');
  const [copiedType, setCopiedType] = useState<'json' | 'md' | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [repositories, setRepositories] = useState<Repository[]>([]);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [overview, setOverview] = useState<OverviewMetrics | null>(null);
  const [social, setSocial] = useState<SocialAnalytics | null>(null);
  const [github, setGithub] = useState<GitHubAnalytics | null>(null);
  const [attribution, setAttribution] = useState<AttributionSummary | null>(null);
  const [platformComparison, setPlatformComparison] =
    useState<DimensionComparison | null>(null);
  const [experiments, setExperiments] = useState<Experiment[]>([]);
  const [learningRecords, setLearningRecords] = useState<LearningRecord[]>([]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const range = computeRange(timeRange);
      const filter = {
        ...range,
        repositoryId: selectedRepoId === 'all' ? undefined : selectedRepoId,
        campaignId: selectedCampaignId === 'all' ? undefined : selectedCampaignId,
        platform: selectedPlatform,
      };

      const [
        repoRes,
        campRes,
        ovRes,
        socRes,
        ghRes,
        attrRes,
        compRes,
        expRes,
        learnRes,
      ] = await Promise.all([
        services.repositories.list(),
        services.campaigns.list(),
        services.analytics.getOverviewMetrics(filter),
        services.analytics.getSocialAnalytics(filter),
        services.analytics.getGitHubAnalytics(selectedRepoId, range),
        services.attribution.getAttributionSummary({
          ...range,
          repositoryId: selectedRepoId === 'all' ? undefined : selectedRepoId,
          campaignId: selectedCampaignId === 'all' ? undefined : selectedCampaignId,
          platform: selectedPlatform === 'all' ? undefined : selectedPlatform,
        }),
        services.analytics.compareByDimension('platform', filter),
        services.experiments.list({
          repositoryId: selectedRepoId === 'all' ? undefined : selectedRepoId,
          campaignId: selectedCampaignId === 'all' ? undefined : selectedCampaignId,
        }),
        services.learning.listRecords({
          repositoryId: selectedRepoId === 'all' ? undefined : selectedRepoId,
          platform: selectedPlatform,
        }),
      ]);

      if (ovRes.error) setError(ovRes.error);
      setRepositories(repoRes.data);
      setCampaigns(campRes.data);
      setOverview(ovRes.data);
      setSocial(socRes.data);
      setGithub(ghRes.data);
      setAttribution(attrRes.data);
      setPlatformComparison(compRes.data);
      setExperiments(expRes.data);
      setLearningRecords(learnRes.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load reports');
    } finally {
      setLoading(false);
    }
  }, [services, timeRange, selectedRepoId, selectedCampaignId, selectedPlatform]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const selectedRepo = useMemo(
    () => repositories.find((r) => r.id === selectedRepoId) ?? null,
    [repositories, selectedRepoId],
  );
  const selectedCampaign = useMemo(
    () => campaigns.find((c) => c.id === selectedCampaignId) ?? null,
    [campaigns, selectedCampaignId],
  );

  const reportPayload = useMemo(() => {
    return {
      generatedAt: new Date().toISOString(),
      reportType,
      filters: {
        timeRange,
        repository: selectedRepo?.fullName ?? 'All Repositories',
        campaign: selectedCampaign?.name ?? 'All Campaigns',
        platform: selectedPlatform,
      },
      kpis: {
        impressions: social?.impressions ?? 0,
        engagements: social?.engagements ?? 0,
        engagementRatePercent: social?.engagementRate ?? 0,
        clicks: social?.clicks ?? 0,
        socialProvenance: social?.provenance ?? 'unavailable',
        githubStars: github?.totalStars ?? 0,
        starsDelta: github?.starsDelta30d ?? 0,
        githubReferralVisits: github?.referralVisits30d ?? 0,
        githubProvenance: github?.provenance ?? 'unavailable',
      },
      attribution: attribution ?? null,
      platformBreakdown: platformComparison?.rows ?? [],
      experiments: experiments.map((e) => ({
        name: e.name,
        status: e.status,
        variableTested: e.variableTested,
        confidencePercent: Math.round(e.confidenceLevel * 100),
      })),
      learningHighlights: learningRecords.map((l) => ({
        title: l.patternTitle,
        status: l.status,
        confidencePercent: Math.round(l.confidenceScore * 100),
        recommendation: l.recommendation,
      })),
    };
  }, [
    reportType,
    timeRange,
    selectedRepo,
    selectedCampaign,
    selectedPlatform,
    social,
    github,
    attribution,
    platformComparison,
    experiments,
    learningRecords,
  ]);

  const jsonOutput = useMemo(
    () => JSON.stringify(reportPayload, null, 2),
    [reportPayload],
  );

  const markdownOutput = useMemo(() => {
    const title =
      reportType === 'executive'
        ? 'AUSO Executive Growth Report'
        : 'AUSO Campaign Summary Report';
    const lines: string[] = [
      `# ${title}`,
      '',
      `- **Generated:** ${reportPayload.generatedAt}`,
      `- **Time Range:** ${timeRange}`,
      `- **Repository:** ${reportPayload.filters.repository}`,
      `- **Campaign:** ${reportPayload.filters.campaign}`,
      `- **Platform:** ${selectedPlatform}`,
      '',
      '## Key Performance Indicators',
      '',
      `| Metric | Value | Provenance |`,
      `| --- | --- | --- |`,
      `| Impressions | ${reportPayload.kpis.impressions.toLocaleString()} | ${reportPayload.kpis.socialProvenance} |`,
      `| Engagements | ${reportPayload.kpis.engagements.toLocaleString()} | ${reportPayload.kpis.socialProvenance} |`,
      `| Engagement Rate | ${reportPayload.kpis.engagementRatePercent}% | ${reportPayload.kpis.socialProvenance} |`,
      `| Link Clicks | ${reportPayload.kpis.clicks.toLocaleString()} | ${reportPayload.kpis.socialProvenance} |`,
      `| GitHub Stars (Delta) | ${reportPayload.kpis.githubStars.toLocaleString()} (+${reportPayload.kpis.starsDelta}) | ${reportPayload.kpis.githubProvenance} |`,
      `| GitHub Referrals | ${reportPayload.kpis.githubReferralVisits.toLocaleString()} | ${reportPayload.kpis.githubProvenance} |`,
      '',
      '## Platform Breakdown',
      '',
    ];

    if (reportPayload.platformBreakdown.length === 0) {
      lines.push('_No platform breakdown data in the selected window._', '');
    } else {
      lines.push('| Platform | Snapshots | Impressions | Clicks | Eng. Rate | Provenance |');
      lines.push('| --- | ---: | ---: | ---: | ---: | --- |');
      for (const row of reportPayload.platformBreakdown) {
        lines.push(
          `| ${row.label} | ${row.postsCount} | ${row.impressions.toLocaleString()} | ${row.clicks.toLocaleString()} | ${row.engagementRate}% | ${row.provenance} |`,
        );
      }
      lines.push('');
    }

    lines.push('## Learning & Experiment Highlights', '');
    for (const l of reportPayload.learningHighlights) {
      lines.push(
        `- **${l.title}** (${l.status}, ${l.confidencePercent}% conf.): ${l.recommendation}`,
      );
    }

    return lines.join('\n');
  }, [reportType, reportPayload, timeRange, selectedPlatform]);

  const handleCopy = async (type: 'json' | 'md') => {
    try {
      await navigator.clipboard.writeText(type === 'json' ? jsonOutput : markdownOutput);
      setCopiedType(type);
      setTimeout(() => setCopiedType((cur) => (cur === type ? null : cur)), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleDownload = (type: 'json' | 'md') => {
    const content = type === 'json' ? jsonOutput : markdownOutput;
    const mime = type === 'json' ? 'application/json' : 'text/markdown';
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `auso-${reportType}-report-${timeRange}.${type}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reports"
        description="Structured executive & campaign summary reports with dimension filters and JSON/Markdown export."
        badge={<ProvenanceBadge provenance={overview?.provenance ?? 'demo'} />}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="md"
              icon={<Download className="h-3.5 w-3.5" />}
              onClick={() => handleDownload('md')}
            >
              Export Markdown
            </Button>
            <Button
              variant="primary"
              size="md"
              icon={<Download className="h-3.5 w-3.5" />}
              onClick={() => handleDownload('json')}
            >
              Export JSON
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

      {/* Dimension Filters */}
      <Card className="p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <Select
            label="Report Type"
            value={reportType}
            onChange={(e) => setReportType(e.target.value as ReportType)}
            options={REPORT_TYPE_OPTIONS}
          />
          <Select
            label="Time Range"
            value={timeRange}
            onChange={(e) => setTimeRange(e.target.value as TimeRangeKey)}
            options={TIME_RANGE_OPTIONS}
          />
          <Select
            label="Repository"
            value={selectedRepoId}
            onChange={(e) => setSelectedRepoId(e.target.value)}
            options={[
              { value: 'all', label: 'All Repositories' },
              ...repositories.map((r) => ({ value: r.id, label: r.fullName })),
            ]}
          />
          <Select
            label="Campaign"
            value={selectedCampaignId}
            onChange={(e) => setSelectedCampaignId(e.target.value)}
            options={[
              { value: 'all', label: 'All Campaigns' },
              ...campaigns.map((c) => ({ value: c.id, label: c.name })),
            ]}
          />
          <Select
            label="Platform"
            value={selectedPlatform}
            onChange={(e) => setSelectedPlatform(e.target.value as Platform | 'all')}
            options={PLATFORM_OPTIONS}
          />
        </div>
      </Card>

      <div className="flex items-center justify-between gap-3">
        <Tabs
          tabs={[
            { id: 'rendered', label: 'Structured Report' },
            { id: 'markdown', label: 'Markdown Preview' },
            { id: 'json', label: 'JSON Preview' },
          ]}
          activeTab={previewTab}
          onChange={setPreviewTab}
        />
        <Button
          variant="ghost"
          size="sm"
          loading={loading}
          icon={<RefreshCw className="h-3.5 w-3.5" />}
          onClick={() => void loadData()}
        >
          Refresh
        </Button>
      </div>

      {previewTab === 'rendered' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <MetricCard
              label="Total Impressions"
              value={social ? social.impressions.toLocaleString() : '—'}
              provenance={social?.provenance ?? 'unavailable'}
              subtitle={`Eng. Rate: ${social?.engagementRate ?? 0}%`}
            />
            <MetricCard
              label="Tracked Clicks"
              value={attribution ? attribution.totalTrackedClicks.toLocaleString() : '—'}
              provenance={attribution?.provenance ?? 'unavailable'}
              subtitle={`Direct visits: ${attribution?.directAttributedVisits ?? 0}`}
            />
            <MetricCard
              label="GitHub Stars (Delta)"
              value={
                github
                  ? `${github.totalStars.toLocaleString()} (+${github.starsDelta30d})`
                  : '—'
              }
              provenance={github?.provenance ?? 'unavailable'}
              subtitle={`Referrals: ${github?.referralVisits30d ?? 0}`}
            />
            <MetricCard
              label="Active Campaigns"
              value={overview?.activeCampaigns ?? 0}
              provenance={overview?.provenance ?? 'demo'}
              subtitle={`${overview?.publishedPosts30d ?? 0} published posts`}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {/* Channel Breakdown */}
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle>Platform Performance Summary</CardTitle>
                    <CardDescription>
                      Aggregated reach, clicks, and engagement by channel
                    </CardDescription>
                  </div>
                  <ProvenanceBadge provenance={social?.provenance ?? 'demo'} />
                </div>
              </CardHeader>
              <CardContent className="space-y-2">
                {platformComparison && platformComparison.rows.length > 0 ? (
                  platformComparison.rows.map((row) => (
                    <div
                      key={row.key}
                      className="flex items-center justify-between rounded-md border border-[var(--border-subtle)] px-3 py-2 text-xs"
                    >
                      <div className="flex items-center gap-2">
                        <Badge variant="default">{row.label}</Badge>
                        <span className="text-[var(--text-muted)]">
                          {row.postsCount} snapshots
                        </span>
                      </div>
                      <div className="flex items-center gap-3 font-mono tabular-nums">
                        <span>{row.impressions.toLocaleString()} imp</span>
                        <span>{row.clicks.toLocaleString()} clicks</span>
                        <span className="font-semibold">{row.engagementRate}%</span>
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-[var(--text-muted)]">
                    No platform snapshots match the selected filters.
                  </p>
                )}
              </CardContent>
            </Card>

            {/* Experiments & Learning */}
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle>Experiments & Learning Highlights</CardTitle>
                    <CardDescription>
                      Active tests and validated strategy updates
                    </CardDescription>
                  </div>
                  <ProvenanceBadge provenance="demo" />
                </div>
              </CardHeader>
              <CardContent className="space-y-2.5">
                {experiments.slice(0, 3).map((exp) => (
                  <div
                    key={exp.id}
                    className="flex items-center justify-between rounded-md border border-[var(--border-subtle)] px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-[var(--text-primary)] truncate">
                        {exp.name}
                      </p>
                      <p className="text-[11px] text-[var(--text-muted)]">
                        {exp.variableTested.replace(/_/g, ' ')} ·{' '}
                        {Math.round(exp.confidenceLevel * 100)}% conf.
                      </p>
                    </div>
                    <StatusPill status={exp.status} />
                  </div>
                ))}
                {learningRecords.slice(0, 2).map((rec) => (
                  <div
                    key={rec.id}
                    className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/40 px-3 py-2 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-[var(--text-primary)]">
                        {rec.patternTitle}
                      </span>
                      <StatusPill status={rec.status} />
                    </div>
                    <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                      {rec.recommendation}
                    </p>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {previewTab === 'markdown' && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-[var(--text-muted)]" />
                <CardTitle>Markdown Export Preview</CardTitle>
              </div>
              <Button
                variant="secondary"
                size="sm"
                icon={
                  copiedType === 'md' ? (
                    <Check className="h-3.5 w-3.5 text-[var(--status-success)]" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )
                }
                onClick={() => void handleCopy('md')}
              >
                {copiedType === 'md' ? 'Copied' : 'Copy Markdown'}
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <pre className="max-h-[520px] overflow-auto rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 p-4 font-mono text-xs text-[var(--text-primary)] whitespace-pre-wrap">
              {markdownOutput}
            </pre>
          </CardContent>
        </Card>
      )}

      {previewTab === 'json' && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileCode2 className="h-4 w-4 text-[var(--text-muted)]" />
                <CardTitle>JSON Export Preview</CardTitle>
              </div>
              <Button
                variant="secondary"
                size="sm"
                icon={
                  copiedType === 'json' ? (
                    <Check className="h-3.5 w-3.5 text-[var(--status-success)]" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )
                }
                onClick={() => void handleCopy('json')}
              >
                {copiedType === 'json' ? 'Copied' : 'Copy JSON'}
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <pre className="max-h-[520px] overflow-auto rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 p-4 font-mono text-xs text-[var(--text-primary)]">
              {jsonOutput}
            </pre>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
