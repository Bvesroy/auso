import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  FileText,
  FlaskConical,
  GitBranch,
  History,
  Layers,
  Lightbulb,
  Palette,
  Plus,
  Search,
  Sparkles,
  TrendingUp,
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
  Drawer,
  EmptyState,
  Input,
  MetricCard,
  Modal,
  PageHeader,
  ProvenanceBadge,
  Select,
  StatusPill,
  Tabs,
  Textarea,
  type DataTableColumn,
  type TabItem,
} from '@/components/ui';
import { useServices } from '@/context/ServicesContext';
import { mockAudienceProfiles } from '@/data/mockData';
import type {
  ApprovalPolicyMode,
  AttributionRecord,
  Campaign,
  CampaignCategory,
  CampaignStatus,
  CampaignTemplate,
  ContentIdea,
  ContentItem,
  ContentOrigin,
  ContentVariant,
  CreativeAsset,
  CreativeRevision,
  Experiment,
  Platform,
  PublishedPost,
  Repository,
  ScheduledPost,
  SocialAnalytics,
  WritingRevision,
} from '@/types/domain';

const ALL_CAMPAIGN_CATEGORIES: Array<{ value: CampaignCategory; label: string }> = [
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

const ALL_PLATFORMS: Array<{ value: Platform; label: string }> = [
  { value: 'x', label: 'X (Twitter)' },
  { value: 'reddit', label: 'Reddit' },
  { value: 'hackernews', label: 'Hacker News' },
  { value: 'linkedin', label: 'LinkedIn' },
  { value: 'instagram', label: 'Instagram' },
  { value: 'threads', label: 'Threads' },
];

const APPROVAL_POLICIES: Array<{ value: ApprovalPolicyMode; label: string }> = [
  { value: 'autonomous', label: 'Autonomous (Auto-publish verified)' },
  { value: 'manual_selected_campaigns', label: 'Manual Approval (This Campaign)' },
  { value: 'manual_selected_platforms', label: 'Manual on Selected Platforms' },
  { value: 'manual_high_risk', label: 'Manual for High-Risk Only' },
];

const ORIGINS: Array<{ value: ContentOrigin; label: string }> = [
  { value: 'event_driven', label: 'Event-driven' },
  { value: 'evergreen', label: 'Evergreen' },
  { value: 'opportunity_driven', label: 'Opportunity-driven' },
];

const LANGUAGES = ['English', 'Spanish', 'German', 'French', 'Japanese', 'Portuguese'];

function formatCategory(cat: CampaignCategory): string {
  return ALL_CAMPAIGN_CATEGORIES.find((c) => c.value === cat)?.label ?? cat;
}

function formatPlatform(platform: Platform): string {
  const map: Record<Platform, string> = {
    x: 'X',
    reddit: 'Reddit',
    hackernews: 'HN',
    linkedin: 'LinkedIn',
    instagram: 'Instagram',
    threads: 'Threads',
  };
  return map[platform] ?? platform;
}

function formatDate(iso: string | null): string {
  if (!iso) return 'Ongoing';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

interface CreateCampaignFormState {
  name: string;
  repositoryId: string;
  objective: string;
  targetAudienceIds: string[];
  platforms: Platform[];
  language: string;
  category: CampaignCategory;
  origin: ContentOrigin;
  creativeDirection: string;
  writingDirection: string;
  startDate: string;
  endDate: string;
  budgetedPostCount: number;
  publishingSchedule: string;
  approvalPolicy: ApprovalPolicyMode;
  utmCampaign: string;
  expectedOutcomes: string;
}

function buildInitialForm(repoId: string): CreateCampaignFormState {
  const today = new Date().toISOString().slice(0, 10);
  const nextMonth = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
  return {
    name: '',
    repositoryId: repoId,
    objective: '',
    targetAudienceIds: mockAudienceProfiles[0] ? [mockAudienceProfiles[0].id] : [],
    platforms: ['x', 'reddit'],
    language: 'English',
    category: 'feature_launch',
    origin: 'event_driven',
    creativeDirection: 'Clean technical diagrams, dark-mode terminal cards, zero stock hype.',
    writingDirection: 'Concrete benchmarks, reproducible commands, anti-hype developer tone.',
    startDate: today,
    endDate: nextMonth,
    budgetedPostCount: 8,
    publishingSchedule: 'Tue / Thu 15:00 UTC',
    approvalPolicy: 'manual_high_risk',
    utmCampaign: '',
    expectedOutcomes: 'Drive qualified GitHub visits, documentation clicks, and star velocity.',
  };
}

interface WorkspaceData {
  items: ContentItem[];
  ideas: ContentIdea[];
  assets: CreativeAsset[];
  variants: ContentVariant[];
  scheduled: ScheduledPost[];
  published: PublishedPost[];
  analytics: SocialAnalytics | null;
  attribution: AttributionRecord[];
  experiments: Experiment[];
  creativeRevisions: CreativeRevision[];
  writingRevisions: WritingRevision[];
}

const EMPTY_WORKSPACE: WorkspaceData = {
  items: [],
  ideas: [],
  assets: [],
  variants: [],
  scheduled: [],
  published: [],
  analytics: null,
  attribution: [],
  experiments: [],
  creativeRevisions: [],
  writingRevisions: [],
};

export function CampaignsPage() {
  const services = useServices();

  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [templates, setTemplates] = useState<CampaignTemplate[]>([]);
  const [repositories, setRepositories] = useState<Repository[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | CampaignStatus>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | CampaignCategory>('all');
  const [repoFilter, setRepoFilter] = useState<string>('all');
  const [platformFilter, setPlatformFilter] = useState<'all' | Platform>('all');

  // Create Modal
  const [createOpen, setCreateOpen] = useState(false);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('');
  const [form, setForm] = useState<CreateCampaignFormState>(() => buildInitialForm(''));
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Workspace Drawer
  const [activeCampaign, setActiveCampaign] = useState<Campaign | null>(null);
  const [workspaceTab, setWorkspaceTab] = useState<string>('overview');
  const [workspaceLoading, setWorkspaceLoading] = useState(false);
  const [workspace, setWorkspace] = useState<WorkspaceData>(EMPTY_WORKSPACE);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [campRes, tplRes, repoRes] = await Promise.all([
        services.campaigns.list(),
        services.campaigns.getTemplates(),
        services.repositories.list(),
      ]);
      if (campRes.error) setError(campRes.error);
      else setCampaigns(campRes.data);
      if (tplRes.error) setError((prev) => prev ?? tplRes.error ?? null);
      else setTemplates(tplRes.data);
      if (repoRes.error) setError((prev) => prev ?? repoRes.error ?? null);
      else setRepositories(repoRes.data);
      if (repoRes.data.length > 0) {
        setForm((prev) => (prev.repositoryId ? prev : { ...prev, repositoryId: repoRes.data[0].id }));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load campaigns.');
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

  const filteredCampaigns = useMemo(() => {
    const q = search.trim().toLowerCase();
    return campaigns.filter((c) => {
      if (statusFilter !== 'all' && c.status !== statusFilter) return false;
      if (categoryFilter !== 'all' && c.category !== categoryFilter) return false;
      if (repoFilter !== 'all' && c.repositoryId !== repoFilter) return false;
      if (platformFilter !== 'all' && !c.targetPlatforms.includes(platformFilter)) return false;
      if (q) {
        const repoName = repoById.get(c.repositoryId)?.fullName ?? '';
        const haystack = `${c.name} ${c.objective} ${c.utmCampaign} ${repoName}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [campaigns, statusFilter, categoryFilter, repoFilter, platformFilter, search, repoById]);

  const openWorkspace = useCallback(
    async (campaign: Campaign) => {
      setActiveCampaign(campaign);
      setWorkspaceTab('overview');
      setWorkspaceLoading(true);
      try {
        const [
          itemsRes,
          ideasRes,
          assetsRes,
          variantsRes,
          scheduledRes,
          publishedRes,
          analyticsRes,
          attrRes,
          expRes,
        ] = await Promise.all([
          services.content.listItems({ campaignId: campaign.id }),
          services.content.listIdeas({ campaignId: campaign.id }),
          services.creative.listAssets({ campaignId: campaign.id }),
          services.writing.listVariants(),
          services.publishing.listScheduledPosts({ campaignId: campaign.id }),
          services.publishing.listPublishedPosts({ campaignId: campaign.id }),
          services.analytics.getSocialAnalytics({ campaignId: campaign.id }),
          services.attribution.listRecords({ campaignId: campaign.id }),
          services.experiments.list({ campaignId: campaign.id }),
        ]);

        const itemIds = new Set(itemsRes.data.map((i) => i.id));
        const campaignVariants = variantsRes.data.filter((v) => itemIds.has(v.contentItemId));

        const [creativeRevLists, writingRevLists] = await Promise.all([
          Promise.all(
            assetsRes.data.slice(0, 6).map((a) => services.creative.getAssetRevisions(a.id)),
          ),
          Promise.all(
            campaignVariants.slice(0, 6).map((v) => services.writing.listRevisions(v.id)),
          ),
        ]);

        setWorkspace({
          items: itemsRes.data,
          ideas: ideasRes.data,
          assets: assetsRes.data,
          variants: campaignVariants,
          scheduled: scheduledRes.data,
          published: publishedRes.data,
          analytics: analyticsRes.data,
          attribution: attrRes.data,
          experiments: expRes.data,
          creativeRevisions: creativeRevLists.flatMap((r) => r.data),
          writingRevisions: writingRevLists.flatMap((r) => r.data),
        });
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load campaign workspace.');
      } finally {
        setWorkspaceLoading(false);
      }
    },
    [services],
  );

  const applyTemplate = (tpl: CampaignTemplate) => {
    setSelectedTemplateId(tpl.id);
    const defaultRepoId = form.repositoryId || repositories[0]?.id || '';
    const base = buildInitialForm(defaultRepoId);
    const slug = tpl.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '');
    setForm({
      ...base,
      name: `${tpl.name} — ${repoById.get(defaultRepoId)?.name ?? 'Repository'}`,
      category: tpl.category,
      platforms: tpl.recommendedPlatforms,
      budgetedPostCount: tpl.defaultPostCount,
      objective: tpl.description,
      writingDirection: `Suggested angles: ${tpl.suggestedAngles.join('; ')}`,
      utmCampaign: `${slug}_${new Date().toISOString().slice(0, 7).replace('-', '')}`,
    });
    setFormError(null);
    setCreateOpen(true);
  };

  const openBlankCreateModal = () => {
    setSelectedTemplateId('');
    setForm(buildInitialForm(repositories[0]?.id ?? ''));
    setFormError(null);
    setCreateOpen(true);
  };

  const togglePlatform = (platform: Platform) => {
    setForm((prev) => {
      const exists = prev.platforms.includes(platform);
      const next = exists
        ? prev.platforms.filter((p) => p !== platform)
        : [...prev.platforms, platform];
      return { ...prev, platforms: next };
    });
  };

  const toggleAudience = (audienceId: string) => {
    setForm((prev) => {
      const exists = prev.targetAudienceIds.includes(audienceId);
      const next = exists
        ? prev.targetAudienceIds.filter((id) => id !== audienceId)
        : [...prev.targetAudienceIds, audienceId];
      return { ...prev, targetAudienceIds: next };
    });
  };

  const handleCreateCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) {
      setFormError('Campaign name is required.');
      return;
    }
    if (!form.repositoryId) {
      setFormError('Target repository is required.');
      return;
    }
    if (!form.objective.trim()) {
      setFormError('Campaign objective is required.');
      return;
    }
    if (form.platforms.length === 0) {
      setFormError('Select at least one target platform.');
      return;
    }

    setSubmitting(true);
    setFormError(null);
    try {
      const enrichedObjective = [
        form.objective.trim(),
        form.language !== 'English' ? `[Language: ${form.language}]` : null,
        form.expectedOutcomes.trim() ? `Expected: ${form.expectedOutcomes.trim()}` : null,
      ]
        .filter(Boolean)
        .join(' · ');

      const res = await services.campaigns.create({
        repositoryId: form.repositoryId,
        name: form.name.trim(),
        objective: enrichedObjective,
        category: form.category,
        origin: form.origin,
        targetPlatforms: form.platforms,
        audienceProfileIds: form.targetAudienceIds,
        approvalPolicy: form.approvalPolicy,
        startDate: new Date(form.startDate).toISOString(),
        endDate: form.endDate ? new Date(form.endDate).toISOString() : null,
        budgetedPostCount: Number(form.budgetedPostCount) || 6,
        utmCampaign:
          form.utmCampaign.trim() ||
          form.name
            .trim()
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '_'),
      });

      setCampaigns((prev) => [res.data, ...prev]);
      setCreateOpen(false);
      void openWorkspace(res.data);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to create campaign.');
    } finally {
      setSubmitting(false);
    }
  };

  const columns: DataTableColumn<Campaign>[] = [
    {
      key: 'name',
      header: 'Campaign',
      sortable: true,
      sortValue: (row) => row.name,
      render: (row) => {
        const repo = repoById.get(row.repositoryId);
        return (
          <div className="min-w-0 py-0.5">
            <div className="font-medium text-[var(--text-primary)] truncate">{row.name}</div>
            <div className="mt-0.5 flex items-center gap-2 text-[11px] text-[var(--text-muted)]">
              <span className="inline-flex items-center gap-1 font-mono">
                <GitBranch className="h-3 w-3" />
                {repo?.fullName ?? row.repositoryId}
              </span>
              <span>·</span>
              <span className="font-mono">{row.utmCampaign}</span>
            </div>
          </div>
        );
      },
    },
    {
      key: 'status',
      header: 'Status',
      sortable: true,
      sortValue: (row) => row.status,
      render: (row) => <StatusPill status={row.status} />,
    },
    {
      key: 'category',
      header: 'Category',
      sortable: true,
      sortValue: (row) => formatCategory(row.category),
      render: (row) => <Badge variant="neutral">{formatCategory(row.category)}</Badge>,
    },
    {
      key: 'platforms',
      header: 'Platforms',
      sortValue: (row) => row.targetPlatforms.join(','),
      render: (row) => (
        <div className="flex flex-wrap gap-1">
          {row.targetPlatforms.map((p) => (
            <Badge key={p} variant="default">
              {formatPlatform(p)}
            </Badge>
          ))}
        </div>
      ),
    },
    {
      key: 'progress',
      header: 'Posts',
      align: 'right',
      sortable: true,
      sortValue: (row) => row.publishedPostCount,
      render: (row) => (
        <span className="font-mono text-xs tabular-nums text-[var(--text-secondary)]">
          {row.publishedPostCount}/{row.budgetedPostCount}
        </span>
      ),
    },
    {
      key: 'window',
      header: 'Duration',
      sortable: true,
      sortValue: (row) => row.startDate,
      render: (row) => (
        <span className="text-xs text-[var(--text-secondary)] whitespace-nowrap">
          {formatDate(row.startDate)} → {formatDate(row.endDate)}
        </span>
      ),
    },
  ];

  const workspaceTabs: TabItem[] = [
    { id: 'overview', label: 'Overview' },
    { id: 'pipeline', label: 'Content Pipeline', count: workspace.items.length },
    { id: 'ideas', label: 'Generated Ideas', count: workspace.ideas.length },
    { id: 'creative', label: 'Creative Assets', count: workspace.assets.length },
    { id: 'copy', label: 'Copy Variations', count: workspace.variants.length },
    { id: 'schedule', label: 'Publishing Schedule', count: workspace.scheduled.length },
    { id: 'performance', label: 'Performance' },
    { id: 'experiments', label: 'Experiments', count: workspace.experiments.length },
    {
      id: 'revisions',
      label: 'Revision History',
      count: workspace.creativeRevisions.length + workspace.writingRevisions.length,
    },
  ];

  const activeCount = campaigns.filter((c) => c.status === 'active').length;
  const totalBudgeted = campaigns.reduce((acc, c) => acc + c.budgetedPostCount, 0);
  const totalPublished = campaigns.reduce((acc, c) => acc + c.publishedPostCount, 0);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Campaigns"
        description="Plan, launch, and inspect multi-platform promotion campaigns tied to GitHub repositories, templates, and attribution tracking."
        badge={<Badge variant="default">{campaigns.length} Campaigns</Badge>}
        actions={
          <Button variant="primary" icon={<Plus className="h-3.5 w-3.5" />} onClick={openBlankCreateModal}>
            Create Campaign
          </Button>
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

      {/* Summary KPIs */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard label="Active Campaigns" value={activeCount} provenance="demo" />
        <MetricCard label="Total Campaigns" value={campaigns.length} provenance="demo" />
        <MetricCard
          label="Posts Published / Budgeted"
          value={`${totalPublished} / ${totalBudgeted}`}
          provenance="demo"
        />
        <MetricCard label="Campaign Templates" value={templates.length} provenance="demo" />
      </div>

      {/* Campaign Templates Selector */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-1.5">
              <Sparkles className="h-4 w-4 text-[var(--accent-primary)]" />
              Campaign Templates
            </CardTitle>
            <CardDescription>
              Start from a proven developer-marketing blueprint with pre-configured platforms, category, and angles.
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
            {templates.map((tpl) => (
              <div
                key={tpl.id}
                className="flex flex-col justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/40 p-3.5 hover:border-[var(--border-strong)] transition-colors"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <h4 className="text-xs font-semibold text-[var(--text-primary)]">{tpl.name}</h4>
                    <Badge variant="neutral">{tpl.defaultPostCount} posts</Badge>
                  </div>
                  <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
                    {tpl.description}
                  </p>
                  <div className="flex flex-wrap gap-1 pt-1">
                    <Badge variant="info">{formatCategory(tpl.category)}</Badge>
                    {tpl.recommendedPlatforms.map((p) => (
                      <Badge key={p} variant="neutral">
                        {formatPlatform(p)}
                      </Badge>
                    ))}
                  </div>
                </div>
                <div className="mt-3 pt-2.5 border-t border-[var(--border-subtle)] flex items-center justify-between">
                  <span className="text-[10px] text-[var(--text-muted)]">
                    {tpl.suggestedAngles.length} suggested angles
                  </span>
                  <Button size="sm" variant="secondary" onClick={() => applyTemplate(tpl)}>
                    Use Template
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Filter Bar */}
      <Card>
        <CardContent className="p-3.5">
          <div className="grid grid-cols-1 gap-2.5 md:grid-cols-5">
            <div className="relative md:col-span-2">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search campaigns, objectives, UTM..."
                className="pl-8"
              />
            </div>
            <Select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | CampaignStatus)}
              options={[
                { value: 'all', label: 'All Statuses' },
                { value: 'active', label: 'Active' },
                { value: 'draft', label: 'Draft' },
                { value: 'paused', label: 'Paused' },
                { value: 'completed', label: 'Completed' },
                { value: 'archived', label: 'Archived' },
              ]}
            />
            <Select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as 'all' | CampaignCategory)}
              options={[
                { value: 'all', label: 'All 12 Categories' },
                ...ALL_CAMPAIGN_CATEGORIES,
              ]}
            />
            <div className="grid grid-cols-2 gap-2">
              <Select
                value={repoFilter}
                onChange={(e) => setRepoFilter(e.target.value)}
                options={[
                  { value: 'all', label: 'All Repos' },
                  ...repositories.map((r) => ({ value: r.id, label: r.name })),
                ]}
              />
              <Select
                value={platformFilter}
                onChange={(e) => setPlatformFilter(e.target.value as 'all' | Platform)}
                options={[
                  { value: 'all', label: 'All Platforms' },
                  ...ALL_PLATFORMS,
                ]}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Campaign List */}
      {loading ? (
        <Card>
          <CardContent className="py-10 text-center text-xs text-[var(--text-muted)]">
            Loading campaigns...
          </CardContent>
        </Card>
      ) : filteredCampaigns.length === 0 ? (
        <EmptyState
          title="No campaigns match your filters"
          description="Adjust your search or create a new campaign from a template."
          action={
            <Button variant="primary" onClick={openBlankCreateModal}>
              Create Campaign
            </Button>
          }
        />
      ) : (
        <DataTable
          columns={columns}
          data={filteredCampaigns}
          keyExtractor={(row) => row.id}
          onRowClick={(row) => void openWorkspace(row)}
          pageSize={10}
        />
      )}

      {/* Create Campaign Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create Campaign"
        description={
          selectedTemplateId
            ? 'Pre-filled from template. Review and customize all campaign parameters.'
            : 'Configure repository, audience, platforms, creative/writing direction, schedule, and tracking.'
        }
        size="xl"
      >
        <form onSubmit={handleCreateCampaign} className="space-y-4">
          {formError && (
            <div className="rounded-md border border-[var(--status-danger)]/30 bg-[var(--status-danger)]/10 px-3 py-2 text-xs text-[var(--status-danger)]">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input
              label="Campaign Name"
              required
              placeholder="e.g., VectorLite v0.9 WASM Launch"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
            <Select
              label="Target Repository"
              required
              value={form.repositoryId}
              onChange={(e) => setForm({ ...form, repositoryId: e.target.value })}
              options={repositories.map((r) => ({
                value: r.id,
                label: `${r.fullName} (${r.primaryLanguage ?? 'Multi'})`,
              }))}
            />
          </div>

          <Textarea
            label="Objective"
            required
            rows={2}
            placeholder="What measurable developer outcome should this campaign achieve?"
            value={form.objective}
            onChange={(e) => setForm({ ...form, objective: e.target.value })}
          />

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Select
              label="Content Category (12 supported)"
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value as CampaignCategory })}
              options={ALL_CAMPAIGN_CATEGORIES}
            />
            <Select
              label="Campaign Origin"
              value={form.origin}
              onChange={(e) => setForm({ ...form, origin: e.target.value as ContentOrigin })}
              options={ORIGINS}
            />
            <Select
              label="Language"
              value={form.language}
              onChange={(e) => setForm({ ...form, language: e.target.value })}
              options={LANGUAGES.map((lang) => ({ value: lang, label: lang }))}
            />
          </div>

          {/* Platforms */}
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[var(--text-primary)]">
              Target Platforms <span className="text-[var(--status-danger)]">*</span>
            </label>
            <div className="flex flex-wrap gap-2">
              {ALL_PLATFORMS.map((p) => {
                const selected = form.platforms.includes(p.value);
                return (
                  <button
                    key={p.value}
                    type="button"
                    onClick={() => togglePlatform(p.value)}
                    className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                      selected
                        ? 'border-[var(--accent-primary)] bg-[var(--accent-subtle)] text-[var(--accent-primary)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Target Audience Personas */}
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[var(--text-primary)]">
              Target Audience Personas
            </label>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {mockAudienceProfiles.map((aud) => {
                const selected = form.targetAudienceIds.includes(aud.id);
                return (
                  <button
                    key={aud.id}
                    type="button"
                    onClick={() => toggleAudience(aud.id)}
                    className={`flex items-start justify-between gap-2 rounded-md border p-2 text-left transition-colors cursor-pointer ${
                      selected
                        ? 'border-[var(--accent-primary)] bg-[var(--accent-subtle)]/60'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-[var(--text-primary)] truncate">
                        {aud.name}
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)] truncate">
                        {aud.roleTitle} · {aud.experienceLevel}
                      </div>
                    </div>
                    <Badge variant={selected ? 'default' : 'neutral'}>
                      {selected ? 'Selected' : 'Select'}
                    </Badge>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Textarea
              label="Creative Direction"
              rows={2}
              value={form.creativeDirection}
              onChange={(e) => setForm({ ...form, creativeDirection: e.target.value })}
            />
            <Textarea
              label="Writing Direction"
              rows={2}
              value={form.writingDirection}
              onChange={(e) => setForm({ ...form, writingDirection: e.target.value })}
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
            <Input
              label="Start Date"
              type="date"
              value={form.startDate}
              onChange={(e) => setForm({ ...form, startDate: e.target.value })}
            />
            <Input
              label="End Date"
              type="date"
              value={form.endDate}
              onChange={(e) => setForm({ ...form, endDate: e.target.value })}
            />
            <Input
              label="Budgeted Posts"
              type="number"
              min={1}
              max={100}
              value={form.budgetedPostCount}
              onChange={(e) => setForm({ ...form, budgetedPostCount: Number(e.target.value) })}
            />
            <Input
              label="Publishing Schedule"
              placeholder="e.g., Tue/Thu 15:00 UTC"
              value={form.publishingSchedule}
              onChange={(e) => setForm({ ...form, publishingSchedule: e.target.value })}
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Select
              label="Approval Policy"
              value={form.approvalPolicy}
              onChange={(e) =>
                setForm({ ...form, approvalPolicy: e.target.value as ApprovalPolicyMode })
              }
              options={APPROVAL_POLICIES}
            />
            <Input
              label="Tracking ID (utm_campaign)"
              placeholder="auto-generated-if-blank"
              value={form.utmCampaign}
              onChange={(e) => setForm({ ...form, utmCampaign: e.target.value })}
            />
            <Input
              label="Expected Outcomes"
              value={form.expectedOutcomes}
              onChange={(e) => setForm({ ...form, expectedOutcomes: e.target.value })}
            />
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-[var(--border-subtle)] pt-3">
            <Button variant="ghost" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={submitting}>
              Create Campaign
            </Button>
          </div>
        </form>
      </Modal>

      {/* Campaign Workspace Drawer */}
      <Drawer
        open={Boolean(activeCampaign)}
        onClose={() => setActiveCampaign(null)}
        title={activeCampaign?.name ?? 'Campaign Workspace'}
        description={
          activeCampaign
            ? `${repoById.get(activeCampaign.repositoryId)?.fullName ?? activeCampaign.repositoryId} · ${formatCategory(activeCampaign.category)}`
            : undefined
        }
        width="xl"
      >
        {activeCampaign && (
          <div className="space-y-4">
            <Tabs tabs={workspaceTabs} activeTab={workspaceTab} onChange={setWorkspaceTab} />

            {workspaceLoading ? (
              <div className="py-12 text-center text-xs text-[var(--text-muted)]">
                Loading campaign workspace...
              </div>
            ) : (
              <>
                {workspaceTab === 'overview' && (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusPill status={activeCampaign.status} />
                      <Badge variant="info">{formatCategory(activeCampaign.category)}</Badge>
                      <Badge variant="neutral">{activeCampaign.origin.replace('_', ' ')}</Badge>
                      <Badge variant="neutral" className="font-mono">
                        utm_campaign={activeCampaign.utmCampaign}
                      </Badge>
                    </div>
                    <Card>
                      <CardContent className="space-y-3 p-4">
                        <div>
                          <div className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
                            Objective
                          </div>
                          <p className="mt-1 text-xs text-[var(--text-primary)] leading-relaxed">
                            {activeCampaign.objective}
                          </p>
                        </div>
                        <div className="grid grid-cols-2 gap-3 pt-2 border-t border-[var(--border-subtle)] sm:grid-cols-4">
                          <div>
                            <div className="text-[11px] text-[var(--text-muted)]">Start</div>
                            <div className="text-xs font-medium">{formatDate(activeCampaign.startDate)}</div>
                          </div>
                          <div>
                            <div className="text-[11px] text-[var(--text-muted)]">End</div>
                            <div className="text-xs font-medium">{formatDate(activeCampaign.endDate)}</div>
                          </div>
                          <div>
                            <div className="text-[11px] text-[var(--text-muted)]">Progress</div>
                            <div className="text-xs font-mono font-medium">
                              {activeCampaign.publishedPostCount} / {activeCampaign.budgetedPostCount} posts
                            </div>
                          </div>
                          <div>
                            <div className="text-[11px] text-[var(--text-muted)]">Approval Policy</div>
                            <div className="text-xs font-medium">
                              {activeCampaign.approvalPolicy.replace(/_/g, ' ')}
                            </div>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                    <div className="flex flex-wrap gap-1.5">
                      {activeCampaign.targetPlatforms.map((p) => (
                        <Badge key={p} variant="default">
                          {formatPlatform(p)}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}

                {workspaceTab === 'pipeline' && (
                  <div className="space-y-2.5">
                    {workspace.items.length === 0 ? (
                      <EmptyState
                        icon={<Layers className="h-4 w-4" />}
                        title="No content items in pipeline"
                        description="Convert generated ideas or add content items for this campaign."
                      />
                    ) : (
                      workspace.items.map((item) => (
                        <Card key={item.id}>
                          <CardContent className="p-3.5 space-y-2">
                            <div className="flex items-start justify-between gap-2">
                              <div className="font-medium text-xs text-[var(--text-primary)]">
                                {item.title}
                              </div>
                              <StatusPill status={item.status} />
                            </div>
                            <p className="text-[11px] text-[var(--text-secondary)]">
                              {item.coreMessage}
                            </p>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <Badge variant="neutral">{item.format.replace(/_/g, ' ')}</Badge>
                              <Badge variant="neutral">Fact-check: {item.factCheckStatus}</Badge>
                              {item.qualityScore && (
                                <Badge variant="success">
                                  Quality {item.qualityScore.overall}/100
                                </Badge>
                              )}
                            </div>
                          </CardContent>
                        </Card>
                      ))
                    )}
                  </div>
                )}

                {workspaceTab === 'ideas' && (
                  <div className="space-y-2.5">
                    {workspace.ideas.length === 0 ? (
                      <EmptyState
                        icon={<Lightbulb className="h-4 w-4" />}
                        title="No generated ideas yet"
                        description="Ideas generated for this campaign will appear here."
                      />
                    ) : (
                      workspace.ideas.map((idea) => (
                        <Card key={idea.id}>
                          <CardContent className="p-3.5 space-y-1.5">
                            <div className="flex items-start justify-between gap-2">
                              <div className="text-xs font-medium text-[var(--text-primary)]">
                                {idea.title}
                              </div>
                              <StatusPill status={idea.status} />
                            </div>
                            <p className="text-[11px] text-[var(--text-secondary)]">{idea.angle}</p>
                            <div className="flex items-center gap-2 text-[11px] text-[var(--text-muted)]">
                              <span>Novelty: {idea.noveltyScore}/100</span>
                              <span>·</span>
                              <span>Agent: {idea.createdByAgent.replace(/_/g, ' ')}</span>
                            </div>
                          </CardContent>
                        </Card>
                      ))
                    )}
                  </div>
                )}

                {workspaceTab === 'creative' && (
                  <div className="space-y-2.5">
                    {workspace.assets.length === 0 ? (
                      <EmptyState
                        icon={<Palette className="h-4 w-4" />}
                        title="No creative assets yet"
                        description="Stitch and SVG engine assets for this campaign appear here."
                      />
                    ) : (
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        {workspace.assets.map((asset) => (
                          <Card key={asset.id}>
                            <CardContent className="p-3.5 space-y-2">
                              <div className="flex items-start justify-between gap-2">
                                <div className="text-xs font-medium text-[var(--text-primary)]">
                                  {asset.title}
                                </div>
                                <StatusPill status={asset.status} />
                              </div>
                              <div className="flex flex-wrap gap-1">
                                <Badge variant="default">{formatPlatform(asset.targetPlatform)}</Badge>
                                <Badge variant="neutral">{asset.type.replace(/_/g, ' ')}</Badge>
                                <Badge variant="neutral">Rev #{asset.currentRevisionNumber}</Badge>
                              </div>
                              <p className="text-[11px] text-[var(--text-muted)] line-clamp-2">
                                {asset.promptUsed}
                              </p>
                            </CardContent>
                          </Card>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {workspaceTab === 'copy' && (
                  <div className="space-y-2.5">
                    {workspace.variants.length === 0 ? (
                      <EmptyState
                        icon={<FileText className="h-4 w-4" />}
                        title="No copy variations yet"
                        description="Platform-adapted copy variants will appear here."
                      />
                    ) : (
                      workspace.variants.map((v) => (
                        <Card key={v.id}>
                          <CardContent className="p-3.5 space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-1.5">
                                <Badge variant="default">{formatPlatform(v.platform)}</Badge>
                                <span className="text-[11px] font-mono text-[var(--text-muted)]">
                                  {v.characterCount} chars
                                </span>
                              </div>
                              <StatusPill status={v.status} />
                            </div>
                            {v.headline && (
                              <div className="text-xs font-semibold text-[var(--text-primary)]">
                                {v.headline}
                              </div>
                            )}
                            <p className="whitespace-pre-line text-[11px] text-[var(--text-secondary)]">
                              {v.bodyCopy}
                            </p>
                          </CardContent>
                        </Card>
                      ))
                    )}
                  </div>
                )}

                {workspaceTab === 'schedule' && (
                  <div className="space-y-2.5">
                    {workspace.scheduled.length === 0 && workspace.published.length === 0 ? (
                      <EmptyState
                        icon={<Calendar className="h-4 w-4" />}
                        title="No scheduled or published posts"
                        description="Scheduled slots and live posts for this campaign appear here."
                      />
                    ) : (
                      <>
                        {workspace.scheduled.map((s) => (
                          <Card key={s.id}>
                            <CardContent className="p-3.5 flex items-center justify-between gap-3">
                              <div>
                                <div className="flex items-center gap-2">
                                  <Badge variant="default">{formatPlatform(s.platform)}</Badge>
                                  <span className="text-xs font-mono text-[var(--text-primary)]">
                                    {new Date(s.scheduledFor).toLocaleString()} ({s.timezone})
                                  </span>
                                </div>
                                <div className="mt-1 text-[11px] text-[var(--text-muted)]">
                                  {s.approved ? 'Approved' : 'Awaiting approval'}
                                </div>
                              </div>
                              <StatusPill status={s.status} />
                            </CardContent>
                          </Card>
                        ))}
                        {workspace.published.map((p) => (
                          <Card key={p.id}>
                            <CardContent className="p-3.5 space-y-1.5">
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                  <Badge variant="success">{formatPlatform(p.platform)}</Badge>
                                  <ProvenanceBadge provenance={p.provenance} />
                                </div>
                                <StatusPill status={p.status} />
                              </div>
                              <p className="text-[11px] text-[var(--text-secondary)] line-clamp-2">
                                {p.publishedCopy}
                              </p>
                            </CardContent>
                          </Card>
                        ))}
                      </>
                    )}
                  </div>
                )}

                {workspaceTab === 'performance' && (
                  <div className="space-y-4">
                    {workspace.analytics ? (
                      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                        <MetricCard
                          label="Impressions"
                          value={workspace.analytics.impressions.toLocaleString()}
                          provenance={workspace.analytics.provenance}
                        />
                        <MetricCard
                          label="Engagements"
                          value={workspace.analytics.engagements.toLocaleString()}
                          provenance={workspace.analytics.provenance}
                        />
                        <MetricCard
                          label="Clicks"
                          value={workspace.analytics.clicks.toLocaleString()}
                          provenance={workspace.analytics.provenance}
                        />
                        <MetricCard
                          label="Engagement Rate"
                          value={`${workspace.analytics.engagementRate.toFixed(2)}%`}
                          provenance={workspace.analytics.provenance}
                        />
                      </div>
                    ) : (
                      <EmptyState
                        icon={<TrendingUp className="h-4 w-4" />}
                        title="No analytics snapshots yet"
                      />
                    )}
                    {workspace.attribution.length > 0 && (
                      <Card>
                        <CardHeader>
                          <CardTitle>UTM Attribution Records</CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-2">
                          {workspace.attribution.map((attr) => (
                            <div
                              key={attr.id}
                              className="flex items-center justify-between gap-2 rounded-md border border-[var(--border-subtle)] p-2.5 text-xs"
                            >
                              <div className="min-w-0">
                                <div className="font-mono text-[11px] text-[var(--text-primary)] truncate">
                                  {attr.utmSource} / {attr.utmCampaign} / {attr.utmContent}
                                </div>
                                <div className="text-[11px] text-[var(--text-muted)]">
                                  {attr.clicks} clicks · {attr.githubReferrals} GitHub referrals ·{' '}
                                  {attr.estimatedStarsInfluenced} est. stars
                                </div>
                              </div>
                              <ProvenanceBadge provenance={attr.provenance} />
                            </div>
                          ))}
                        </CardContent>
                      </Card>
                    )}
                  </div>
                )}

                {workspaceTab === 'experiments' && (
                  <div className="space-y-2.5">
                    {workspace.experiments.length === 0 ? (
                      <EmptyState
                        icon={<FlaskConical className="h-4 w-4" />}
                        title="No A/B experiments linked"
                        description="Create hook, format, or visual experiments for this campaign."
                      />
                    ) : (
                      workspace.experiments.map((exp) => (
                        <Card key={exp.id}>
                          <CardContent className="p-3.5 space-y-2">
                            <div className="flex items-start justify-between gap-2">
                              <div className="text-xs font-semibold text-[var(--text-primary)]">
                                {exp.name}
                              </div>
                              <StatusPill status={exp.status} />
                            </div>
                            <p className="text-[11px] text-[var(--text-secondary)]">
                              {exp.hypothesis}
                            </p>
                            <div className="flex flex-wrap gap-1.5">
                              <Badge variant="neutral">Variable: {exp.variableTested}</Badge>
                              <Badge variant="neutral">Metric: {exp.primaryMetric}</Badge>
                              <Badge variant="info">
                                Confidence: {Math.round(exp.confidenceLevel * 100)}%
                              </Badge>
                            </div>
                          </CardContent>
                        </Card>
                      ))
                    )}
                  </div>
                )}

                {workspaceTab === 'revisions' && (
                  <div className="space-y-2.5">
                    {workspace.creativeRevisions.length === 0 &&
                    workspace.writingRevisions.length === 0 ? (
                      <EmptyState
                        icon={<History className="h-4 w-4" />}
                        title="No revision history recorded"
                        description="Immutable creative and writing revision logs appear here."
                      />
                    ) : (
                      <>
                        {workspace.creativeRevisions.map((rev) => (
                          <Card key={rev.id}>
                            <CardContent className="p-3.5 space-y-1.5">
                              <div className="flex items-center justify-between gap-2">
                                <Badge variant="info">Creative Rev #{rev.revisionNumber}</Badge>
                                <span className="text-[11px] font-mono text-[var(--text-muted)]">
                                  {formatDate(rev.createdAt)}
                                </span>
                              </div>
                              <p className="text-xs text-[var(--text-primary)]">
                                {rev.reasonForChange}
                              </p>
                              <div className="text-[11px] text-[var(--text-secondary)]">
                                {rev.changesMade.join(' · ')}
                              </div>
                            </CardContent>
                          </Card>
                        ))}
                        {workspace.writingRevisions.map((rev) => (
                          <Card key={rev.id}>
                            <CardContent className="p-3.5 space-y-1.5">
                              <div className="flex items-center justify-between gap-2">
                                <Badge variant="default">
                                  Writing Rev #{rev.revisionNumber} ({rev.qualityScoreBefore} →{' '}
                                  {rev.qualityScoreAfter})
                                </Badge>
                                <span className="text-[11px] font-mono text-[var(--text-muted)]">
                                  {formatDate(rev.createdAt)}
                                </span>
                              </div>
                              <p className="text-xs text-[var(--text-primary)]">
                                {rev.revisionReason}
                              </p>
                            </CardContent>
                          </Card>
                        ))}
                      </>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </Drawer>
    </div>
  );
}
