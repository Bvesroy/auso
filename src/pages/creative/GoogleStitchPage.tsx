import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Cpu,
  Plus,
  RefreshCw,
  Send,
  Sparkles,
  Terminal,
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
  PageHeader,
  ProvenanceBadge,
  Select,
  StatusPill,
  Textarea,
  type DataTableColumn,
} from '@/components/ui';
import { useServices } from '@/context/ServicesContext';
import type {
  Campaign,
  CreativeAsset,
  CreativeAssetType,
  IntegrationLog,
  Platform,
  Repository,
  StitchAdapterStatus,
  StitchBrief,
} from '@/types/domain';

export function GoogleStitchPage() {
  const services = useServices();

  const [adapterStatus, setAdapterStatus] = useState<StitchAdapterStatus | null>(null);
  const [briefs, setBriefs] = useState<StitchBrief[]>([]);
  const [assets, setAssets] = useState<CreativeAsset[]>([]);
  const [logs, setLogs] = useState<IntegrationLog[]>([]);
  const [repositories, setRepositories] = useState<Repository[]>([]);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [submittingBrief, setSubmittingBrief] = useState(false);
  const [generatingForBrief, setGeneratingForBrief] = useState<string | null>(null);
  const [sendingRevision, setSendingRevision] = useState(false);

  // New brief form
  const [briefTitle, setBriefTitle] = useState('');
  const [briefDirection, setBriefDirection] = useState('');
  const [briefPlatform, setBriefPlatform] = useState<Platform>('x');
  const [briefAssetType, setBriefAssetType] = useState<CreativeAssetType>('social_card');
  const [briefRepoId, setBriefRepoId] = useState('');
  const [briefCampaignId, setBriefCampaignId] = useState('');

  // Selected asset for revision instruction
  const [selectedAssetId, setSelectedAssetId] = useState('');
  const [revisionInstruction, setRevisionInstruction] = useState('');
  const [revisionReason, setRevisionReason] = useState('');

  const loadStitchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [statusRes, briefsRes, assetsRes, logsRes, reposRes, campsRes] =
        await Promise.all([
          services.stitch.getAdapterStatus(),
          services.stitch.listBriefs(),
          services.creative.listAssets(),
          services.stitch.getLogs(25),
          services.repositories.list(),
          services.campaigns.list(),
        ]);

      if (statusRes.error) setError(statusRes.error);
      else setAdapterStatus(statusRes.data);
      if (briefsRes.error) setError((prev) => prev ?? briefsRes.error ?? null);
      else setBriefs(briefsRes.data);

      const stitchAssets = assetsRes.data.filter(
        (a) => a.sourceProvider === 'stitch' || a.sourceProvider === 'mock',
      );
      setAssets(stitchAssets);
      setLogs(logsRes.data);
      setRepositories(reposRes.data);
      setCampaigns(campsRes.data);

      if (reposRes.data[0]) setBriefRepoId((p) => p || reposRes.data[0].id);
      if (campsRes.data[0]) setBriefCampaignId((p) => p || campsRes.data[0].id);
      if (stitchAssets[0]) setSelectedAssetId((p) => p || stitchAssets[0].id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load Google Stitch workspace.');
    } finally {
      setLoading(false);
    }
  }, [services]);

  useEffect(() => {
    void loadStitchData();
  }, [loadStitchData]);

  const selectedAsset = useMemo(
    () => assets.find((a) => a.id === selectedAssetId) ?? assets[0] ?? null,
    [assets, selectedAssetId],
  );

  const handleCreateBrief = async () => {
    if (!briefTitle.trim() || !briefDirection.trim()) return;
    setSubmittingBrief(true);
    setError(null);
    try {
      const res = await services.stitch.createBrief({
        repositoryId: briefRepoId || repositories[0]?.id || 'repo_1',
        campaignId: briefCampaignId || campaigns[0]?.id || 'camp_1',
        title: briefTitle.trim(),
        creativeDirection: briefDirection.trim(),
        targetPlatforms: [briefPlatform],
        assetTypes: [briefAssetType],
      });
      if (res.error) {
        setError(res.error);
        return;
      }
      setBriefTitle('');
      setBriefDirection('');
      await loadStitchData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create Stitch brief.');
    } finally {
      setSubmittingBrief(false);
    }
  };

  const handleGenerateConcepts = async (briefId: string) => {
    setGeneratingForBrief(briefId);
    setError(null);
    try {
      const res = await services.stitch.generateConcepts({ briefId, variantCount: 2 });
      if (res.error) {
        setError(res.error);
        return;
      }
      await loadStitchData();
      if (res.data[0]) {
        setSelectedAssetId(res.data[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate Stitch concepts.');
    } finally {
      setGeneratingForBrief(null);
    }
  };

  const handleSendRevision = async () => {
    if (!selectedAsset || !revisionInstruction.trim() || !revisionReason.trim()) return;
    setSendingRevision(true);
    setError(null);
    try {
      const res = await services.stitch.sendRevisionInstruction({
        assetId: selectedAsset.id,
        instruction: revisionInstruction.trim(),
        reasonForChange: revisionReason.trim(),
      });
      if (res.error) {
        setError(res.error);
        return;
      }
      setRevisionInstruction('');
      setRevisionReason('');
      await loadStitchData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send revision instruction.');
    } finally {
      setSendingRevision(false);
    }
  };

  const logColumns: DataTableColumn<IntegrationLog>[] = [
    {
      key: 'timestamp',
      header: 'Timestamp',
      sortable: true,
      render: (row) => (
        <span className="font-mono text-[11px] text-[var(--text-secondary)]">
          {new Date(row.timestamp).toLocaleTimeString()}
        </span>
      ),
    },
    {
      key: 'level',
      header: 'Level',
      render: (row) => (
        <Badge
          variant={
            row.level === 'error'
              ? 'danger'
              : row.level === 'warn'
                ? 'warning'
                : 'info'
          }
        >
          {row.level.toUpperCase()}
        </Badge>
      ),
    },
    {
      key: 'message',
      header: 'Event',
      render: (row) => <span className="text-xs text-[var(--text-primary)]">{row.message}</span>,
    },
    {
      key: 'durationMs',
      header: 'Latency',
      align: 'right',
      render: (row) => (
        <span className="font-mono text-[11px] text-[var(--text-muted)]">
          {row.durationMs !== null ? `${row.durationMs}ms` : '—'}
        </span>
      ),
    },
  ];

  const isSimulatedOrDisconnected =
    !adapterStatus?.connected || adapterStatus.mode !== 'live';

  return (
    <div className="space-y-6">
      <PageHeader
        title="Google Stitch Design Workspace"
        description="Submit structured creative briefs, trigger concept generation, inspect imported assets, and send design revision instructions."
        badge={<ProvenanceBadge provenance="demo" />}
        actions={
          <Button
            variant="secondary"
            size="sm"
            icon={<RefreshCw className="h-3.5 w-3.5" />}
            onClick={() => void loadStitchData()}
            loading={loading}
          >
            Check Adapter
          </Button>
        }
      />

      {error && (
        <div
          role="alert"
          className="flex items-center justify-between rounded-lg border border-[var(--status-danger)]/30 bg-[var(--status-danger)]/10 px-4 py-3 text-xs text-[var(--status-danger)]"
        >
          <span>{error}</span>
          <Button variant="ghost" size="sm" onClick={() => void loadStitchData()}>
            Retry
          </Button>
        </div>
      )}

      {/* Explicit Adapter Status Banner */}
      <div
        className={`flex flex-wrap items-center justify-between gap-3 rounded-lg border px-4 py-3 ${
          isSimulatedOrDisconnected
            ? 'border-[var(--status-warning)]/40 bg-[var(--status-warning)]/10'
            : 'border-[var(--status-success)]/40 bg-[var(--status-success)]/10'
        }`}
      >
        <div className="flex items-start gap-2.5">
          <AlertTriangle className="h-4 w-4 text-[var(--status-warning)] shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-[var(--text-primary)]">
                Adapter Status: Disconnected / Simulated Demo Adapter
              </span>
              <Badge variant="warning">{adapterStatus?.mode ?? 'mock_adapter'}</Badge>
            </div>
            <p className="text-[11px] text-[var(--text-secondary)]">
              Live Google Stitch API credentials are not configured. Concept generation and design revisions run against the local deterministic demo adapter.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3 text-[11px] font-mono text-[var(--text-secondary)]">
          <span className="flex items-center gap-1">
            <Cpu className="h-3.5 w-3.5" />
            {adapterStatus?.activeModel ?? 'stitch-demo-v1'}
          </span>
          <span>
            Last checked:{' '}
            {adapterStatus?.lastCheckedAt
              ? new Date(adapterStatus.lastCheckedAt).toLocaleTimeString()
              : '—'}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Create Brief & Briefs Queue */}
        <div className="space-y-4 lg:col-span-5">
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <Plus className="h-4 w-4 text-[var(--accent-primary)]" />
                <CardTitle>Create Stitch Creative Brief</CardTitle>
              </div>
              <CardDescription>
                Define visual direction, target platform, and asset format.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <Select
                  label="Repository"
                  value={briefRepoId}
                  onChange={(e) => setBriefRepoId(e.target.value)}
                  options={repositories.map((r) => ({ value: r.id, label: r.name }))}
                />
                <Select
                  label="Campaign"
                  value={briefCampaignId}
                  onChange={(e) => setBriefCampaignId(e.target.value)}
                  options={campaigns.map((c) => ({ value: c.id, label: c.name }))}
                />
              </div>
              <Input
                label="Brief Title"
                value={briefTitle}
                onChange={(e) => setBriefTitle(e.target.value)}
                placeholder="e.g. Zero-Copy Parser Benchmark Card"
              />
              <Textarea
                label="Creative Direction"
                value={briefDirection}
                onChange={(e) => setBriefDirection(e.target.value)}
                rows={3}
                placeholder="Dark slate grid, monospace latency numbers, subtle blue accent."
              />
              <div className="grid grid-cols-2 gap-3">
                <Select
                  label="Platform"
                  value={briefPlatform}
                  onChange={(e) => setBriefPlatform(e.target.value as Platform)}
                  options={[
                    { value: 'x', label: 'X' },
                    { value: 'instagram', label: 'Instagram' },
                    { value: 'reddit', label: 'Reddit' },
                    { value: 'linkedin', label: 'LinkedIn' },
                  ]}
                />
                <Select
                  label="Asset Type"
                  value={briefAssetType}
                  onChange={(e) => setBriefAssetType(e.target.value as CreativeAssetType)}
                  options={[
                    { value: 'social_card', label: 'Social Card' },
                    { value: 'architecture_diagram', label: 'Architecture Diagram' },
                    { value: 'code_snippet_visual', label: 'Code Snippet Visual' },
                    { value: 'carousel_slide', label: 'Carousel Slide' },
                    { value: 'release_banner', label: 'Release Banner' },
                  ]}
                />
              </div>
              <Button
                variant="primary"
                size="sm"
                className="w-full"
                icon={<ArrowUpRight className="h-3.5 w-3.5" />}
                onClick={() => void handleCreateBrief()}
                loading={submittingBrief}
                disabled={!briefTitle.trim() || !briefDirection.trim()}
              >
                Submit Brief to Stitch Adapter
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Stitch Briefs ({briefs.length})</CardTitle>
              <CardDescription>
                Trigger simulated concept generation for submitted briefs.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {briefs.length === 0 ? (
                <EmptyState title="No Stitch briefs yet" />
              ) : (
                briefs.map((brief) => (
                  <div
                    key={brief.id}
                    className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[var(--text-primary)]">
                        {brief.title}
                      </span>
                      <StatusPill status={brief.status} />
                    </div>
                    <p className="text-[11px] text-[var(--text-secondary)]">
                      {brief.creativeDirection}
                    </p>
                    <div className="flex items-center justify-between gap-2 pt-1">
                      <span className="font-mono text-[11px] text-[var(--text-muted)]">
                        {brief.targetPlatforms.join(', ').toUpperCase()} • {brief.assetTypes.join(', ')}
                      </span>
                      <Button
                        variant="secondary"
                        size="sm"
                        icon={<Sparkles className="h-3.5 w-3.5" />}
                        onClick={() => void handleGenerateConcepts(brief.id)}
                        loading={generatingForBrief === brief.id}
                      >
                        Generate Concepts
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right: Imported Assets Inspector & Revision Instructions */}
        <div className="space-y-4 lg:col-span-7">
          <Card>
            <CardHeader>
              <CardTitle>Imported Stitch Assets & Revision Loop</CardTitle>
              <CardDescription>
                Inspect generated SVG concepts and send targeted design revision instructions.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {assets.length === 0 ? (
                <EmptyState title="No Stitch assets imported yet" />
              ) : (
                <>
                  <Select
                    label="Select Imported Asset"
                    value={selectedAsset?.id ?? ''}
                    onChange={(e) => setSelectedAssetId(e.target.value)}
                    options={assets.map((a) => ({
                      value: a.id,
                      label: `${a.title} (Rev v${a.currentRevisionNumber} • ${a.targetPlatform.toUpperCase()})`,
                    }))}
                  />

                  {selectedAsset && (
                    <div className="space-y-3">
                      <div
                        className="w-full overflow-hidden rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] flex items-center justify-center [&>svg]:w-full [&>svg]:h-auto [&>svg]:max-h-64"
                        dangerouslySetInnerHTML={{
                          __html: selectedAsset.svgContent ?? '',
                        }}
                      />
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-2">
                          <StatusPill status={selectedAsset.status} />
                          <Badge variant="info">Rev v{selectedAsset.currentRevisionNumber}</Badge>
                          <Badge variant="neutral">
                            {selectedAsset.width}×{selectedAsset.height}
                          </Badge>
                        </div>
                        <span className="font-mono text-[11px] text-[var(--text-muted)]">
                          Provider: {selectedAsset.sourceProvider}
                        </span>
                      </div>

                      <div className="space-y-2.5 border-t border-[var(--border-subtle)] pt-3">
                        <h4 className="text-xs font-semibold text-[var(--text-primary)]">
                          Send Design Revision Instruction
                        </h4>
                        <Input
                          label="Instruction"
                          value={revisionInstruction}
                          onChange={(e) => setRevisionInstruction(e.target.value)}
                          placeholder="e.g. Increase headline contrast and align latency badges to 8px grid"
                        />
                        <Input
                          label="Reason for Change"
                          value={revisionReason}
                          onChange={(e) => setRevisionReason(e.target.value)}
                          placeholder="e.g. Improve mobile readability on X feed"
                        />
                        <Button
                          variant="primary"
                          size="sm"
                          icon={<Send className="h-3.5 w-3.5" />}
                          onClick={() => void handleSendRevision()}
                          loading={sendingRevision}
                          disabled={!revisionInstruction.trim() || !revisionReason.trim()}
                        >
                          Send Revision to Stitch
                        </Button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <Terminal className="h-4 w-4 text-[var(--accent-primary)]" />
                <CardTitle>Stitch Generation History & Integration Logs</CardTitle>
              </div>
            </CardHeader>
            <CardContent>
              <DataTable
                columns={logColumns}
                data={logs}
                keyExtractor={(row) => row.id}
                pageSize={5}
                emptyMessage="No Stitch adapter logs recorded yet."
              />
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
