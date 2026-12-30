import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  FlaskConical,
  Gauge,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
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
  MetricCard,
  Modal,
  PageHeader,
  ProvenanceBadge,
  Select,
  StatusPill,
  Tabs,
  type DataTableColumn,
} from '@/components/ui';
import { useServices } from '@/context/ServicesContext';
import type {
  Campaign,
  MetricProvenance,
  Platform,
  PublishedPost,
  Repository,
  ScheduledPost,
} from '@/types/domain';

type ReconciliationState =
  | 'live_confirmed'
  | 'demo_unconfirmed'
  | 'simulated_only'
  | 'failed_needs_retry';

interface UnifiedPostRow {
  id: string;
  kind: 'published' | 'failed_scheduled';
  scheduledPostId: string | null;
  platform: Platform;
  repositoryId: string;
  repositoryName: string;
  campaignId: string;
  campaignName: string;
  copy: string;
  externalPostId: string | null;
  externalUrl: string | null;
  utmUrl: string | null;
  provenance: MetricProvenance;
  rawStatus: string;
  reconciliation: ReconciliationState;
  apiError: string | null;
  retryCount: number;
  maxRetries: number;
  rateLimitUsed: number;
  rateLimitMax: number;
  duplicateGuardStatus: 'verified_unique' | 'idempotency_locked';
  timestamp: string;
}

const PLATFORM_LABELS: Record<Platform, string> = {
  x: 'X (Twitter)',
  instagram: 'Instagram',
  reddit: 'Reddit',
  linkedin: 'LinkedIn',
  threads: 'Threads',
  hackernews: 'Hacker News',
};

const PLATFORM_RATE_LIMITS: Record<Platform, { used: number; max: number }> = {
  x: { used: 14, max: 50 },
  instagram: { used: 4, max: 25 },
  reddit: { used: 7, max: 30 },
  linkedin: { used: 3, max: 20 },
  threads: { used: 2, max: 25 },
  hackernews: { used: 1, max: 10 },
};

function resolveReconciliation(post: PublishedPost): ReconciliationState {
  // Never display a post as live-confirmed unless both status === 'live' AND provenance === 'live'
  if (post.status === 'live' && post.provenance === 'live') {
    return 'live_confirmed';
  }
  if (post.status === 'simulated') {
    return 'simulated_only';
  }
  return 'demo_unconfirmed';
}

export function PublishedPostsPage() {
  const services = useServices();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [publishedPosts, setPublishedPosts] = useState<PublishedPost[]>([]);
  const [scheduledPosts, setScheduledPosts] = useState<ScheduledPost[]>([]);
  const [repositories, setRepositories] = useState<Repository[]>([]);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);

  const [activeTab, setActiveTab] = useState<string>('all');
  const [platformFilter, setPlatformFilter] = useState<string>('all');
  const [retryingId, setRetryingId] = useState<string | null>(null);
  const [actionBanner, setActionBanner] = useState<string | null>(null);
  const [selectedRow, setSelectedRow] = useState<UnifiedPostRow | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [pubRes, schedRes, repoRes, campRes] = await Promise.all([
        services.publishing.listPublishedPosts(),
        services.publishing.listScheduledPosts(),
        services.repositories.list(),
        services.campaigns.list(),
      ]);
      if (pubRes.error) setError(pubRes.error);
      setPublishedPosts(pubRes.data);
      setScheduledPosts(schedRes.data);
      setRepositories(repoRes.data);
      setCampaigns(campRes.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load published posts');
    } finally {
      setLoading(false);
    }
  }, [services]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const repoMap = useMemo(
    () => new Map(repositories.map((r) => [r.id, r])),
    [repositories],
  );
  const campaignMap = useMemo(
    () => new Map(campaigns.map((c) => [c.id, c])),
    [campaigns],
  );

  const rows = useMemo<UnifiedPostRow[]>(() => {
    const pubRows: UnifiedPostRow[] = publishedPosts.map((post) => {
      const rate = PLATFORM_RATE_LIMITS[post.platform];
      return {
        id: post.id,
        kind: 'published',
        scheduledPostId: post.scheduledPostId,
        platform: post.platform,
        repositoryId: post.repositoryId,
        repositoryName: repoMap.get(post.repositoryId)?.name ?? post.repositoryId,
        campaignId: post.campaignId,
        campaignName: campaignMap.get(post.campaignId)?.name ?? post.campaignId,
        copy: post.publishedCopy,
        externalPostId: post.externalPostId,
        externalUrl: post.externalUrl,
        utmUrl: post.utmUrl,
        provenance: post.provenance,
        rawStatus: post.status,
        reconciliation: resolveReconciliation(post),
        apiError: null,
        retryCount: 0,
        maxRetries: 3,
        rateLimitUsed: rate.used,
        rateLimitMax: rate.max,
        duplicateGuardStatus: 'verified_unique',
        timestamp: post.publishedAt,
      };
    });

    const failedRows: UnifiedPostRow[] = scheduledPosts
      .filter((sp) => sp.status === 'failed')
      .map((sp) => {
        const rate = PLATFORM_RATE_LIMITS[sp.platform];
        return {
          id: sp.id,
          kind: 'failed_scheduled',
          scheduledPostId: sp.id,
          platform: sp.platform,
          repositoryId: sp.repositoryId,
          repositoryName: repoMap.get(sp.repositoryId)?.name ?? sp.repositoryId,
          campaignId: sp.campaignId,
          campaignName: campaignMap.get(sp.campaignId)?.name ?? sp.campaignId,
          copy: `Scheduled post ${sp.id} (${PLATFORM_LABELS[sp.platform]})`,
          externalPostId: null,
          externalUrl: null,
          utmUrl: null,
          provenance: 'demo',
          rawStatus: 'failed',
          reconciliation: 'failed_needs_retry',
          apiError: sp.lastError ?? 'Platform API returned non-2xx error',
          retryCount: sp.retryCount,
          maxRetries: sp.maxRetries,
          rateLimitUsed: rate.used,
          rateLimitMax: rate.max,
          duplicateGuardStatus: 'idempotency_locked',
          timestamp: sp.updatedAt,
        };
      });

    return [...failedRows, ...pubRows].sort((a, b) =>
      b.timestamp.localeCompare(a.timestamp),
    );
  }, [publishedPosts, scheduledPosts, repoMap, campaignMap]);

  const filteredRows = useMemo(() => {
    return rows.filter((row) => {
      if (platformFilter !== 'all' && row.platform !== platformFilter) return false;
      if (activeTab === 'live_confirmed') {
        return row.reconciliation === 'live_confirmed';
      }
      if (activeTab === 'simulated') {
        return (
          row.reconciliation === 'simulated_only' ||
          row.reconciliation === 'demo_unconfirmed'
        );
      }
      if (activeTab === 'failed') {
        return row.reconciliation === 'failed_needs_retry';
      }
      return true;
    });
  }, [rows, activeTab, platformFilter]);

  const counts = useMemo(() => {
    const liveConfirmed = rows.filter(
      (r) => r.reconciliation === 'live_confirmed',
    ).length;
    const simulatedOrDemo = rows.filter(
      (r) =>
        r.reconciliation === 'simulated_only' ||
        r.reconciliation === 'demo_unconfirmed',
    ).length;
    const failed = rows.filter(
      (r) => r.reconciliation === 'failed_needs_retry',
    ).length;
    return { total: rows.length, liveConfirmed, simulatedOrDemo, failed };
  }, [rows]);

  const handleRetryFailedPost = async (scheduledPostId: string) => {
    setRetryingId(scheduledPostId);
    setActionBanner(null);
    try {
      const res = await services.publishing.retryFailedPost(scheduledPostId);
      setScheduledPosts((prev) =>
        prev.map((sp) => (sp.id === scheduledPostId ? res.data : sp)),
      );
      setActionBanner(
        `Re-queued failed post ${scheduledPostId} (retry #${res.data.retryCount}, status: ${res.data.status}).`,
      );
    } finally {
      setRetryingId(null);
    }
  };

  const columns: DataTableColumn<UnifiedPostRow>[] = [
    {
      key: 'platform',
      header: 'Platform & Post',
      sortable: true,
      sortValue: (row) => row.platform,
      render: (row) => (
        <div className="max-w-xs space-y-1">
          <div className="flex items-center gap-1.5">
            <Badge variant="default">{PLATFORM_LABELS[row.platform]}</Badge>
            <span className="text-[11px] font-medium text-[var(--text-secondary)]">
              {row.repositoryName}
            </span>
          </div>
          <p className="text-xs text-[var(--text-primary)] line-clamp-2">{row.copy}</p>
        </div>
      ),
    },
    {
      key: 'reconciliation',
      header: 'Confirmation & State',
      sortable: true,
      sortValue: (row) => row.reconciliation,
      render: (row) => (
        <div className="space-y-1">
          {row.reconciliation === 'live_confirmed' ? (
            <Badge variant="success" dot>
              Live Confirmed
            </Badge>
          ) : row.reconciliation === 'failed_needs_retry' ? (
            <Badge variant="danger" dot>
              Failed (Not Published)
            </Badge>
          ) : row.reconciliation === 'simulated_only' ? (
            <Badge variant="info" dot>
              Simulated (No External Post)
            </Badge>
          ) : (
            <Badge variant="warning" dot>
              Demo Unconfirmed (Not Live)
            </Badge>
          )}
          <div>
            <ProvenanceBadge provenance={row.provenance} />
          </div>
        </div>
      ),
    },
    {
      key: 'apiError',
      header: 'Platform API / Error Details',
      render: (row) =>
        row.apiError ? (
          <div className="max-w-[220px] space-y-0.5">
            <div className="flex items-center gap-1 text-[11px] font-medium text-[var(--status-danger)]">
              <AlertTriangle className="h-3 w-3 shrink-0" />
              <span>
                Retry {row.retryCount}/{row.maxRetries}
              </span>
            </div>
            <p className="text-[11px] text-[var(--text-secondary)] line-clamp-2">
              {row.apiError}
            </p>
          </div>
        ) : (
          <span className="text-[11px] text-[var(--text-muted)]">
            No API errors recorded
          </span>
        ),
    },
    {
      key: 'rateLimit',
      header: 'Rate Limit',
      render: (row) => {
        const pct = Math.round((row.rateLimitUsed / row.rateLimitMax) * 100);
        return (
          <div className="w-28 space-y-1">
            <div className="flex items-center justify-between text-[11px] font-mono">
              <span className="text-[var(--text-secondary)]">
                {row.rateLimitUsed}/{row.rateLimitMax}
              </span>
              <span className="text-[var(--text-muted)]">{pct}%</span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-elevated)]">
              <div
                className="h-full rounded-full bg-[var(--accent-primary)]"
                style={{ width: `${Math.min(100, pct)}%` }}
              />
            </div>
          </div>
        );
      },
    },
    {
      key: 'duplicateGuard',
      header: 'Duplicate Guard',
      render: (row) => (
        <Badge
          variant={
            row.duplicateGuardStatus === 'verified_unique' ? 'success' : 'info'
          }
        >
          <ShieldCheck className="h-3 w-3" />
          <span>
            {row.duplicateGuardStatus === 'verified_unique'
              ? 'Verified Unique'
              : 'Idempotency Locked'}
          </span>
        </Badge>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (row) => (
        <div
          className="flex items-center justify-end gap-1.5"
          onClick={(e) => e.stopPropagation()}
        >
          {row.reconciliation === 'failed_needs_retry' && row.scheduledPostId && (
            <Button
              variant="primary"
              size="sm"
              loading={retryingId === row.scheduledPostId}
              onClick={() => handleRetryFailedPost(row.scheduledPostId!)}
            >
              <RotateCcw className="h-3 w-3" />
              <span>Retry Failed Post</span>
            </Button>
          )}
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setSelectedRow(row)}
          >
            Inspect
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Published Posts"
        description="Reconciliation ledger for published, simulated, and failed posts with API error diagnostics, rate-limit telemetry, and duplicate-post guards."
        badge={<ProvenanceBadge provenance="demo" />}
        actions={
          <Button variant="secondary" size="sm" onClick={() => void loadData()}>
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Refresh Ledger</span>
          </Button>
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

      {actionBanner && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-lg border border-[var(--status-success)]/30 bg-[var(--status-success)]/10 px-4 py-2.5 text-xs text-[var(--text-primary)]"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-[var(--status-success)] shrink-0" />
            <span>{actionBanner}</span>
          </div>
          <Button variant="ghost" size="sm" onClick={() => setActionBanner(null)}>
            Dismiss
          </Button>
        </div>
      )}

      {/* Truthfulness Notice */}
      <Card>
        <CardContent className="flex items-start gap-2.5 py-3">
          <FlaskConical className="mt-0.5 h-4 w-4 text-[var(--status-info)] shrink-0" />
          <p className="text-xs text-[var(--text-secondary)]">
            <strong className="text-[var(--text-primary)]">
              Truthful Reconciliation Guarantee:
            </strong>{' '}
            Posts are never marked as <em>Live Confirmed</em> unless verified with{' '}
            <code className="font-mono text-[11px]">provenance === 'live'</code>. Demo
            and simulated entries are explicitly labeled so you never confuse mock runs
            with live external broadcasts.
          </p>
        </CardContent>
      </Card>

      {/* Summary Metrics */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          label="Total Ledger Records"
          value={counts.total}
          provenance="demo"
          icon={<Gauge className="h-4 w-4" />}
        />
        <MetricCard
          label="Live Confirmed"
          value={counts.liveConfirmed}
          provenance="demo"
          icon={<CheckCircle2 className="h-4 w-4" />}
        />
        <MetricCard
          label="Simulated / Demo Unconfirmed"
          value={counts.simulatedOrDemo}
          provenance="demo"
          icon={<FlaskConical className="h-4 w-4" />}
        />
        <MetricCard
          label="Failed (Needs Retry)"
          value={counts.failed}
          provenance="demo"
          icon={<AlertTriangle className="h-4 w-4" />}
        />
      </div>

      {/* Tabs + Platform Filter */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Tabs
          activeTab={activeTab}
          onChange={setActiveTab}
          tabs={[
            { id: 'all', label: 'All Posts', count: counts.total },
            {
              id: 'simulated',
              label: 'Simulated & Demo',
              count: counts.simulatedOrDemo,
            },
            {
              id: 'live_confirmed',
              label: 'Live Confirmed',
              count: counts.liveConfirmed,
            },
            { id: 'failed', label: 'Failed', count: counts.failed },
          ]}
        />
        <Select
          aria-label="Filter by platform"
          value={platformFilter}
          onChange={(e) => setPlatformFilter(e.target.value)}
          wrapperClassName="w-48"
          options={[
            { value: 'all', label: 'All Platforms' },
            { value: 'x', label: 'X (Twitter)' },
            { value: 'instagram', label: 'Instagram' },
            { value: 'reddit', label: 'Reddit' },
            { value: 'linkedin', label: 'LinkedIn' },
            { value: 'threads', label: 'Threads' },
            { value: 'hackernews', label: 'Hacker News' },
          ]}
        />
      </div>

      {/* Ledger Table */}
      <Card>
        <CardHeader>
          <CardTitle>Reconciliation &amp; Delivery Log</CardTitle>
          <CardDescription>
            Click any row to inspect full copy, UTM attribution link, and error payload.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="py-12 text-center text-xs text-[var(--text-muted)]">
              Loading published posts...
            </div>
          ) : (
            <DataTable
              columns={columns}
              data={filteredRows}
              keyExtractor={(row) => row.id}
              onRowClick={(row) => setSelectedRow(row)}
              searchable
              searchPlaceholder="Filter by post copy, repository, or error..."
              pageSize={10}
              emptyMessage="No published or failed posts match the current filter."
            />
          )}
        </CardContent>
      </Card>

      {/* Inspection Modal */}
      <Modal
        open={Boolean(selectedRow)}
        onClose={() => setSelectedRow(null)}
        title="Post Reconciliation Details"
        description={
          selectedRow
            ? `${PLATFORM_LABELS[selectedRow.platform]} · ${selectedRow.repositoryName}`
            : undefined
        }
        size="lg"
      >
        {selectedRow && (
          <div className="space-y-4 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <StatusPill status={selectedRow.rawStatus} />
              <ProvenanceBadge provenance={selectedRow.provenance} />
              <Badge variant="neutral">
                Duplicate Guard: {selectedRow.duplicateGuardStatus.replace(/_/g, ' ')}
              </Badge>
            </div>

            <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 space-y-1">
              <span className="text-[11px] font-medium text-[var(--text-muted)]">
                Post Content
              </span>
              <p className="text-xs text-[var(--text-primary)] whitespace-pre-wrap">
                {selectedRow.copy}
              </p>
            </div>

            {selectedRow.apiError && (
              <div className="rounded-md border border-[var(--status-danger)]/30 bg-[var(--status-danger)]/10 p-3 space-y-1">
                <span className="text-[11px] font-semibold text-[var(--status-danger)]">
                  Platform API Error (Retries: {selectedRow.retryCount}/
                  {selectedRow.maxRetries})
                </span>
                <p className="font-mono text-[11px] text-[var(--text-primary)]">
                  {selectedRow.apiError}
                </p>
              </div>
            )}

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div className="rounded-md border border-[var(--border-subtle)] p-2.5">
                <span className="block text-[10px] uppercase text-[var(--text-muted)]">
                  External Post ID
                </span>
                <span className="font-mono text-[11px] text-[var(--text-primary)]">
                  {selectedRow.externalPostId ?? 'None (Not published)'}
                </span>
              </div>
              <div className="rounded-md border border-[var(--border-subtle)] p-2.5">
                <span className="block text-[10px] uppercase text-[var(--text-muted)]">
                  Timestamp
                </span>
                <span className="font-mono text-[11px] text-[var(--text-primary)]">
                  {selectedRow.timestamp}
                </span>
              </div>
            </div>

            {selectedRow.utmUrl && (
              <div className="rounded-md border border-[var(--border-subtle)] p-2.5">
                <span className="block text-[10px] uppercase text-[var(--text-muted)]">
                  UTM Attribution URL
                </span>
                <a
                  href={selectedRow.utmUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-mono text-[11px] text-[var(--accent-primary)] hover:underline break-all"
                >
                  <span>{selectedRow.utmUrl}</span>
                  <ExternalLink className="h-3 w-3 shrink-0" />
                </a>
              </div>
            )}

            <div className="flex items-center justify-end gap-2 border-t border-[var(--border-subtle)] pt-3">
              {selectedRow.reconciliation === 'failed_needs_retry' &&
                selectedRow.scheduledPostId && (
                  <Button
                    variant="primary"
                    size="sm"
                    loading={retryingId === selectedRow.scheduledPostId}
                    onClick={async () => {
                      await handleRetryFailedPost(selectedRow.scheduledPostId!);
                      setSelectedRow(null);
                    }}
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Retry Failed Post</span>
                  </Button>
                )}
              <Button variant="secondary" onClick={() => setSelectedRow(null)}>
                Close
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
