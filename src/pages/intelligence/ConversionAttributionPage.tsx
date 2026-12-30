import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  HelpCircle,
  Link2,
  MousePointerClick,
  Plus,
  Sparkles,
  Target,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  DataTable,
  EmptyState,
  Input,
  MetricCard,
  PageHeader,
  ProvenanceBadge,
  Select,
  StatusPill,
  Tabs,
  type DataTableColumn,
  type SelectOption,
} from '@/components/ui';
import { useServices } from '@/context/ServicesContext';
import type {
  AttributionMethod,
  AttributionRecord,
  AttributionSummary,
  Campaign,
  Platform,
  Repository,
  UtmLink,
} from '@/types/domain';

const PLATFORM_OPTIONS: SelectOption[] = [
  { value: 'x', label: 'X (Twitter)' },
  { value: 'reddit', label: 'Reddit' },
  { value: 'linkedin', label: 'LinkedIn' },
  { value: 'instagram', label: 'Instagram' },
  { value: 'threads', label: 'Threads' },
  { value: 'hackernews', label: 'Hacker News' },
];

const MEDIUM_OPTIONS: SelectOption[] = [
  { value: 'social', label: 'social' },
  { value: 'community', label: 'community' },
  { value: 'referral', label: 'referral' },
  { value: 'organic', label: 'organic' },
  { value: 'newsletter', label: 'newsletter' },
];

function formatMethodBadge(method: AttributionMethod) {
  if (method === 'direct') {
    return (
      <Badge variant="success" dot>
        Direct Attribution
      </Badge>
    );
  }
  if (method === 'inferred') {
    return (
      <Badge variant="warning" dot>
        Inferred
      </Badge>
    );
  }
  return (
    <Badge variant="neutral" dot>
      Unavailable
    </Badge>
  );
}

export function ConversionAttributionPage() {
  const services = useServices();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [records, setRecords] = useState<AttributionRecord[]>([]);
  const [summary, setSummary] = useState<AttributionSummary | null>(null);
  const [repositories, setRepositories] = useState<Repository[]>([]);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [methodTab, setMethodTab] = useState<'all' | AttributionMethod>('all');

  // UTM Builder state
  const [builderRepoId, setBuilderRepoId] = useState('');
  const [builderCampaignId, setBuilderCampaignId] = useState('');
  const [builderPlatform, setBuilderPlatform] = useState<Platform>('x');
  const [builderSource, setBuilderSource] = useState('x');
  const [builderMedium, setBuilderMedium] = useState('social');
  const [builderContentId, setBuilderContentId] = useState('launch-thread-v1');
  const [builderDestination, setBuilderDestination] = useState('');
  const [builderSubmitting, setBuilderSubmitting] = useState(false);
  const [generatedLinks, setGeneratedLinks] = useState<UtmLink[]>([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [builderError, setBuilderError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [recRes, sumRes, repoRes, campRes] = await Promise.all([
        services.attribution.listRecords(),
        services.attribution.getAttributionSummary(),
        services.repositories.list(),
        services.campaigns.list(),
      ]);
      if (recRes.error) setError(recRes.error);
      setRecords(recRes.data);
      setSummary(sumRes.data);
      setRepositories(repoRes.data);
      setCampaigns(campRes.data);

      if (repoRes.data.length > 0 && !builderRepoId) {
        setBuilderRepoId(repoRes.data[0].id);
        setBuilderDestination(repoRes.data[0].url);
      }
      if (campRes.data.length > 0 && !builderCampaignId) {
        setBuilderCampaignId(campRes.data[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load attribution data');
    } finally {
      setLoading(false);
    }
  }, [services, builderRepoId, builderCampaignId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const repoById = useMemo(
    () => new Map(repositories.map((r) => [r.id, r])),
    [repositories],
  );
  const campaignById = useMemo(
    () => new Map(campaigns.map((c) => [c.id, c])),
    [campaigns],
  );

  const repoOptions: SelectOption[] = useMemo(
    () => repositories.map((r) => ({ value: r.id, label: r.fullName })),
    [repositories],
  );

  const campaignOptions: SelectOption[] = useMemo(
    () => campaigns.map((c) => ({ value: c.id, label: c.name })),
    [campaigns],
  );

  const filteredRecords = useMemo(() => {
    if (methodTab === 'all') return records;
    return records.filter((r) => r.attributionMethod === methodTab);
  }, [records, methodTab]);

  const methodCounts = useMemo(
    () => ({
      all: records.length,
      direct: records.filter((r) => r.attributionMethod === 'direct').length,
      inferred: records.filter((r) => r.attributionMethod === 'inferred').length,
      unavailable: records.filter((r) => r.attributionMethod === 'unavailable').length,
    }),
    [records],
  );

  const handleRepoChange = (repoId: string) => {
    setBuilderRepoId(repoId);
    const repo = repoById.get(repoId);
    if (repo) {
      setBuilderDestination(repo.url);
    }
  };

  const handlePlatformChange = (platform: Platform) => {
    setBuilderPlatform(platform);
    setBuilderSource(platform);
  };

  const handleCreateUtmLink = async (e: React.FormEvent) => {
    e.preventDefault();
    setBuilderError(null);

    if (!builderRepoId || !builderCampaignId || !builderDestination.trim()) {
      setBuilderError('Repository, campaign, and landing destination URL are required.');
      return;
    }

    setBuilderSubmitting(true);
    try {
      const selectedCampaign = campaignById.get(builderCampaignId);
      const res = await services.attribution.createUtmLink({
        repositoryId: builderRepoId,
        campaignId: builderCampaignId,
        platform: builderPlatform,
        baseUrl: builderDestination.trim(),
        utmContent: builderContentId.trim() || 'post-variant',
        utmSource: builderSource.trim() || builderPlatform,
        utmMedium: builderMedium.trim() || 'social',
        utmCampaign: selectedCampaign?.utmCampaign,
      });
      setGeneratedLinks((prev) => [res.data, ...prev]);
    } finally {
      setBuilderSubmitting(false);
    }
  };

  const handleCopy = async (id: string, url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(id);
      setTimeout(() => setCopiedId((cur) => (cur === id ? null : cur)), 1800);
    } catch {
      // Clipboard API may be unavailable in non-secure contexts
    }
  };

  const previewUrl = useMemo(() => {
    const base = builderDestination.trim() || 'https://github.com/org/repo';
    const campaign = campaignById.get(builderCampaignId)?.utmCampaign ?? builderCampaignId;
    const sep = base.includes('?') ? '&' : '?';
    const params = new URLSearchParams({
      utm_source: builderSource || builderPlatform,
      utm_medium: builderMedium || 'social',
      utm_campaign: campaign || 'campaign',
      utm_content: builderContentId || 'content',
      utm_repo: repoById.get(builderRepoId)?.name ?? builderRepoId,
      utm_platform: builderPlatform,
    });
    return `${base}${sep}${params.toString()}`;
  }, [
    builderDestination,
    builderCampaignId,
    builderSource,
    builderPlatform,
    builderMedium,
    builderContentId,
    builderRepoId,
    campaignById,
    repoById,
  ]);

  const columns: DataTableColumn<AttributionRecord>[] = [
    {
      key: 'campaignId',
      header: 'Campaign / Repo',
      sortable: true,
      sortValue: (row) => campaignById.get(row.campaignId)?.name ?? row.campaignId,
      render: (row) => (
        <div className="min-w-0">
          <p className="text-xs font-medium text-[var(--text-primary)] truncate">
            {campaignById.get(row.campaignId)?.name ?? row.campaignId}
          </p>
          <p className="text-[11px] text-[var(--text-muted)] truncate">
            {repoById.get(row.repositoryId)?.fullName ?? row.utmRepo}
          </p>
        </div>
      ),
    },
    {
      key: 'platform',
      header: 'UTM Tags',
      render: (row) => (
        <div className="space-y-0.5 font-mono text-[11px]">
          <div className="flex items-center gap-1.5">
            <Badge variant="default">{row.platform}</Badge>
            <span className="text-[var(--text-secondary)]">
              {row.utmSource}/{row.utmMedium}
            </span>
          </div>
          <p className="text-[var(--text-muted)] truncate max-w-[200px]">
            {row.utmCampaign} · {row.utmContent}
          </p>
        </div>
      ),
    },
    {
      key: 'attributionMethod',
      header: 'Attribution Type',
      sortable: true,
      render: (row) => (
        <div className="flex flex-col gap-1">
          {formatMethodBadge(row.attributionMethod)}
          <span className="font-mono text-[10px] text-[var(--text-muted)]">
            Confidence: {Math.round(row.confidenceScore * 100)}%
          </span>
        </div>
      ),
    },
    {
      key: 'clicks',
      header: 'Clicks',
      align: 'right',
      sortable: true,
      render: (row) => (
        <span className="font-mono tabular-nums">{row.clicks.toLocaleString()}</span>
      ),
    },
    {
      key: 'githubReferrals',
      header: 'GitHub Referrals',
      align: 'right',
      sortable: true,
      render: (row) => (
        <span className="font-mono tabular-nums font-medium">
          {row.attributionMethod === 'unavailable'
            ? '—'
            : row.githubReferrals.toLocaleString()}
        </span>
      ),
    },
    {
      key: 'estimatedStarsInfluenced',
      header: 'Est. Stars',
      align: 'right',
      sortable: true,
      render: (row) => (
        <span className="font-mono tabular-nums">
          {row.attributionMethod === 'unavailable' ? '—' : `+${row.estimatedStarsInfluenced}`}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status & Provenance',
      render: (row) => (
        <div className="flex items-center gap-1.5">
          <StatusPill status={row.status} />
          <ProvenanceBadge provenance={row.provenance} />
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Conversion Attribution"
        description="Distinguish verified UTM direct attribution from inferred cohort signals and unmeasurable dark-social traffic."
        badge={<ProvenanceBadge provenance={summary?.provenance ?? 'estimated'} />}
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

      {/* Summary KPIs */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          label="Total Tracked Clicks"
          value={summary ? summary.totalTrackedClicks.toLocaleString() : '—'}
          provenance={summary?.provenance ?? 'unavailable'}
          icon={<MousePointerClick className="h-4 w-4" />}
          subtitle="Across all instrumented UTM links"
        />
        <MetricCard
          label="Direct Attributed Visits"
          value={summary ? summary.directAttributedVisits.toLocaleString() : '—'}
          provenance={summary?.provenance ?? 'unavailable'}
          icon={<Target className="h-4 w-4" />}
          subtitle="Verified via UTM parameters"
        />
        <MetricCard
          label="Inferred Attributed Visits"
          value={summary ? summary.inferredAttributedVisits.toLocaleString() : '—'}
          provenance="estimated"
          icon={<Sparkles className="h-4 w-4" />}
          subtitle="Time-window & referrer correlation"
        />
        <MetricCard
          label="Unavailable Attribution"
          value={summary ? summary.unavailableCount : '—'}
          provenance="unavailable"
          icon={<HelpCircle className="h-4 w-4" />}
          subtitle="Stripped referrers / uninstrumented posts"
        />
      </div>

      {/* Attribution Model Distinction Callout */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <Card className="p-3.5 border-l-2 border-l-[var(--status-success)]">
          <div className="flex items-center justify-between gap-2">
            <Badge variant="success" dot>
              Direct Attribution
            </Badge>
            <ProvenanceBadge provenance="demo" />
          </div>
          <p className="mt-2 text-xs text-[var(--text-secondary)] leading-relaxed">
            Deterministic click-to-landing tracking with intact UTM query parameters
            and GitHub referral headers.
          </p>
        </Card>
        <Card className="p-3.5 border-l-2 border-l-[var(--status-warning)]">
          <div className="flex items-center justify-between gap-2">
            <Badge variant="warning" dot>
              Inferred Attribution
            </Badge>
            <ProvenanceBadge provenance="estimated" />
          </div>
          <p className="mt-2 text-xs text-[var(--text-secondary)] leading-relaxed">
            Probabilistic correlation between post publish windows, community spikes,
            and repository star velocity.
          </p>
        </Card>
        <Card className="p-3.5 border-l-2 border-l-[var(--border-strong)]">
          <div className="flex items-center justify-between gap-2">
            <Badge variant="neutral" dot>
              Unavailable Attribution
            </Badge>
            <ProvenanceBadge provenance="unavailable" />
          </div>
          <p className="mt-2 text-xs text-[var(--text-secondary)] leading-relaxed">
            Dark social shares, privacy-stripped referrers, or platforms without click
            telemetry. Never fabricated.
          </p>
        </Card>
      </div>

      {/* UTM Link Builder */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-2">
            <div>
              <CardTitle>UTM Link Builder</CardTitle>
              <CardDescription>
                Generate campaign-tagged repository links with source, medium, campaign,
                content ID, repository, platform, and landing destination.
              </CardDescription>
            </div>
            <Link2 className="h-4 w-4 text-[var(--text-muted)]" />
          </div>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreateUtmLink} className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Select
                label="Repository"
                required
                value={builderRepoId}
                onChange={(e) => handleRepoChange(e.target.value)}
                options={repoOptions}
              />
              <Select
                label="Campaign"
                required
                value={builderCampaignId}
                onChange={(e) => setBuilderCampaignId(e.target.value)}
                options={campaignOptions}
              />
              <Select
                label="Platform"
                required
                value={builderPlatform}
                onChange={(e) => handlePlatformChange(e.target.value as Platform)}
                options={PLATFORM_OPTIONS}
              />
              <Select
                label="UTM Medium"
                required
                value={builderMedium}
                onChange={(e) => setBuilderMedium(e.target.value)}
                options={MEDIUM_OPTIONS}
              />
              <Input
                label="UTM Source"
                required
                value={builderSource}
                onChange={(e) => setBuilderSource(e.target.value)}
                placeholder="e.g. x, reddit, linkedin"
              />
              <Input
                label="Content ID (utm_content)"
                required
                value={builderContentId}
                onChange={(e) => setBuilderContentId(e.target.value)}
                placeholder="e.g. release-carousel-v2"
              />
              <Input
                label="Landing Destination"
                required
                value={builderDestination}
                onChange={(e) => setBuilderDestination(e.target.value)}
                placeholder="https://github.com/owner/repo"
                wrapperClassName="sm:col-span-2"
              />
            </div>

            {builderError && (
              <p className="text-xs text-[var(--status-danger)]" role="alert">
                {builderError}
              </p>
            )}

            <div className="flex flex-col gap-2 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/50 p-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0 flex-1">
                <span className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                  Live URL Preview
                </span>
                <p className="mt-0.5 truncate font-mono text-xs text-[var(--text-primary)]">
                  {previewUrl}
                </p>
              </div>
              <Button
                type="submit"
                variant="primary"
                size="md"
                loading={builderSubmitting}
                icon={<Plus className="h-3.5 w-3.5" />}
              >
                Create UTM Link
              </Button>
            </div>
          </form>

          {generatedLinks.length > 0 && (
            <div className="mt-4 space-y-2">
              <h4 className="text-xs font-semibold text-[var(--text-secondary)]">
                Generated Links ({generatedLinks.length})
              </h4>
              <div className="space-y-2">
                {generatedLinks.map((link) => (
                  <div
                    key={link.id}
                    className="flex items-center justify-between gap-3 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <Badge variant="default">{link.platform}</Badge>
                        <span className="font-mono text-[11px] text-[var(--text-muted)]">
                          {link.utmCampaign} · {link.utmContent}
                        </span>
                      </div>
                      <p className="mt-1 truncate font-mono text-xs text-[var(--text-primary)]">
                        {link.fullUrl}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <Button
                        variant="secondary"
                        size="sm"
                        icon={
                          copiedId === link.id ? (
                            <Check className="h-3.5 w-3.5 text-[var(--status-success)]" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )
                        }
                        onClick={() => void handleCopy(link.id, link.fullUrl)}
                      >
                        {copiedId === link.id ? 'Copied' : 'Copy'}
                      </Button>
                      <a
                        href={link.fullUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex h-7 items-center rounded-md border border-[var(--border-subtle)] px-2 text-xs text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]"
                        aria-label="Open UTM link"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* UTM Tracking Table */}
      <Card>
        <CardHeader>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle>UTM Tracking & Attribution Ledger</CardTitle>
              <CardDescription>
                Every attribution record reports its collection method, confidence score,
                and provenance.
              </CardDescription>
            </div>
          </div>
          <Tabs
            className="mt-2 border-b-0"
            tabs={[
              { id: 'all', label: 'All Records', count: methodCounts.all },
              { id: 'direct', label: 'Direct', count: methodCounts.direct },
              { id: 'inferred', label: 'Inferred', count: methodCounts.inferred },
              { id: 'unavailable', label: 'Unavailable', count: methodCounts.unavailable },
            ]}
            activeTab={methodTab}
            onChange={(id) => setMethodTab(id as 'all' | AttributionMethod)}
          />
        </CardHeader>
        <CardContent>
          {!loading && filteredRecords.length === 0 ? (
            <EmptyState
              title="No attribution records in this category"
              description="Create a UTM link above or switch attribution method filters."
            />
          ) : (
            <DataTable
              columns={columns}
              data={filteredRecords}
              keyExtractor={(row) => row.id}
              searchable
              searchPlaceholder="Search campaigns, UTM tags, or platforms..."
              pageSize={10}
            />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
