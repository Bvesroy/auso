import { useCallback, useEffect, useMemo, useState } from 'react';
import { Grid, Images, List, RefreshCw } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  DataTable,
  Drawer,
  EmptyState,
  Input,
  PageHeader,
  ProvenanceBadge,
  Select,
  StatusPill,
  type DataTableColumn,
} from '@/components/ui';
import { useServices } from '@/context/ServicesContext';
import type {
  Campaign,
  CreativeAsset,
  CreativeAssetStatus,
  CreativeAssetType,
  Platform,
  Repository,
} from '@/types/domain';

export function AssetLibraryPage() {
  const services = useServices();

  const [assets, setAssets] = useState<CreativeAsset[]>([]);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [repositories, setRepositories] = useState<Repository[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');
  const [search, setSearch] = useState('');
  const [repoFilter, setRepoFilter] = useState('all');
  const [campaignFilter, setCampaignFilter] = useState('all');
  const [platformFilter, setPlatformFilter] = useState<Platform | 'all'>('all');
  const [formatFilter, setFormatFilter] = useState<CreativeAssetType | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<CreativeAssetStatus | 'all'>('all');

  const [inspectedAsset, setInspectedAsset] = useState<CreativeAsset | null>(null);

  const loadLibrary = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [assetsRes, campsRes, reposRes] = await Promise.all([
        services.creative.listAssets(),
        services.campaigns.list(),
        services.repositories.list(),
      ]);
      if (assetsRes.error) setError(assetsRes.error);
      else setAssets(assetsRes.data);
      if (campsRes.error) setError((prev) => prev ?? campsRes.error ?? null);
      else setCampaigns(campsRes.data);
      if (reposRes.error) setError((prev) => prev ?? reposRes.error ?? null);
      else setRepositories(reposRes.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load asset library.');
    } finally {
      setLoading(false);
    }
  }, [services]);

  useEffect(() => {
    void loadLibrary();
  }, [loadLibrary]);

  const campaignMap = useMemo(
    () => new Map(campaigns.map((c) => [c.id, c.name])),
    [campaigns],
  );
  const repoMap = useMemo(
    () => new Map(repositories.map((r) => [r.id, r.name])),
    [repositories],
  );

  const filteredAssets = useMemo(() => {
    const q = search.trim().toLowerCase();
    return assets.filter((asset) => {
      if (repoFilter !== 'all' && asset.repositoryId !== repoFilter) return false;
      if (campaignFilter !== 'all' && asset.campaignId !== campaignFilter) return false;
      if (platformFilter !== 'all' && asset.targetPlatform !== platformFilter) return false;
      if (formatFilter !== 'all' && asset.type !== formatFilter) return false;
      if (statusFilter !== 'all' && asset.status !== statusFilter) return false;
      if (q) {
        const hay = `${asset.title} ${asset.promptUsed} ${asset.id}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    assets,
    search,
    repoFilter,
    campaignFilter,
    platformFilter,
    formatFilter,
    statusFilter,
  ]);

  const columns: DataTableColumn<CreativeAsset>[] = [
    {
      key: 'title',
      header: 'Asset',
      sortable: true,
      render: (row) => (
        <div className="space-y-0.5">
          <div className="text-xs font-semibold text-[var(--text-primary)]">{row.title}</div>
          <div className="font-mono text-[10px] text-[var(--text-muted)]">{row.id}</div>
        </div>
      ),
    },
    {
      key: 'repositoryId',
      header: 'Project',
      sortable: true,
      render: (row) => (
        <span className="text-xs text-[var(--text-secondary)]">
          {repoMap.get(row.repositoryId) ?? row.repositoryId}
        </span>
      ),
    },
    {
      key: 'campaignId',
      header: 'Campaign',
      sortable: true,
      render: (row) => (
        <span className="text-xs text-[var(--text-secondary)]">
          {campaignMap.get(row.campaignId) ?? row.campaignId}
        </span>
      ),
    },
    {
      key: 'targetPlatform',
      header: 'Platform',
      sortable: true,
      render: (row) => <Badge variant="neutral">{row.targetPlatform.toUpperCase()}</Badge>,
    },
    {
      key: 'type',
      header: 'Format',
      sortable: true,
      render: (row) => (
        <span className="font-mono text-[11px] text-[var(--text-secondary)]">
          {row.type.replace(/_/g, ' ')}
        </span>
      ),
    },
    {
      key: 'dimensions',
      header: 'Dimensions',
      render: (row) => (
        <span className="font-mono text-[11px] text-[var(--text-muted)]">
          {row.width}×{row.height}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      sortable: true,
      render: (row) => <StatusPill status={row.status} />,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Asset Library"
        description="Browse and filter all creative assets across campaigns, repositories, platforms, formats, and review statuses."
        badge={<ProvenanceBadge provenance="demo" />}
        actions={
          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-0.5">
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                className={`inline-flex items-center gap-1 rounded px-2 py-1 text-xs cursor-pointer ${
                  viewMode === 'grid'
                    ? 'bg-[var(--bg-elevated)] font-medium text-[var(--text-primary)]'
                    : 'text-[var(--text-muted)]'
                }`}
              >
                <Grid className="h-3.5 w-3.5" />
                Grid
              </button>
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`inline-flex items-center gap-1 rounded px-2 py-1 text-xs cursor-pointer ${
                  viewMode === 'table'
                    ? 'bg-[var(--bg-elevated)] font-medium text-[var(--text-primary)]'
                    : 'text-[var(--text-muted)]'
                }`}
              >
                <List className="h-3.5 w-3.5" />
                Table
              </button>
            </div>
            <Button
              variant="secondary"
              size="sm"
              icon={<RefreshCw className="h-3.5 w-3.5" />}
              onClick={() => void loadLibrary()}
              loading={loading}
            >
              Refresh
            </Button>
          </div>
        }
      />

      {/* Filter Bar */}
      <Card>
        <CardContent className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <Input
            label="Search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Title, prompt, ID..."
          />
          <Select
            label="Project"
            value={repoFilter}
            onChange={(e) => setRepoFilter(e.target.value)}
            options={[
              { value: 'all', label: 'All Projects' },
              ...repositories.map((r) => ({ value: r.id, label: r.name })),
            ]}
          />
          <Select
            label="Campaign"
            value={campaignFilter}
            onChange={(e) => setCampaignFilter(e.target.value)}
            options={[
              { value: 'all', label: 'All Campaigns' },
              ...campaigns.map((c) => ({ value: c.id, label: c.name })),
            ]}
          />
          <Select
            label="Platform"
            value={platformFilter}
            onChange={(e) => setPlatformFilter(e.target.value as Platform | 'all')}
            options={[
              { value: 'all', label: 'All Platforms' },
              { value: 'x', label: 'X' },
              { value: 'instagram', label: 'Instagram' },
              { value: 'reddit', label: 'Reddit' },
              { value: 'linkedin', label: 'LinkedIn' },
              { value: 'threads', label: 'Threads' },
              { value: 'hackernews', label: 'Hacker News' },
            ]}
          />
          <Select
            label="Format"
            value={formatFilter}
            onChange={(e) => setFormatFilter(e.target.value as CreativeAssetType | 'all')}
            options={[
              { value: 'all', label: 'All Formats' },
              { value: 'social_card', label: 'Social Card' },
              { value: 'carousel_slide', label: 'Carousel Slide' },
              { value: 'architecture_diagram', label: 'Architecture Diagram' },
              { value: 'code_snippet_visual', label: 'Code Snippet Visual' },
              { value: 'release_banner', label: 'Release Banner' },
              { value: 'comparison_graphic', label: 'Comparison Graphic' },
            ]}
          />
          <Select
            label="Status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as CreativeAssetStatus | 'all')}
            options={[
              { value: 'all', label: 'All Statuses' },
              { value: 'approved', label: 'Approved' },
              { value: 'in_review', label: 'In Review' },
              { value: 'draft', label: 'Draft' },
              { value: 'generating', label: 'Generating' },
              { value: 'rejected', label: 'Rejected' },
              { value: 'archived', label: 'Archived' },
            ]}
          />
        </CardContent>
      </Card>

      {error && (
        <div
          role="alert"
          className="flex items-center justify-between rounded-lg border border-[var(--status-danger)]/30 bg-[var(--status-danger)]/10 px-4 py-3 text-xs text-[var(--status-danger)]"
        >
          <span>{error}</span>
          <Button variant="ghost" size="sm" onClick={() => void loadLibrary()}>
            Retry
          </Button>
        </div>
      )}

      {filteredAssets.length === 0 ? (
        <EmptyState
          icon={<Images className="h-5 w-5" />}
          title="No matching creative assets"
          description="Adjust your campaign, platform, format, or status filters to view assets."
          action={
            search.trim().length > 0 ||
            repoFilter !== 'all' ||
            campaignFilter !== 'all' ||
            platformFilter !== 'all' ||
            formatFilter !== 'all' ||
            statusFilter !== 'all' ? (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setSearch('');
                  setRepoFilter('all');
                  setCampaignFilter('all');
                  setPlatformFilter('all');
                  setFormatFilter('all');
                  setStatusFilter('all');
                }}
              >
                Reset Filters
              </Button>
            ) : undefined
          }
        />
      ) : viewMode === 'table' ? (
        <DataTable
          columns={columns}
          data={filteredAssets}
          keyExtractor={(row) => row.id}
          onRowClick={(row) => setInspectedAsset(row)}
          pageSize={10}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredAssets.map((asset) => (
            <Card
              key={asset.id}
              onClick={() => setInspectedAsset(asset)}
              className="cursor-pointer transition-colors hover:border-[var(--border-strong)]"
            >
              <CardContent className="space-y-3">
                <div
                  className="w-full overflow-hidden rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] flex items-center justify-center [&>svg]:w-full [&>svg]:h-auto [&>svg]:max-h-48"
                  dangerouslySetInnerHTML={{ __html: asset.svgContent ?? '' }}
                />
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-semibold text-[var(--text-primary)] truncate">
                      {asset.title}
                    </h3>
                    <StatusPill status={asset.status} />
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    <Badge variant="neutral">{asset.targetPlatform.toUpperCase()}</Badge>
                    <Badge variant="neutral">{asset.type.replace(/_/g, ' ')}</Badge>
                    <Badge variant="info">v{asset.currentRevisionNumber}</Badge>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                    <span className="truncate">
                      {repoMap.get(asset.repositoryId) ?? asset.repositoryId}
                    </span>
                    <span className="font-mono">
                      {asset.width}×{asset.height}
                    </span>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Asset Inspector Drawer */}
      <Drawer
        open={Boolean(inspectedAsset)}
        onClose={() => setInspectedAsset(null)}
        title={inspectedAsset?.title ?? 'Asset Details'}
        description={
          inspectedAsset
            ? `${inspectedAsset.type.replace(/_/g, ' ')} • ${inspectedAsset.width}×${inspectedAsset.height}`
            : undefined
        }
        width="lg"
      >
        {inspectedAsset && (
          <div className="space-y-4">
            <div
              className="w-full overflow-hidden rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] flex items-center justify-center [&>svg]:w-full [&>svg]:h-auto"
              dangerouslySetInnerHTML={{ __html: inspectedAsset.svgContent ?? '' }}
            />
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-md border border-[var(--border-subtle)] p-2.5">
                <span className="text-[10px] font-mono uppercase text-[var(--text-muted)]">
                  Project
                </span>
                <p className="mt-0.5 font-medium text-[var(--text-primary)]">
                  {repoMap.get(inspectedAsset.repositoryId) ?? inspectedAsset.repositoryId}
                </p>
              </div>
              <div className="rounded-md border border-[var(--border-subtle)] p-2.5">
                <span className="text-[10px] font-mono uppercase text-[var(--text-muted)]">
                  Campaign
                </span>
                <p className="mt-0.5 font-medium text-[var(--text-primary)]">
                  {campaignMap.get(inspectedAsset.campaignId) ?? inspectedAsset.campaignId}
                </p>
              </div>
              <div className="rounded-md border border-[var(--border-subtle)] p-2.5">
                <span className="text-[10px] font-mono uppercase text-[var(--text-muted)]">
                  Provider & Revision
                </span>
                <p className="mt-0.5 font-mono text-[var(--text-primary)]">
                  {inspectedAsset.sourceProvider} • v{inspectedAsset.currentRevisionNumber}
                </p>
              </div>
              <div className="rounded-md border border-[var(--border-subtle)] p-2.5">
                <span className="text-[10px] font-mono uppercase text-[var(--text-muted)]">
                  Status
                </span>
                <div className="mt-1">
                  <StatusPill status={inspectedAsset.status} />
                </div>
              </div>
            </div>
            <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 space-y-1">
              <span className="text-[10px] font-mono uppercase text-[var(--text-muted)]">
                Prompt / Direction
              </span>
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                {inspectedAsset.promptUsed}
              </p>
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
}
