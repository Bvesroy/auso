import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  GitBranch,
  Lightbulb,
  Plus,
  Search,
  ShieldAlert,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  DataTable,
  EmptyState,
  Input,
  MetricCard,
  Modal,
  PageHeader,
  Select,
  StatusPill,
  Tabs,
  Textarea,
  type DataTableColumn,
  type TabItem,
} from '@/components/ui';
import { useServices } from '@/context/ServicesContext';
import type {
  Campaign,
  CampaignCategory,
  ContentIdea,
  ContentOrigin,
  DuplicateCheckResult,
  Platform,
  Repository,
} from '@/types/domain';

type OriginTab = 'all' | ContentOrigin;

const ORIGIN_LABELS: Record<ContentOrigin, string> = {
  event_driven: 'Event-driven',
  evergreen: 'Evergreen',
  opportunity_driven: 'Opportunity-driven',
};

const PLATFORM_OPTIONS: Array<{ value: Platform; label: string }> = [
  { value: 'x', label: 'X' },
  { value: 'reddit', label: 'Reddit' },
  { value: 'hackernews', label: 'Hacker News' },
  { value: 'linkedin', label: 'LinkedIn' },
  { value: 'instagram', label: 'Instagram' },
  { value: 'threads', label: 'Threads' },
];

const CATEGORY_OPTIONS: Array<{ value: CampaignCategory; label: string }> = [
  { value: 'new_product_announcement', label: 'New Product Announcement' },
  { value: 'feature_launch', label: 'Feature Launch' },
  { value: 'product_demo', label: 'Product Demo' },
  { value: 'tutorial', label: 'Tutorial' },
  { value: 'technical_explanation', label: 'Technical Explanation' },
  { value: 'problem_solution', label: 'Problem / Solution' },
  { value: 'comparison', label: 'Comparison' },
  { value: 'use_case', label: 'Use Case' },
  { value: 'developer_education', label: 'Developer Education' },
  { value: 'project_milestone', label: 'Project Milestone' },
  { value: 'community_contribution', label: 'Community Contribution' },
  { value: 'evergreen', label: 'Evergreen' },
];

function getPriorityLabel(noveltyScore: number): { label: string; variant: 'success' | 'info' | 'warning' } {
  if (noveltyScore >= 85) return { label: 'High', variant: 'success' };
  if (noveltyScore >= 65) return { label: 'Medium', variant: 'info' };
  return { label: 'Low', variant: 'warning' };
}

export function ContentInventoryPage() {
  const services = useServices();

  const [ideas, setIdeas] = useState<ContentIdea[]>([]);
  const [repositories, setRepositories] = useState<Repository[]>([]);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [originTab, setOriginTab] = useState<OriginTab>('all');
  const [search, setSearch] = useState('');
  const [repoFilter, setRepoFilter] = useState<string>('all');
  const [platformFilter, setPlatformFilter] = useState<'all' | Platform>('all');

  // Add Idea Modal
  const [addOpen, setAddOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [angle, setAngle] = useState('');
  const [hookHypothesis, setHookHypothesis] = useState('');
  const [repositoryId, setRepositoryId] = useState('');
  const [campaignId, setCampaignId] = useState('');
  const [origin, setOrigin] = useState<ContentOrigin>('evergreen');
  const [category, setCategory] = useState<CampaignCategory>('technical_explanation');
  const [platforms, setPlatforms] = useState<Platform[]>(['x', 'reddit']);
  const [submitting, setSubmitting] = useState(false);
  const [modalDupCheck, setModalDupCheck] = useState<DuplicateCheckResult | null>(null);
  const [checkingDup, setCheckingDup] = useState(false);

  // Row-level duplicate check feedback
  const [rowDupBanner, setRowDupBanner] = useState<{
    ideaTitle: string;
    result: DuplicateCheckResult;
  } | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [ideasRes, reposRes, campsRes] = await Promise.all([
        services.content.listIdeas(),
        services.repositories.list(),
        services.campaigns.list(),
      ]);
      if (ideasRes.error) setError(ideasRes.error);
      else setIdeas(ideasRes.data);
      if (reposRes.error) setError((prev) => prev ?? reposRes.error ?? null);
      else setRepositories(reposRes.data);
      if (campsRes.error) setError((prev) => prev ?? campsRes.error ?? null);
      else setCampaigns(campsRes.data);
      if (reposRes.data.length > 0) {
        setRepositoryId((prev) => prev || reposRes.data[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load content inventory.');
    } finally {
      setLoading(false);
    }
  }, [services]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const repoById = useMemo(() => {
    const map = new Map<string, Repository>();
    for (const r of repositories) map.set(r.id, r);
    return map;
  }, [repositories]);

  const campaignById = useMemo(() => {
    const map = new Map<string, Campaign>();
    for (const c of campaigns) map.set(c.id, c);
    return map;
  }, [campaigns]);

  const counts = useMemo(() => {
    return {
      all: ideas.length,
      event_driven: ideas.filter((i) => i.origin === 'event_driven').length,
      evergreen: ideas.filter((i) => i.origin === 'evergreen').length,
      opportunity_driven: ideas.filter((i) => i.origin === 'opportunity_driven').length,
    };
  }, [ideas]);

  const filteredIdeas = useMemo(() => {
    const q = search.trim().toLowerCase();
    return ideas.filter((idea) => {
      if (originTab !== 'all' && idea.origin !== originTab) return false;
      if (repoFilter !== 'all' && idea.repositoryId !== repoFilter) return false;
      if (platformFilter !== 'all' && !idea.targetPlatforms.includes(platformFilter)) return false;
      if (q) {
        const repoName = repoById.get(idea.repositoryId)?.fullName ?? '';
        const haystack = `${idea.title} ${idea.angle} ${idea.hookHypothesis} ${repoName}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [ideas, originTab, repoFilter, platformFilter, search, repoById]);

  const runModalDuplicateCheck = async () => {
    if (!repositoryId || (!title.trim() && !angle.trim())) return;
    setCheckingDup(true);
    setError(null);
    try {
      const res = await services.content.checkDuplicates({
        repositoryId,
        title: title.trim(),
        angle: angle.trim(),
      });
      if (res.error) setError(res.error);
      else setModalDupCheck(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to check duplicates.');
    } finally {
      setCheckingDup(false);
    }
  };

  const runRowDuplicateCheck = async (idea: ContentIdea) => {
    setCheckingDup(true);
    setError(null);
    try {
      const res = await services.content.checkDuplicates({
        repositoryId: idea.repositoryId,
        title: idea.title,
        angle: idea.angle,
        excludeContentId: idea.id,
      });
      if (res.error) setError(res.error);
      else setRowDupBanner({ ideaTitle: idea.title, result: res.data });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to check duplicates.');
    } finally {
      setCheckingDup(false);
    }
  };

  const togglePlatform = (p: Platform) => {
    setPlatforms((prev) => (prev.includes(p) ? prev.filter((x) => x !== p) : [...prev, p]));
  };

  const handleCreateIdea = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !angle.trim() || !repositoryId || platforms.length === 0) return;

    setSubmitting(true);
    setError(null);
    try {
      const res = await services.content.createIdea({
        repositoryId,
        campaignId: campaignId || null,
        title: title.trim(),
        angle: angle.trim(),
        hookHypothesis: hookHypothesis.trim() || angle.trim(),
        category,
        origin,
        targetPlatforms: platforms,
      });
      if (res.error) {
        setError(res.error);
        return;
      }
      setIdeas((prev) => [res.data, ...prev]);
      setAddOpen(false);
      setTitle('');
      setAngle('');
      setHookHypothesis('');
      setModalDupCheck(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create content idea.');
    } finally {
      setSubmitting(false);
    }
  };

  const tabs: TabItem[] = [
    { id: 'all', label: 'All Sources', count: counts.all },
    { id: 'event_driven', label: 'Event-driven', count: counts.event_driven },
    { id: 'evergreen', label: 'Evergreen', count: counts.evergreen },
    { id: 'opportunity_driven', label: 'Opportunity-driven', count: counts.opportunity_driven },
  ];

  const columns: DataTableColumn<ContentIdea>[] = [
    {
      key: 'idea',
      header: 'Content Idea',
      sortable: true,
      sortValue: (row) => row.title,
      render: (row) => (
        <div className="min-w-0 max-w-sm py-0.5">
          <div className="font-medium text-xs text-[var(--text-primary)] truncate">
            {row.title}
          </div>
          <div className="mt-0.5 text-[11px] text-[var(--text-secondary)] line-clamp-1">
            {row.angle}
          </div>
          <div className="mt-1 flex items-center gap-1.5 text-[10px] text-[var(--text-muted)] font-mono">
            {row.sourceEventId && <span>Ref: {row.sourceEventId}</span>}
            {row.sourceDiscussionId && <span>Ref: {row.sourceDiscussionId}</span>}
            {!row.sourceEventId && !row.sourceDiscussionId && <span>Ref: evergreen-bank</span>}
          </div>
        </div>
      ),
    },
    {
      key: 'origin',
      header: 'Origin',
      sortable: true,
      sortValue: (row) => row.origin,
      render: (row) => <Badge variant="info">{ORIGIN_LABELS[row.origin]}</Badge>,
    },
    {
      key: 'project',
      header: 'Project / Campaign',
      sortable: true,
      sortValue: (row) => repoById.get(row.repositoryId)?.name ?? row.repositoryId,
      render: (row) => (
        <div className="space-y-0.5 text-xs">
          <div className="inline-flex items-center gap-1 font-mono text-[var(--text-primary)]">
            <GitBranch className="h-3 w-3 text-[var(--text-muted)]" />
            {repoById.get(row.repositoryId)?.name ?? row.repositoryId}
          </div>
          <div className="text-[11px] text-[var(--text-muted)] truncate max-w-[160px]">
            {row.campaignId
              ? campaignById.get(row.campaignId)?.name ?? row.campaignId
              : 'Unassigned'}
          </div>
        </div>
      ),
    },
    {
      key: 'platforms',
      header: 'Platforms',
      render: (row) => (
        <div className="flex flex-wrap gap-1">
          {row.targetPlatforms.map((p) => (
            <Badge key={p} variant="neutral">
              {p}
            </Badge>
          ))}
        </div>
      ),
    },
    {
      key: 'priority',
      header: 'Priority',
      sortable: true,
      sortValue: (row) => row.noveltyScore,
      render: (row) => {
        const p = getPriorityLabel(row.noveltyScore);
        return (
          <div className="flex items-center gap-1.5">
            <Badge variant={p.variant}>{p.label}</Badge>
            <span className="font-mono text-[11px] text-[var(--text-muted)]">
              {row.noveltyScore}
            </span>
          </div>
        );
      },
    },
    {
      key: 'duplicate',
      header: 'Duplicate Check',
      sortable: true,
      sortValue: (row) => (row.similarityWarning || row.status === 'duplicate' ? 1 : 0),
      render: (row) =>
        row.status === 'duplicate' || row.similarityWarning ? (
          <div className="space-y-1">
            <Badge variant="warning" className="gap-1">
              <AlertTriangle className="h-3 w-3" />
              {row.status === 'duplicate' ? 'Duplicate' : 'Similarity Flag'}
            </Badge>
            {row.similarityWarning && (
              <div className="text-[10px] text-[var(--status-warning)] max-w-[180px] line-clamp-1">
                {row.similarityWarning}
              </div>
            )}
          </div>
        ) : (
          <Badge variant="success" className="gap-1">
            <CheckCircle2 className="h-3 w-3" />
            Unique
          </Badge>
        ),
    },
    {
      key: 'status',
      header: 'Status & Date',
      sortable: true,
      sortValue: (row) => row.createdAt,
      render: (row) => (
        <div className="space-y-1">
          <StatusPill status={row.status} />
          <div className="text-[10px] font-mono text-[var(--text-muted)]">
            {new Date(row.createdAt).toLocaleDateString()}
          </div>
        </div>
      ),
    },
    {
      key: 'actions',
      header: '',
      align: 'right',
      render: (row) => (
        <Button
          size="sm"
          variant="ghost"
          onClick={(e) => {
            e.stopPropagation();
            void runRowDuplicateCheck(row);
          }}
        >
          Check Dup
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Content Inventory"
        description="Always-on content pipeline across Event-driven, Evergreen, and Opportunity-driven sources with automated duplicate detection."
        badge={<Badge variant="default">{ideas.length} Ideas</Badge>}
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              icon={<ShieldAlert className="h-3.5 w-3.5" />}
              loading={checkingDup}
              onClick={() => {
                if (filteredIdeas[0]) void runRowDuplicateCheck(filteredIdeas[0]);
              }}
              disabled={filteredIdeas.length === 0}
            >
              Run Duplicate Check
            </Button>
            <Button
              variant="primary"
              icon={<Plus className="h-3.5 w-3.5" />}
              onClick={() => setAddOpen(true)}
            >
              Add Content Idea
            </Button>
          </div>
        }
      />

      {error && (
        <div
          role="alert"
          className="flex items-center justify-between rounded-lg border border-[var(--status-danger)]/30 bg-[var(--status-danger)]/10 px-4 py-3 text-xs text-[var(--status-danger)]"
        >
          <span>{error}</span>
          <Button variant="ghost" size="sm" onClick={() => void loadData()}>
            Retry
          </Button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard label="Event-driven Ideas" value={counts.event_driven} provenance="demo" />
        <MetricCard label="Evergreen Bank" value={counts.evergreen} provenance="demo" />
        <MetricCard
          label="Opportunity-driven"
          value={counts.opportunity_driven}
          provenance="demo"
        />
        <MetricCard
          label="Duplicate / Flagged"
          value={ideas.filter((i) => i.status === 'duplicate' || Boolean(i.similarityWarning)).length}
          provenance="demo"
        />
      </div>

      {rowDupBanner && (
        <Card className="border-[var(--accent-primary)]/40">
          <CardContent className="p-3.5 flex items-center justify-between gap-3">
            <div className="text-xs">
              <span className="font-semibold text-[var(--text-primary)]">
                Duplicate Check for &ldquo;{rowDupBanner.ideaTitle}&rdquo;:
              </span>{' '}
              <span className="text-[var(--text-secondary)]">
                {rowDupBanner.result.isDuplicate
                  ? `Potential duplicate (${Math.round(rowDupBanner.result.highestSimilarity * 100)}% similarity). ${rowDupBanner.result.reason ?? ''}`
                  : `Unique angle (${Math.round(rowDupBanner.result.highestSimilarity * 100)}% max similarity).`}
              </span>
            </div>
            <Button size="sm" variant="ghost" onClick={() => setRowDupBanner(null)}>
              Dismiss
            </Button>
          </CardContent>
        </Card>
      )}

      <Tabs
        tabs={tabs}
        activeTab={originTab}
        onChange={(id) => setOriginTab(id as OriginTab)}
      />

      {/* Filters */}
      <Card>
        <CardContent className="p-3.5">
          <div className="grid grid-cols-1 gap-2.5 md:grid-cols-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search ideas, angles, hooks..."
                className="pl-8"
              />
            </div>
            <Select
              value={repoFilter}
              onChange={(e) => setRepoFilter(e.target.value)}
              options={[
                { value: 'all', label: 'All Projects' },
                ...repositories.map((r) => ({ value: r.id, label: r.fullName })),
              ]}
            />
            <Select
              value={platformFilter}
              onChange={(e) => setPlatformFilter(e.target.value as 'all' | Platform)}
              options={[
                { value: 'all', label: 'All Platforms' },
                ...PLATFORM_OPTIONS,
              ]}
            />
          </div>
        </CardContent>
      </Card>

      {loading ? (
        <Card>
          <CardContent className="py-10 text-center text-xs text-[var(--text-muted)]">
            Loading content inventory...
          </CardContent>
        </Card>
      ) : filteredIdeas.length === 0 ? (
        <EmptyState
          icon={<Lightbulb className="h-4 w-4" />}
          title="No content ideas in this view"
          description="Add a new idea or switch origin tabs."
          action={
            <Button variant="primary" onClick={() => setAddOpen(true)}>
              Add Content Idea
            </Button>
          }
        />
      ) : (
        <DataTable
          columns={columns}
          data={filteredIdeas}
          keyExtractor={(row) => row.id}
          pageSize={10}
        />
      )}

      {/* Add Content Idea Modal */}
      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add Content Idea"
        description="Add an idea to the always-on content inventory and verify uniqueness against existing items."
        size="lg"
      >
        <form onSubmit={handleCreateIdea} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Select
              label="Target Project"
              required
              value={repositoryId}
              onChange={(e) => setRepositoryId(e.target.value)}
              options={repositories.map((r) => ({ value: r.id, label: r.fullName }))}
            />
            <Select
              label="Campaign (Optional)"
              value={campaignId}
              onChange={(e) => setCampaignId(e.target.value)}
              options={[
                { value: '', label: 'Unassigned (Backlog)' },
                ...campaigns.map((c) => ({ value: c.id, label: c.name })),
              ]}
            />
          </div>

          <Input
            label="Idea Title"
            required
            placeholder="e.g., Why single-file SQLite + HNSW beats managed vector DBs under 100k docs"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />

          <Textarea
            label="Core Angle"
            required
            rows={2}
            placeholder="What concrete technical insight or comparison makes this worth reading?"
            value={angle}
            onChange={(e) => setAngle(e.target.value)}
          />

          <Input
            label="Hook Hypothesis"
            placeholder="Opening line or benchmark hook"
            value={hookHypothesis}
            onChange={(e) => setHookHypothesis(e.target.value)}
          />

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Select
              label="Source Origin"
              value={origin}
              onChange={(e) => setOrigin(e.target.value as ContentOrigin)}
              options={[
                { value: 'event_driven', label: 'Event-driven' },
                { value: 'evergreen', label: 'Evergreen' },
                { value: 'opportunity_driven', label: 'Opportunity-driven' },
              ]}
            />
            <Select
              label="Content Category"
              value={category}
              onChange={(e) => setCategory(e.target.value as CampaignCategory)}
              options={CATEGORY_OPTIONS}
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[var(--text-primary)]">
              Target Platforms
            </label>
            <div className="flex flex-wrap gap-2">
              {PLATFORM_OPTIONS.map((p) => {
                const selected = platforms.includes(p.value);
                return (
                  <button
                    key={p.value}
                    type="button"
                    onClick={() => togglePlatform(p.value)}
                    className={`rounded-md border px-2.5 py-1 text-xs font-medium cursor-pointer ${
                      selected
                        ? 'border-[var(--accent-primary)] bg-[var(--accent-subtle)] text-[var(--accent-primary)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>
          </div>

          {modalDupCheck && (
            <div
              className={`rounded-md border p-3 text-xs ${
                modalDupCheck.isDuplicate
                  ? 'border-[var(--status-warning)]/40 bg-[var(--status-warning)]/10 text-[var(--status-warning)]'
                  : 'border-[var(--status-success)]/40 bg-[var(--status-success)]/10 text-[var(--status-success)]'
              }`}
            >
              {modalDupCheck.isDuplicate
                ? `Duplicate warning (${Math.round(modalDupCheck.highestSimilarity * 100)}% similarity): ${modalDupCheck.reason ?? 'Similar idea already exists.'}`
                : `No duplicates detected (${Math.round(modalDupCheck.highestSimilarity * 100)}% max similarity).`}
            </div>
          )}

          <div className="flex items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3">
            <Button
              type="button"
              variant="secondary"
              loading={checkingDup}
              onClick={() => void runModalDuplicateCheck()}
            >
              Run Duplicate Check
            </Button>
            <div className="flex items-center gap-2">
              <Button variant="ghost" onClick={() => setAddOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" loading={submitting}>
                Save Content Idea
              </Button>
            </div>
          </div>
        </form>
      </Modal>
    </div>
  );
}
