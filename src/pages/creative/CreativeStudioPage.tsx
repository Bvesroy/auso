import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  GitCompare,
  History,
  Layers,
  Plus,
  RefreshCw,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  Input,
  Modal,
  PageHeader,
  ProvenanceBadge,
  Select,
  StatusPill,
  Textarea,
} from '@/components/ui';
import { useServices } from '@/context/ServicesContext';
import type {
  Campaign,
  CreativeAsset,
  CreativeBatch,
  CreativeRevision,
  Platform,
  QualityScoreBreakdown,
  Repository,
} from '@/types/domain';
import type { CreativeRevisionComparison } from '@/types/services';

interface CreativeAxis {
  label: string;
  score: number;
}

function buildNineAxisCreativeEvaluation(scores: QualityScoreBreakdown): CreativeAxis[] {
  const contrast = Math.min(99, Math.round((scores.clarity + scores.humanTone) / 2) + 1);
  const typography = Math.round((scores.clarity + scores.brandAlignment) / 2);
  const restraint = Math.min(99, Math.round((scores.brandAlignment + scores.technicalAccuracy) / 2));

  return [
    { label: 'Visual Clarity', score: scores.clarity },
    { label: 'Brand Consistency', score: scores.brandAlignment },
    { label: 'Technical Accuracy', score: scores.technicalAccuracy },
    { label: 'Platform Fit', score: scores.platformFit },
    { label: 'Scroll-Stop Hook', score: scores.hookStrength },
    { label: 'Typography Hierarchy', score: typography },
    { label: 'Contrast & Legibility', score: contrast },
    { label: 'Diagram / Code Fidelity', score: scores.technicalAccuracy },
    { label: 'Restraint / Anti-Slop', score: restraint },
  ];
}

function SvgPreview({
  svgContent,
  imageUrl,
  title,
}: {
  svgContent: string | null;
  imageUrl: string | null;
  title: string;
}) {
  if (svgContent) {
    return (
      <div
        className="w-full overflow-hidden rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] flex items-center justify-center [&>svg]:w-full [&>svg]:h-auto [&>svg]:max-h-60"
        // SVG content comes from our local/simulated SVG generator or brand store
        dangerouslySetInnerHTML={{ __html: svgContent }}
      />
    );
  }
  if (imageUrl) {
    return (
      <img
        src={imageUrl}
        alt={title}
        className="w-full max-h-60 object-contain rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)]"
      />
    );
  }
  return (
    <div className="flex h-40 w-full items-center justify-center rounded-md border border-dashed border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-xs text-[var(--text-muted)]">
      No visual preview available
    </div>
  );
}

export function CreativeStudioPage() {
  const services = useServices();

  const [batches, setBatches] = useState<CreativeBatch[]>([]);
  const [assets, setAssets] = useState<CreativeAsset[]>([]);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [repositories, setRepositories] = useState<Repository[]>([]);
  const [revisions, setRevisions] = useState<CreativeRevision[]>([]);
  const [comparison, setComparison] = useState<CreativeRevisionComparison | null>(null);

  const [selectedCampaignId, setSelectedCampaignId] = useState<string>('all');
  const [selectedBatchId, setSelectedBatchId] = useState<string>('');
  const [selectedAssetId, setSelectedAssetId] = useState<string>('');

  const [loading, setLoading] = useState(true);
  const [evaluating, setEvaluating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Batch creation modal
  const [batchModalOpen, setBatchModalOpen] = useState(false);
  const [newBatchName, setNewBatchName] = useState('');
  const [newBatchBrief, setNewBatchBrief] = useState('');
  const [newBatchPlatform, setNewBatchPlatform] = useState<Platform>('x');
  const [newBatchCount, setNewBatchCount] = useState<string>('3');
  const [creatingBatch, setCreatingBatch] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [batchRes, assetRes, campRes, repoRes] = await Promise.all([
        services.creative.listBatches(),
        services.creative.listAssets(),
        services.campaigns.list(),
        services.repositories.list(),
      ]);
      setBatches(batchRes.data);
      setAssets(assetRes.data);
      setCampaigns(campRes.data);
      setRepositories(repoRes.data);

      if (batchRes.data[0]) {
        setSelectedBatchId((prev) => prev || batchRes.data[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load Creative Studio.');
    } finally {
      setLoading(false);
    }
  }, [services]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filteredBatches = useMemo(() => {
    if (selectedCampaignId === 'all') return batches;
    return batches.filter((b) => b.campaignId === selectedCampaignId);
  }, [batches, selectedCampaignId]);

  const activeBatch = useMemo(
    () => filteredBatches.find((b) => b.id === selectedBatchId) ?? filteredBatches[0] ?? null,
    [filteredBatches, selectedBatchId],
  );

  const batchAssets = useMemo(() => {
    if (!activeBatch) return [];
    return assets.filter((a) => a.batchId === activeBatch.id);
  }, [assets, activeBatch]);

  const activeAsset = useMemo(
    () => batchAssets.find((a) => a.id === selectedAssetId) ?? batchAssets[0] ?? null,
    [batchAssets, selectedAssetId],
  );

  useEffect(() => {
    if (!activeAsset) {
      setRevisions([]);
      setComparison(null);
      return;
    }
    void services.creative
      .getAssetRevisions(activeAsset.id)
      .then(async (res) => {
        setRevisions(res.data);
        if (res.data.length >= 2) {
          const cmpRes = await services.creative.compareRevisions(
            activeAsset.id,
            res.data[res.data.length - 2].id,
            res.data[res.data.length - 1].id,
          );
          setComparison(cmpRes.data);
        } else {
          setComparison(null);
        }
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'Failed to load asset revision history.');
      });
  }, [activeAsset, services]);

  const handleCreateBatch = async () => {
    if (!newBatchName.trim() || !newBatchBrief.trim()) return;
    setCreatingBatch(true);
    setError(null);
    try {
      const targetCampaign =
        campaigns.find((c) => c.id === selectedCampaignId) ?? campaigns[0];
      const repoId = targetCampaign?.repositoryId ?? repositories[0]?.id ?? 'repo_1';
      const campaignId = targetCampaign?.id ?? 'camp_1';
      const res = await services.creative.createBatch({
        repositoryId: repoId,
        campaignId,
        name: newBatchName.trim(),
        briefSummary: newBatchBrief.trim(),
        targetPlatforms: [newBatchPlatform],
        requestedCount: Number(newBatchCount) || 3,
      });
      if (res.error) {
        setError(res.error);
        return;
      }
      await loadData();
      setSelectedBatchId(res.data.id);
      setBatchModalOpen(false);
      setNewBatchName('');
      setNewBatchBrief('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create creative batch.');
    } finally {
      setCreatingBatch(false);
    }
  };

  const handleEvaluateAsset = async () => {
    if (!activeAsset) return;
    setEvaluating(true);
    setError(null);
    try {
      const res = await services.creative.evaluateAsset({ assetId: activeAsset.id });
      if (res.error) {
        setError(res.error);
        return;
      }
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to evaluate creative asset.');
    } finally {
      setEvaluating(false);
    }
  };

  const latestRevision = revisions[revisions.length - 1] ?? null;
  const creativeAxes = activeAsset?.evaluationScores
    ? buildNineAxisCreativeEvaluation(activeAsset.evaluationScores)
    : [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Creative Studio"
        description="Campaign-based visual asset batches, rendered SVG previews, immutable version history, and 9-axis creative evaluation."
        badge={<ProvenanceBadge provenance="demo" />}
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              icon={<RefreshCw className="h-3.5 w-3.5" />}
              onClick={() => void loadData()}
              loading={loading}
            >
              Refresh
            </Button>
            <Button
              variant="primary"
              size="sm"
              icon={<Plus className="h-3.5 w-3.5" />}
              onClick={() => setBatchModalOpen(true)}
            >
              New Asset Batch
            </Button>
          </div>
        }
      />

      {error && (
        <Card className="border-[var(--status-danger)]/40 bg-[var(--status-danger)]/5 p-3 text-xs text-[var(--status-danger)]">
          {error}
        </Card>
      )}

      {/* Campaign Filter & Batch Selector */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Card className="lg:col-span-4">
          <CardHeader>
            <div className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-[var(--accent-primary)]" />
              <CardTitle>Bulk Batch Management</CardTitle>
            </div>
            <CardDescription>
              Select a campaign and creative batch to inspect generated assets.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <Select
              label="Campaign Filter"
              value={selectedCampaignId}
              onChange={(e) => setSelectedCampaignId(e.target.value)}
              options={[
                { value: 'all', label: 'All Campaigns' },
                ...campaigns.map((c) => ({ value: c.id, label: c.name })),
              ]}
            />

            <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
              {filteredBatches.map((batch) => {
                const isSelected = batch.id === activeBatch?.id;
                return (
                  <button
                    key={batch.id}
                    type="button"
                    onClick={() => {
                      setSelectedBatchId(batch.id);
                      setSelectedAssetId('');
                    }}
                    className={`w-full rounded-lg border p-3 text-left transition-colors cursor-pointer space-y-1.5 ${
                      isSelected
                        ? 'border-[var(--accent-primary)] bg-[var(--accent-subtle)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[var(--text-primary)] truncate">
                        {batch.name}
                      </span>
                      <StatusPill status={batch.status} />
                    </div>
                    <p className="text-[11px] text-[var(--text-secondary)] line-clamp-2">
                      {batch.briefSummary}
                    </p>
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-[var(--text-muted)]">
                      <span>ID: {batch.id}</span>
                      <span>•</span>
                      <span>
                        {batch.completedCount}/{batch.requestedCount} assets
                      </span>
                      <span>•</span>
                      <span>{batch.targetPlatforms.join(', ').toUpperCase()}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </CardContent>
        </Card>

        {/* Visual SVG Previews Grid for Selected Batch */}
        <div className="space-y-4 lg:col-span-8">
          {!activeBatch || batchAssets.length === 0 ? (
            <EmptyState
              icon={<Layers className="h-5 w-5" />}
              title="No assets in this batch"
              description="Create a new creative batch or choose another campaign batch."
            />
          ) : (
            <>
              <Card>
                <CardHeader className="flex flex-row items-center justify-between gap-2">
                  <div>
                    <CardTitle>{activeBatch.name} — Visual Previews</CardTitle>
                    <CardDescription>{activeBatch.briefSummary}</CardDescription>
                  </div>
                  <Badge variant="neutral" className="font-mono">
                    {batchAssets.length} Assets
                  </Badge>
                </CardHeader>
                <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {batchAssets.map((asset) => {
                    const isSelected = asset.id === activeAsset?.id;
                    return (
                      <div
                        key={asset.id}
                        onClick={() => setSelectedAssetId(asset.id)}
                        className={`rounded-lg border p-3 transition-colors cursor-pointer space-y-2.5 ${
                          isSelected
                            ? 'border-[var(--accent-primary)] bg-[var(--accent-subtle)]/40'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)]'
                        }`}
                      >
                        <SvgPreview
                          svgContent={asset.svgContent}
                          imageUrl={asset.imageUrl}
                          title={asset.title}
                        />
                        <div className="space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-[var(--text-primary)] truncate">
                              {asset.title}
                            </span>
                            <StatusPill status={asset.status} />
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono text-[var(--text-muted)]">
                            <Badge variant="neutral">{asset.targetPlatform.toUpperCase()}</Badge>
                            <Badge variant="neutral">
                              {asset.width}×{asset.height} ({asset.aspectRatio})
                            </Badge>
                            <Badge variant="info">Rev v{asset.currentRevisionNumber}</Badge>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </CardContent>
              </Card>

              {/* Before & After Comparison + 9-Axis Evaluation */}
              {activeAsset && (
                <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
                  <Card className="xl:col-span-7">
                    <CardHeader>
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <GitCompare className="h-4 w-4 text-[var(--accent-primary)]" />
                          <CardTitle>Before & After Design Comparison</CardTitle>
                        </div>
                        <Badge variant="success">Immutable History</Badge>
                      </div>
                      <CardDescription>
                        Original assets are never overwritten. Each revision appends a permanent snapshot.
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      {latestRevision ? (
                        <>
                          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            <div className="space-y-1.5">
                              <span className="text-[11px] font-mono uppercase text-[var(--text-muted)]">
                                Previous (Rev #{Math.max(1, latestRevision.revisionNumber - 1)})
                              </span>
                              <SvgPreview
                                svgContent={latestRevision.previousSvg}
                                imageUrl={latestRevision.previousImageUrl}
                                title="Previous Revision"
                              />
                            </div>
                            <div className="space-y-1.5">
                              <span className="text-[11px] font-mono uppercase text-[var(--status-success)]">
                                Current (Rev #{latestRevision.revisionNumber})
                              </span>
                              <SvgPreview
                                svgContent={latestRevision.newSvg ?? activeAsset.svgContent}
                                imageUrl={latestRevision.newImageUrl}
                                title="Current Revision"
                              />
                            </div>
                          </div>

                          <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 text-xs space-y-1.5">
                            <div className="flex items-center justify-between">
                              <span className="font-semibold text-[var(--text-primary)]">
                                Reason for Change
                              </span>
                              {comparison && (
                                <Badge variant={comparison.scoreDelta >= 0 ? 'success' : 'warning'}>
                                  Score Δ {comparison.scoreDelta >= 0 ? `+${comparison.scoreDelta}` : comparison.scoreDelta}
                                </Badge>
                              )}
                            </div>
                            <p className="text-[var(--text-secondary)]">
                              {latestRevision.reasonForChange}
                            </p>
                            <ul className="list-disc pl-4 text-[11px] text-[var(--text-secondary)] space-y-0.5">
                              {latestRevision.changesMade.map((c, idx) => (
                                <li key={idx}>{c}</li>
                              ))}
                            </ul>
                          </div>
                        </>
                      ) : (
                        <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 text-xs text-[var(--text-secondary)]">
                          Initial version (Rev #1). Send a revision instruction from Google Stitch or Creative Review to create an immutable v2 comparison.
                        </div>
                      )}

                      {revisions.length > 0 && (
                        <div className="space-y-1.5">
                          <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
                            <History className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                            <span>Immutable Version Timeline ({revisions.length})</span>
                          </div>
                          <div className="space-y-1">
                            {revisions.map((rev) => (
                              <div
                                key={rev.id}
                                className="flex items-center justify-between rounded border border-[var(--border-subtle)] px-2.5 py-1.5 text-[11px]"
                              >
                                <span className="font-mono font-medium">
                                  Rev #{rev.revisionNumber} ({rev.metadata.provider})
                                </span>
                                <span className="text-[var(--text-secondary)] truncate max-w-[220px]">
                                  {rev.reasonForChange}
                                </span>
                                <span className="font-mono text-[var(--accent-primary)]">
                                  {rev.evaluationScores.overall}/100
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </CardContent>
                  </Card>

                  {/* 9-Axis Creative Evaluation */}
                  <Card className="xl:col-span-5">
                    <CardHeader>
                      <div className="flex items-center justify-between gap-2">
                        <CardTitle>9-Axis Creative Evaluation</CardTitle>
                        <ProvenanceBadge provenance="estimated" />
                      </div>
                      <CardDescription>
                        Design rubric scoring for {activeAsset.title}
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <div className="rounded-md border border-[var(--status-warning)]/35 bg-[var(--status-warning)]/10 p-2.5 text-[11px] text-[var(--status-warning)] flex items-start gap-2">
                        <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
                        <span>
                          <strong>Disclaimer:</strong> AI creative evaluation scores are heuristic rubric checks and are <strong>NOT proof of real social-media performance</strong>.
                        </span>
                      </div>

                      {creativeAxes.length > 0 ? (
                        <div className="space-y-2">
                          {creativeAxes.map((axis) => (
                            <div key={axis.label} className="space-y-1">
                              <div className="flex items-center justify-between text-xs">
                                <span className="text-[var(--text-primary)]">{axis.label}</span>
                                <span className="font-mono tabular-nums text-[var(--text-secondary)]">
                                  {axis.score}/100
                                </span>
                              </div>
                              <div className="h-1.5 w-full rounded-full bg-[var(--bg-elevated)] overflow-hidden">
                                <div
                                  className="h-full rounded-full bg-[var(--accent-primary)]"
                                  style={{ width: `${axis.score}%` }}
                                />
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
                          <AlertCircle className="h-4 w-4" />
                          <span>No evaluation recorded yet.</span>
                        </div>
                      )}

                      <Button
                        variant="secondary"
                        size="sm"
                        className="w-full"
                        icon={<Sparkles className="h-3.5 w-3.5" />}
                        onClick={() => void handleEvaluateAsset()}
                        loading={evaluating}
                      >
                        Re-run 9-Axis Creative Rubric
                      </Button>
                    </CardContent>
                  </Card>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Create Batch Modal */}
      <Modal
        open={batchModalOpen}
        onClose={() => setBatchModalOpen(false)}
        title="Create Creative Asset Batch"
        description="Generate a simulated batch of platform-sized visual concepts for a campaign."
      >
        <div className="space-y-3">
          <Input
            label="Batch Name"
            value={newBatchName}
            onChange={(e) => setNewBatchName(e.target.value)}
            placeholder="e.g. v2.4 Architecture Diagrams"
            required
          />
          <Textarea
            label="Creative Brief & Brand Guidelines"
            value={newBatchBrief}
            onChange={(e) => setNewBatchBrief(e.target.value)}
            placeholder="Describe visual hierarchy, technical diagram elements, and dark-mode contrast requirements."
            rows={3}
            required
          />
          <div className="grid grid-cols-2 gap-3">
            <Select
              label="Target Platform"
              value={newBatchPlatform}
              onChange={(e) => setNewBatchPlatform(e.target.value as Platform)}
              options={[
                { value: 'x', label: 'X (1200×675)' },
                { value: 'instagram', label: 'Instagram (1080×1350)' },
                { value: 'reddit', label: 'Reddit (1200×675)' },
                { value: 'linkedin', label: 'LinkedIn (1200×675)' },
              ]}
            />
            <Input
              label="Asset Count (1–6)"
              type="number"
              min={1}
              max={6}
              value={newBatchCount}
              onChange={(e) => setNewBatchCount(e.target.value)}
            />
          </div>
          <div className="flex items-center justify-end gap-2 border-t border-[var(--border-subtle)] pt-3">
            <Button variant="ghost" size="sm" onClick={() => setBatchModalOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => void handleCreateBatch()}
              loading={creatingBatch}
              disabled={!newBatchName.trim() || !newBatchBrief.trim()}
            >
              Create Batch
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
