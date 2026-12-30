import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Check,
  Edit3,
  ExternalLink,
  FolderGit2,
  GitBranch,
  GitCommit,
  GitFork,
  Image as ImageIcon,
  Layers,
  LayoutGrid,
  Megaphone,
  Palette,
  RefreshCw,
  Search,
  Sparkles,
  Star,
  Table as TableIcon,
  Tag,
  Target,
  Users,
  X,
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
  PageHeader,
  ProvenanceBadge,
  Select,
  StatusPill,
  Textarea,
  Toggle,
  type DataTableColumn,
} from '@/components/ui';
import { useServices } from '@/context/ServicesContext';
import type {
  BrandIdentity,
  Campaign,
  ContentItem,
  Platform,
  ProjectProfile,
  Repository,
  RepositoryPromotionStatus,
} from '@/types/domain';

type ViewMode = 'table' | 'cards';
type PromotionFilter = 'all' | 'enabled' | 'disabled';

const ALL_PLATFORMS: Platform[] = [
  'x',
  'linkedin',
  'hackernews',
  'reddit',
  'threads',
  'instagram',
];

const STATUS_OPTIONS = [
  { value: 'all', label: 'All statuses' },
  { value: 'active', label: 'Active' },
  { value: 'paused', label: 'Paused' },
  { value: 'pending_review', label: 'Pending Review' },
  { value: 'excluded', label: 'Excluded' },
];

const PROMOTION_FILTER_OPTIONS = [
  { value: 'all', label: 'All promotion states' },
  { value: 'enabled', label: 'Promotion enabled' },
  { value: 'disabled', label: 'Promotion disabled' },
];

function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function formatNumber(n: number): string {
  return n.toLocaleString();
}

export function GitHubProjectsPage() {
  const services = useServices();

  const [repositories, setRepositories] = useState<Repository[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [viewMode, setViewMode] = useState<ViewMode>('table');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<RepositoryPromotionStatus | 'all'>('all');
  const [promotionFilter, setPromotionFilter] = useState<PromotionFilter>('all');

  // Drawer & Project Profile state
  const [selectedRepo, setSelectedRepo] = useState<Repository | null>(null);
  const [profile, setProfile] = useState<ProjectProfile | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [relatedCampaigns, setRelatedCampaigns] = useState<Campaign[]>([]);
  const [relatedContent, setRelatedContent] = useState<ContentItem[]>([]);
  const [linkedBrand, setLinkedBrand] = useState<BrandIdentity | null>(null);

  // Editable fields state (description, targetAudience, promotional priority / promotionSettings)
  const [isEditing, setIsEditing] = useState(false);
  const [editDescription, setEditDescription] = useState('');
  const [editTargetAudience, setEditTargetAudience] = useState('');
  const [editMaxPostsPerWeek, setEditMaxPostsPerWeek] = useState('3');
  const [editPreferredPlatforms, setEditPreferredPlatforms] = useState<Platform[]>([]);
  const [editAllowEvergreen, setEditAllowEvergreen] = useState(true);
  const [editAllowCommunity, setEditAllowCommunity] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  const loadRepositories = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await services.repositories.list();
      if (res.error) {
        setError(res.error);
      } else {
        setRepositories(res.data);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load repositories.');
    } finally {
      setLoading(false);
    }
  }, [services]);

  useEffect(() => {
    void loadRepositories();
  }, [loadRepositories]);

  const openProjectDrawer = useCallback(
    async (repo: Repository) => {
      setSelectedRepo(repo);
      setProfile(null);
      setProfileError(null);
      setProfileLoading(true);
      setIsEditing(false);
      setSaveMessage(null);
      setRelatedCampaigns([]);
      setRelatedContent([]);
      setLinkedBrand(null);

      try {
        const [profileRes, campaignsRes, contentRes, brandsRes, masterBrandRes] =
          await Promise.all([
            services.repositories.getProfile(repo.id),
            services.campaigns.list({ repositoryId: repo.id }),
            services.content.listItems({ repositoryId: repo.id }),
            services.brand.listProjectIdentities(repo.id),
            services.brand.getMasterIdentity(),
          ]);

        if (profileRes.error) {
          setProfileError(profileRes.error);
        } else {
          setProfile(profileRes.data);
          if (profileRes.data) {
            setEditDescription(profileRes.data.description);
            setEditTargetAudience(profileRes.data.targetAudience.join(', '));
            setEditMaxPostsPerWeek(String(profileRes.data.promotionSettings.maxPostsPerWeek));
            setEditPreferredPlatforms(profileRes.data.promotionSettings.preferredPlatforms);
            setEditAllowEvergreen(profileRes.data.promotionSettings.allowEvergreen);
            setEditAllowCommunity(profileRes.data.promotionSettings.allowCommunityContributions);

            const brandId = profileRes.data.brandIdentityId;
            if (brandId) {
              const matched =
                brandsRes.data.find((b) => b.id === brandId) ??
                (masterBrandRes.data.id === brandId ? masterBrandRes.data : null);
              setLinkedBrand(matched);
            }
          }
        }

        if (!campaignsRes.error) {
          setRelatedCampaigns(campaignsRes.data);
        }
        if (!contentRes.error) {
          setRelatedContent(contentRes.data);
        }
      } catch (err) {
        setProfileError(
          err instanceof Error ? err.message : 'Failed to load project profile.',
        );
      } finally {
        setProfileLoading(false);
      }
    },
    [services],
  );

  const handleTogglePromotion = useCallback(
    async (repo: Repository, enabled: boolean) => {
      try {
        const res = await services.repositories.togglePromotion(repo.id, enabled);
        if (res.error) {
          setError(res.error);
        } else {
          setRepositories((prev) =>
            prev.map((item) => (item.id === repo.id ? res.data : item)),
          );
          if (selectedRepo?.id === repo.id) {
            setSelectedRepo(res.data);
          }
          if (profile && profile.repositoryId === repo.id) {
            setProfile({
              ...profile,
              promotionSettings: {
                ...profile.promotionSettings,
                enabled,
              },
            });
          }
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to update promotion status.');
      }
    },
    [services, selectedRepo, profile],
  );

  const handleSaveProfileEdits = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (!selectedRepo || !profile) return;

      setSavingProfile(true);
      setProfileError(null);
      setSaveMessage(null);

      const parsedAudience = editTargetAudience
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean);

      const parsedPostsPerWeek = Math.max(
        1,
        Math.min(30, Number.parseInt(editMaxPostsPerWeek, 10) || 1),
      );

      try {
        const res = await services.repositories.updateProfile(selectedRepo.id, {
          description: editDescription.trim(),
          targetAudience: parsedAudience,
          promotionSettings: {
            ...profile.promotionSettings,
            maxPostsPerWeek: parsedPostsPerWeek,
            preferredPlatforms: editPreferredPlatforms,
            allowEvergreen: editAllowEvergreen,
            allowCommunityContributions: editAllowCommunity,
          },
        });

        if (res.error) {
          setProfileError(res.error);
        } else {
          setProfile(res.data);
          setIsEditing(false);
          setSaveMessage('Profile updated.');
        }
      } catch (err) {
        setProfileError(
          err instanceof Error ? err.message : 'Failed to save profile updates.',
        );
      } finally {
        setSavingProfile(false);
      }
    },
    [
      selectedRepo,
      profile,
      editDescription,
      editTargetAudience,
      editMaxPostsPerWeek,
      editPreferredPlatforms,
      editAllowEvergreen,
      editAllowCommunity,
      services,
    ],
  );

  const togglePreferredPlatform = (platform: Platform) => {
    setEditPreferredPlatforms((prev) =>
      prev.includes(platform) ? prev.filter((p) => p !== platform) : [...prev, platform],
    );
  };

  const filteredRepositories = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return repositories.filter((repo) => {
      if (statusFilter !== 'all' && repo.promotionStatus !== statusFilter) {
        return false;
      }
      if (promotionFilter === 'enabled' && !repo.promotionEnabled) {
        return false;
      }
      if (promotionFilter === 'disabled' && repo.promotionEnabled) {
        return false;
      }
      if (q) {
        const haystack = [
          repo.name,
          repo.fullName,
          repo.description,
          repo.primaryLanguage ?? '',
          ...repo.topics,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [repositories, searchQuery, statusFilter, promotionFilter]);

  const summaryMetrics = useMemo(() => {
    const total = repositories.length;
    const activeCount = repositories.filter((r) => r.promotionEnabled && !r.excluded).length;
    const totalStars = repositories.reduce((sum, r) => sum + r.stars, 0);
    const readyProfiles = repositories.filter((r) => Boolean(r.profileId)).length;
    return { total, activeCount, totalStars, readyProfiles };
  }, [repositories]);

  const columns = useMemo<DataTableColumn<Repository>[]>(
    () => [
      {
        key: 'fullName',
        header: 'Repository',
        sortable: true,
        sortValue: (row) => row.fullName,
        render: (row) => (
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-medium text-[var(--text-primary)] truncate">
                {row.fullName}
              </span>
              <Badge variant={row.visibility === 'public' ? 'info' : 'neutral'}>
                {row.visibility}
              </Badge>
            </div>
            <p className="mt-0.5 text-[11px] text-[var(--text-muted)] line-clamp-1 max-w-md">
              {row.description || 'No description'}
            </p>
          </div>
        ),
      },
      {
        key: 'primaryLanguage',
        header: 'Stack',
        sortable: true,
        sortValue: (row) => row.primaryLanguage ?? '',
        render: (row) => (
          <div className="flex items-center gap-1.5 flex-wrap">
            {row.primaryLanguage ? (
              <Badge variant="neutral">{row.primaryLanguage}</Badge>
            ) : (
              <span className="text-[11px] text-[var(--text-muted)]">—</span>
            )}
            {row.lastReleaseTag && (
              <span className="font-mono text-[11px] text-[var(--text-secondary)]">
                {row.lastReleaseTag}
              </span>
            )}
          </div>
        ),
      },
      {
        key: 'stars',
        header: 'Stars / Forks',
        align: 'right',
        sortable: true,
        sortValue: (row) => row.stars,
        render: (row) => (
          <div className="flex items-center justify-end gap-3 font-mono text-xs tabular-nums text-[var(--text-secondary)]">
            <span className="inline-flex items-center gap-1">
              <Star className="h-3 w-3 text-[var(--status-warning)]" aria-hidden="true" />
              {formatNumber(row.stars)}
            </span>
            <span className="inline-flex items-center gap-1 text-[var(--text-muted)]">
              <GitFork className="h-3 w-3" aria-hidden="true" />
              {formatNumber(row.forks)}
            </span>
          </div>
        ),
      },
      {
        key: 'promotionStatus',
        header: 'Status',
        sortable: true,
        sortValue: (row) => row.promotionStatus,
        render: (row) => <StatusPill status={row.promotionStatus} />,
      },
      {
        key: 'promotionEnabled',
        header: 'Promotion',
        align: 'center',
        sortable: true,
        sortValue: (row) => (row.promotionEnabled ? 1 : 0),
        render: (row) => (
          <div
            className="flex justify-center"
            onClick={(e) => e.stopPropagation()}
            role="presentation"
          >
            <Toggle
              checked={row.promotionEnabled}
              disabled={row.excluded}
              onChange={(checked) => void handleTogglePromotion(row, checked)}
              aria-label={`Toggle promotion for ${row.fullName}`}
            />
          </div>
        ),
      },
      {
        key: 'lastCommitAt',
        header: 'Last Activity',
        align: 'right',
        sortable: true,
        sortValue: (row) => row.lastCommitAt,
        render: (row) => (
          <span className="text-xs text-[var(--text-secondary)] tabular-nums">
            {formatDate(row.lastCommitAt)}
          </span>
        ),
      },
    ],
    [handleTogglePromotion],
  );

  return (
    <div className="space-y-5">
      <PageHeader
        title="GitHub Projects"
        description="Manage connected repositories, promotion eligibility, and 21-field structured project intelligence profiles."
        badge={<ProvenanceBadge provenance="demo" />}
        actions={
          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-0.5">
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                  viewMode === 'table'
                    ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <TableIcon className="h-3.5 w-3.5" aria-hidden="true" />
                Table
              </button>
              <button
                type="button"
                onClick={() => setViewMode('cards')}
                className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                  viewMode === 'cards'
                    ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
                Cards
              </button>
            </div>
            <Button
              variant="secondary"
              size="sm"
              icon={<RefreshCw className="h-3.5 w-3.5" />}
              onClick={() => void loadRepositories()}
              loading={loading}
            >
              Refresh
            </Button>
          </div>
        }
      />

      {/* Summary KPIs */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          label="Tracked Repositories"
          value={summaryMetrics.total}
          provenance="demo"
          icon={<FolderGit2 className="h-4 w-4" />}
          subtitle="Connected via GitHub workspace"
        />
        <MetricCard
          label="Promotion Active"
          value={summaryMetrics.activeCount}
          provenance="demo"
          icon={<Megaphone className="h-4 w-4" />}
          subtitle="Eligible for autonomous campaigns"
        />
        <MetricCard
          label="Combined Stars"
          value={formatNumber(summaryMetrics.totalStars)}
          provenance="demo"
          icon={<Star className="h-4 w-4" />}
          subtitle="Across tracked repositories"
        />
        <MetricCard
          label="Structured Profiles"
          value={summaryMetrics.readyProfiles}
          provenance="demo"
          icon={<Sparkles className="h-4 w-4" />}
          subtitle="21-field intelligence profiles"
        />
      </div>

      {/* Filters Toolbar */}
      <Card>
        <CardContent className="p-3">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="relative flex-1 max-w-md">
              <Search
                className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]"
                aria-hidden="true"
              />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by repository, topic, language, or description..."
                className="pl-8"
                aria-label="Search repositories"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <Select
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(e.target.value as RepositoryPromotionStatus | 'all')
                }
                options={STATUS_OPTIONS}
                className="w-40"
                aria-label="Filter by promotion status"
              />
              <Select
                value={promotionFilter}
                onChange={(e) => setPromotionFilter(e.target.value as PromotionFilter)}
                options={PROMOTION_FILTER_OPTIONS}
                className="w-44"
                aria-label="Filter by promotion enabled"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {error && (
        <div
          role="alert"
          className="flex items-center justify-between rounded-lg border border-[var(--status-danger)]/30 bg-[var(--status-danger)]/10 px-4 py-3 text-xs text-[var(--status-danger)]"
        >
          <span>{error}</span>
          <Button variant="ghost" size="sm" onClick={() => void loadRepositories()}>
            Retry
          </Button>
        </div>
      )}

      {/* Repository List (Table or Card Grid) */}
      {loading && repositories.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-xs text-[var(--text-muted)]">
            Loading repositories...
          </CardContent>
        </Card>
      ) : filteredRepositories.length === 0 ? (
        <EmptyState
          icon={<FolderGit2 className="h-5 w-5" />}
          title="No matching repositories"
          description="Try clearing your search query or adjusting the status and promotion filters."
          action={
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setSearchQuery('');
                setStatusFilter('all');
                setPromotionFilter('all');
              }}
            >
              Reset Filters
            </Button>
          }
        />
      ) : viewMode === 'table' ? (
        <DataTable
          columns={columns}
          data={filteredRepositories}
          keyExtractor={(repo) => repo.id}
          onRowClick={(repo) => void openProjectDrawer(repo)}
          emptyMessage="No repositories match the current filters."
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filteredRepositories.map((repo) => (
            <Card
              key={repo.id}
              className="flex flex-col justify-between transition-colors hover:border-[var(--border-strong)] cursor-pointer"
              onClick={() => void openProjectDrawer(repo)}
            >
              <CardHeader className="pb-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <CardTitle className="truncate">{repo.fullName}</CardTitle>
                    <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                      <Badge variant={repo.visibility === 'public' ? 'info' : 'neutral'}>
                        {repo.visibility}
                      </Badge>
                      <StatusPill status={repo.promotionStatus} />
                      {repo.primaryLanguage && (
                        <Badge variant="neutral">{repo.primaryLanguage}</Badge>
                      )}
                    </div>
                  </div>
                  <div
                    onClick={(e) => e.stopPropagation()}
                    role="presentation"
                    className="shrink-0"
                  >
                    <Toggle
                      checked={repo.promotionEnabled}
                      disabled={repo.excluded}
                      onChange={(checked) => void handleTogglePromotion(repo, checked)}
                      aria-label={`Toggle promotion for ${repo.fullName}`}
                    />
                  </div>
                </div>
              </CardHeader>

              <CardContent className="flex-1 space-y-3 pt-3">
                <p className="text-xs text-[var(--text-secondary)] line-clamp-2 leading-relaxed">
                  {repo.description || 'No repository description available.'}
                </p>

                {repo.topics.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {repo.topics.slice(0, 4).map((topic) => (
                      <Badge key={topic} variant="neutral" className="text-[10px]">
                        {topic}
                      </Badge>
                    ))}
                    {repo.topics.length > 4 && (
                      <span className="text-[10px] text-[var(--text-muted)] self-center">
                        +{repo.topics.length - 4}
                      </span>
                    )}
                  </div>
                )}

                <div className="flex items-center justify-between border-t border-[var(--border-subtle)] pt-2.5 text-[11px] text-[var(--text-muted)] tabular-nums">
                  <div className="flex items-center gap-3">
                    <span className="inline-flex items-center gap-1">
                      <Star className="h-3 w-3 text-[var(--status-warning)]" />
                      {formatNumber(repo.stars)}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <GitFork className="h-3 w-3" />
                      {formatNumber(repo.forks)}
                    </span>
                  </div>
                  <span>Updated {formatDate(repo.lastCommitAt)}</span>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Rich 21-Field Project Profile Drawer */}
      <Drawer
        open={Boolean(selectedRepo)}
        onClose={() => setSelectedRepo(null)}
        width="xl"
        title={selectedRepo ? selectedRepo.fullName : 'Project Profile'}
        description={
          selectedRepo
            ? `Branch: ${selectedRepo.defaultBranch} • Last scanned: ${formatDate(profile?.lastScannedAt)}`
            : undefined
        }
      >
        {profileLoading ? (
          <div className="py-12 text-center text-xs text-[var(--text-muted)]">
            Loading 21-field project intelligence profile...
          </div>
        ) : profileError ? (
          <div className="rounded-lg border border-[var(--status-danger)]/30 bg-[var(--status-danger)]/10 p-4 text-xs text-[var(--status-danger)]">
            {profileError}
          </div>
        ) : !profile || !selectedRepo ? (
          <EmptyState
            icon={<FolderGit2 className="h-5 w-5" />}
            title="Profile not generated yet"
            description="Run a repository scan from Repository Discovery to extract structured project intelligence."
          />
        ) : (
          <div className="space-y-5">
            {/* Top Action Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 p-3">
              <div className="flex items-center gap-2 flex-wrap">
                <StatusPill status={profile.status} />
                <StatusPill status={selectedRepo.promotionStatus} />
                <ProvenanceBadge provenance={profile.performanceSummary.provenance} />
                {saveMessage && (
                  <span className="inline-flex items-center gap-1 text-xs text-[var(--status-success)]">
                    <Check className="h-3.5 w-3.5" />
                    {saveMessage}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                <a
                  href={profile.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                >
                  <ExternalLink className="h-3 w-3" />
                  GitHub
                </a>
                <Button
                  variant={isEditing ? 'ghost' : 'primary'}
                  size="sm"
                  icon={isEditing ? <X className="h-3.5 w-3.5" /> : <Edit3 className="h-3.5 w-3.5" />}
                  onClick={() => {
                    setIsEditing((prev) => !prev);
                    setSaveMessage(null);
                  }}
                >
                  {isEditing ? 'Cancel Edit' : 'Edit Profile'}
                </Button>
              </div>
            </div>

            {/* Inline Edit Form (Description, Target Audience, Promotional Priority) */}
            {isEditing && (
              <form
                onSubmit={(e) => void handleSaveProfileEdits(e)}
                className="space-y-4 rounded-lg border border-[var(--accent-primary)]/40 bg-[var(--accent-subtle)]/30 p-4"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-primary)]">
                    Edit Project Profile & Promotional Priority
                  </h3>
                  <Badge variant="default">services.repositories.updateProfile</Badge>
                </div>

                <Textarea
                  label="Description"
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  rows={3}
                  required
                />

                <Input
                  label="Target Audience (comma-separated)"
                  value={editTargetAudience}
                  onChange={(e) => setEditTargetAudience(e.target.value)}
                  placeholder="e.g. Platform engineers, DevOps leads, Rust developers"
                />

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Input
                    label="Max Posts / Week (Promotional Priority)"
                    type="number"
                    min={1}
                    max={30}
                    value={editMaxPostsPerWeek}
                    onChange={(e) => setEditMaxPostsPerWeek(e.target.value)}
                  />
                  <div className="space-y-2 pt-1">
                    <Toggle
                      label="Allow Evergreen Campaigns"
                      checked={editAllowEvergreen}
                      onChange={setEditAllowEvergreen}
                    />
                    <Toggle
                      label="Allow Community Contributions"
                      checked={editAllowCommunity}
                      onChange={setEditAllowCommunity}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <span className="block text-xs font-medium text-[var(--text-primary)]">
                    Preferred Platforms
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {ALL_PLATFORMS.map((platform) => {
                      const active = editPreferredPlatforms.includes(platform);
                      return (
                        <button
                          key={platform}
                          type="button"
                          onClick={() => togglePreferredPlatform(platform)}
                          className={`rounded-md border px-2.5 py-1 text-xs font-medium capitalize transition-colors cursor-pointer ${
                            active
                              ? 'border-[var(--accent-primary)] bg-[var(--accent-subtle)] text-[var(--accent-primary)]'
                              : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                          }`}
                        >
                          {platform}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-1">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setIsEditing(false)}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" variant="primary" size="sm" loading={savingProfile}>
                    Save Changes
                  </Button>
                </div>
              </form>
            )}

            {/* 1. Repository Name, 2. URL, 3. Description, 4. README Overview */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <BookOpen className="h-4 w-4 text-[var(--accent-primary)]" />
                  Core Identity & README Overview
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-xs">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <span className="text-[11px] font-medium text-[var(--text-muted)]">
                      Repository Name
                    </span>
                    <p className="mt-0.5 font-mono text-[var(--text-primary)]">
                      {profile.repoName}
                    </p>
                  </div>
                  <div>
                    <span className="text-[11px] font-medium text-[var(--text-muted)]">
                      Repository URL
                    </span>
                    <p className="mt-0.5 truncate">
                      <a
                        href={profile.url}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[var(--accent-primary)] hover:underline"
                      >
                        {profile.url}
                      </a>
                    </p>
                  </div>
                </div>

                <div>
                  <span className="text-[11px] font-medium text-[var(--text-muted)]">
                    Description
                  </span>
                  <p className="mt-0.5 text-[var(--text-primary)] leading-relaxed">
                    {profile.description || '—'}
                  </p>
                </div>

                <div>
                  <span className="text-[11px] font-medium text-[var(--text-muted)]">
                    README Overview
                  </span>
                  <p className="mt-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/50 p-3 text-[var(--text-secondary)] leading-relaxed whitespace-pre-line">
                    {profile.readmeOverview || 'No README overview extracted.'}
                  </p>
                </div>
              </CardContent>
            </Card>

            {/* 5. Main Technologies, 6. Key Features, 7. Target Audience, 8. Project Objectives, 9. Use Cases */}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Layers className="h-4 w-4 text-[var(--accent-primary)]" />
                    Technologies & Key Features
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3 text-xs">
                  <div>
                    <span className="text-[11px] font-medium text-[var(--text-muted)]">
                      Main Technologies
                    </span>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {profile.mainTechnologies.length > 0 ? (
                        profile.mainTechnologies.map((tech) => (
                          <Badge key={tech} variant="default">
                            {tech}
                          </Badge>
                        ))
                      ) : (
                        <span className="text-[var(--text-muted)]">None detected</span>
                      )}
                    </div>
                  </div>

                  <div>
                    <span className="text-[11px] font-medium text-[var(--text-muted)]">
                      Key Features
                    </span>
                    <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[var(--text-secondary)]">
                      {profile.keyFeatures.length > 0 ? (
                        profile.keyFeatures.map((feat, i) => <li key={i}>{feat}</li>)
                      ) : (
                        <li className="list-none -ml-4 text-[var(--text-muted)]">
                          No features extracted
                        </li>
                      )}
                    </ul>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Users className="h-4 w-4 text-[var(--accent-primary)]" />
                    Audience, Objectives & Use Cases
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3 text-xs">
                  <div>
                    <span className="text-[11px] font-medium text-[var(--text-muted)]">
                      Target Audience
                    </span>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {profile.targetAudience.length > 0 ? (
                        profile.targetAudience.map((aud) => (
                          <Badge key={aud} variant="info">
                            {aud}
                          </Badge>
                        ))
                      ) : (
                        <span className="text-[var(--text-muted)]">Not specified</span>
                      )}
                    </div>
                  </div>

                  <div>
                    <span className="text-[11px] font-medium text-[var(--text-muted)]">
                      Project Objectives
                    </span>
                    <ul className="mt-1 list-disc space-y-1 pl-4 text-[var(--text-secondary)]">
                      {profile.projectObjectives.length > 0 ? (
                        profile.projectObjectives.map((obj, i) => <li key={i}>{obj}</li>)
                      ) : (
                        <li className="list-none -ml-4 text-[var(--text-muted)]">None listed</li>
                      )}
                    </ul>
                  </div>

                  <div>
                    <span className="text-[11px] font-medium text-[var(--text-muted)]">
                      Use Cases
                    </span>
                    <ul className="mt-1 list-disc space-y-1 pl-4 text-[var(--text-secondary)]">
                      {profile.useCases.length > 0 ? (
                        profile.useCases.map((uc, i) => <li key={i}>{uc}</li>)
                      ) : (
                        <li className="list-none -ml-4 text-[var(--text-muted)]">None listed</li>
                      )}
                    </ul>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* 10. Documentation Links, 11. Demo Links, 12. Screenshots */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <ImageIcon className="h-4 w-4 text-[var(--accent-primary)]" />
                  Documentation, Demos & Screenshots
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4 text-xs">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <span className="text-[11px] font-medium text-[var(--text-muted)]">
                      Documentation Links ({profile.documentationLinks.length})
                    </span>
                    <div className="mt-1.5 space-y-1.5">
                      {profile.documentationLinks.length > 0 ? (
                        profile.documentationLinks.map((link, idx) => (
                          <a
                            key={idx}
                            href={link.url}
                            target="_blank"
                            rel="noreferrer"
                            className="flex items-center justify-between rounded border border-[var(--border-subtle)] px-2.5 py-1.5 hover:bg-[var(--bg-elevated)]"
                          >
                            <span className="font-medium text-[var(--text-primary)]">
                              {link.label}
                            </span>
                            <ExternalLink className="h-3 w-3 text-[var(--text-muted)]" />
                          </a>
                        ))
                      ) : (
                        <p className="text-[var(--text-muted)]">No documentation links</p>
                      )}
                    </div>
                  </div>

                  <div>
                    <span className="text-[11px] font-medium text-[var(--text-muted)]">
                      Demo Links ({profile.demoLinks.length})
                    </span>
                    <div className="mt-1.5 space-y-1.5">
                      {profile.demoLinks.length > 0 ? (
                        profile.demoLinks.map((link, idx) => (
                          <a
                            key={idx}
                            href={link.url}
                            target="_blank"
                            rel="noreferrer"
                            className="flex items-center justify-between rounded border border-[var(--border-subtle)] px-2.5 py-1.5 hover:bg-[var(--bg-elevated)]"
                          >
                            <span className="font-medium text-[var(--text-primary)]">
                              {link.label}
                            </span>
                            <ExternalLink className="h-3 w-3 text-[var(--text-muted)]" />
                          </a>
                        ))
                      ) : (
                        <p className="text-[var(--text-muted)]">No demo links</p>
                      )}
                    </div>
                  </div>
                </div>

                <div>
                  <span className="text-[11px] font-medium text-[var(--text-muted)]">
                    Screenshots ({profile.screenshots.length})
                  </span>
                  {profile.screenshots.length > 0 ? (
                    <div className="mt-1.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {profile.screenshots.map((shot) => (
                        <div
                          key={shot.id}
                          className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/40 p-2.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-medium text-[var(--text-primary)] truncate">
                              {shot.title}
                            </span>
                            <a
                              href={shot.url}
                              target="_blank"
                              rel="noreferrer"
                              className="text-[11px] text-[var(--accent-primary)] hover:underline shrink-0"
                            >
                              View
                            </a>
                          </div>
                          {shot.caption && (
                            <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                              {shot.caption}
                            </p>
                          )}
                          {shot.sourcePath && (
                            <p className="mt-0.5 font-mono text-[10px] text-[var(--text-muted)]">
                              {shot.sourcePath}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="mt-1 text-[var(--text-muted)]">No screenshots cataloged</p>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* 13. Recent Commits, 14. Releases, 15. Milestones */}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-1.5 text-xs">
                    <GitCommit className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                    Recent Commits ({profile.recentCommits.length})
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2.5 text-xs">
                  {profile.recentCommits.length > 0 ? (
                    profile.recentCommits.map((commit) => (
                      <div
                        key={commit.sha}
                        className="border-b border-[var(--border-subtle)] pb-2 last:border-0 last:pb-0"
                      >
                        <p className="font-medium text-[var(--text-primary)] line-clamp-2">
                          {commit.message}
                        </p>
                        <div className="mt-1 flex items-center justify-between text-[10px] text-[var(--text-muted)]">
                          <span className="font-mono">{commit.sha.slice(0, 7)}</span>
                          <span>{formatDate(commit.committedAt)}</span>
                        </div>
                      </div>
                    ))
                  ) : (
                    <p className="text-[var(--text-muted)]">No recent commits</p>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-1.5 text-xs">
                    <Tag className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                    Releases ({profile.releases.length})
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2.5 text-xs">
                  {profile.releases.length > 0 ? (
                    profile.releases.map((rel) => (
                      <div
                        key={rel.id}
                        className="border-b border-[var(--border-subtle)] pb-2 last:border-0 last:pb-0"
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-mono font-medium text-[var(--text-primary)]">
                            {rel.tagName}
                          </span>
                          {rel.prerelease && <Badge variant="warning">pre</Badge>}
                        </div>
                        <p className="mt-0.5 text-[11px] text-[var(--text-secondary)] line-clamp-2">
                          {rel.bodySummary}
                        </p>
                        <p className="mt-0.5 text-[10px] text-[var(--text-muted)]">
                          {formatDate(rel.publishedAt)}
                        </p>
                      </div>
                    ))
                  ) : (
                    <p className="text-[var(--text-muted)]">No releases recorded</p>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-1.5 text-xs">
                    <Target className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                    Milestones ({profile.milestones.length})
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2.5 text-xs">
                  {profile.milestones.length > 0 ? (
                    profile.milestones.map((ms) => (
                      <div
                        key={ms.id}
                        className="border-b border-[var(--border-subtle)] pb-2 last:border-0 last:pb-0"
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-medium text-[var(--text-primary)] truncate">
                            {ms.title}
                          </span>
                          <StatusPill status={ms.state} />
                        </div>
                        <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-elevated)]">
                          <div
                            className="h-full bg-[var(--accent-primary)]"
                            style={{ width: `${Math.min(100, Math.max(0, ms.progressPercent))}%` }}
                          />
                        </div>
                        <div className="mt-1 flex justify-between text-[10px] text-[var(--text-muted)] tabular-nums">
                          <span>{ms.progressPercent}%</span>
                          <span>Due {formatDate(ms.dueOn)}</span>
                        </div>
                      </div>
                    ))
                  ) : (
                    <p className="text-[var(--text-muted)]">No milestones</p>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* 16. Known Limitations */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 text-[var(--status-warning)]" />
                  Known Limitations
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs">
                {profile.knownLimitations.length > 0 ? (
                  <ul className="list-disc space-y-1 pl-4 text-[var(--text-secondary)]">
                    {profile.knownLimitations.map((lim, i) => (
                      <li key={i}>{lim}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-[var(--text-muted)]">No known limitations documented.</p>
                )}
              </CardContent>
            </Card>

            {/* 17. Campaign History & 18. Content History */}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle className="text-xs">
                    Campaign History ({profile.campaignHistoryIds.length})
                  </CardTitle>
                  <CardDescription>
                    Past and active promotional campaigns for this repository
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-2 text-xs">
                  {relatedCampaigns.length > 0 ? (
                    relatedCampaigns.map((camp) => (
                      <div
                        key={camp.id}
                        className="flex items-center justify-between gap-2 rounded border border-[var(--border-subtle)] px-2.5 py-1.5"
                      >
                        <div className="min-w-0">
                          <p className="font-medium text-[var(--text-primary)] truncate">
                            {camp.name}
                          </p>
                          <p className="text-[10px] text-[var(--text-muted)]">
                            {camp.category.replace(/_/g, ' ')}
                          </p>
                        </div>
                        <StatusPill status={camp.status} />
                      </div>
                    ))
                  ) : profile.campaignHistoryIds.length > 0 ? (
                    <div className="flex flex-wrap gap-1">
                      {profile.campaignHistoryIds.map((id) => (
                        <Badge key={id} variant="neutral" className="font-mono">
                          {id}
                        </Badge>
                      ))}
                    </div>
                  ) : (
                    <p className="text-[var(--text-muted)]">No campaign history yet.</p>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-xs">
                    Content History ({profile.contentHistoryIds.length})
                  </CardTitle>
                  <CardDescription>
                    Generated and published content items linked to this project
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-2 text-xs">
                  {relatedContent.length > 0 ? (
                    relatedContent.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-2 rounded border border-[var(--border-subtle)] px-2.5 py-1.5"
                      >
                        <div className="min-w-0">
                          <p className="font-medium text-[var(--text-primary)] truncate">
                            {item.title}
                          </p>
                          <p className="text-[10px] text-[var(--text-muted)]">
                            {item.targetPlatforms.join(', ')}
                          </p>
                        </div>
                        <StatusPill status={item.status} />
                      </div>
                    ))
                  ) : profile.contentHistoryIds.length > 0 ? (
                    <div className="flex flex-wrap gap-1">
                      {profile.contentHistoryIds.map((id) => (
                        <Badge key={id} variant="neutral" className="font-mono">
                          {id}
                        </Badge>
                      ))}
                    </div>
                  ) : (
                    <p className="text-[var(--text-muted)]">No content history yet.</p>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* 19. Performance Summary, 20. Brand Identity Link, 21. Promotion Settings */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center justify-between">
                  <span>Performance Summary</span>
                  <ProvenanceBadge provenance={profile.performanceSummary.provenance} />
                </CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
                <div>
                  <span className="text-[11px] text-[var(--text-muted)]">Impressions</span>
                  <p className="mt-0.5 text-base font-semibold tabular-nums">
                    {formatNumber(profile.performanceSummary.totalImpressions)}
                  </p>
                </div>
                <div>
                  <span className="text-[11px] text-[var(--text-muted)]">Engagements</span>
                  <p className="mt-0.5 text-base font-semibold tabular-nums">
                    {formatNumber(profile.performanceSummary.totalEngagements)}
                  </p>
                </div>
                <div>
                  <span className="text-[11px] text-[var(--text-muted)]">Clicks</span>
                  <p className="mt-0.5 text-base font-semibold tabular-nums">
                    {formatNumber(profile.performanceSummary.totalClicks)}
                  </p>
                </div>
                <div>
                  <span className="text-[11px] text-[var(--text-muted)]">Attributed Stars</span>
                  <p className="mt-0.5 text-base font-semibold tabular-nums text-[var(--status-success)]">
                    +{formatNumber(profile.performanceSummary.attributedStarsDelta)}
                  </p>
                </div>
                <div className="col-span-2 sm:col-span-4 flex flex-wrap gap-4 border-t border-[var(--border-subtle)] pt-2 text-[11px] text-[var(--text-secondary)]">
                  <span>
                    Top Platform:{' '}
                    <strong className="text-[var(--text-primary)]">
                      {profile.performanceSummary.topPlatform ?? '—'}
                    </strong>
                  </span>
                  <span>
                    Top Category:{' '}
                    <strong className="text-[var(--text-primary)]">
                      {profile.performanceSummary.topCampaignCategory?.replace(/_/g, ' ') ?? '—'}
                    </strong>
                  </span>
                  <span>
                    Evaluated: {formatDate(profile.performanceSummary.lastEvaluatedAt)}
                  </span>
                </div>
              </CardContent>
            </Card>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-1.5 text-xs">
                    <Palette className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                    Brand Identity Link
                  </CardTitle>
                </CardHeader>
                <CardContent className="text-xs space-y-1.5">
                  {linkedBrand ? (
                    <>
                      <div className="flex items-center justify-between">
                        <span className="font-medium text-[var(--text-primary)]">
                          {linkedBrand.name}
                        </span>
                        <Badge variant="default">{linkedBrand.scope}</Badge>
                      </div>
                      <p className="text-[11px] text-[var(--text-secondary)]">
                        {linkedBrand.tagline}
                      </p>
                    </>
                  ) : profile.brandIdentityId ? (
                    <span className="font-mono text-[var(--text-secondary)]">
                      Linked ID: {profile.brandIdentityId}
                    </span>
                  ) : (
                    <span className="text-[var(--text-muted)]">
                      Inherits master brand identity (no project override)
                    </span>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-1.5 text-xs">
                    <GitBranch className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                    Promotion Settings
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-[var(--text-muted)]">Promotion Enabled</span>
                    <StatusPill
                      status={profile.promotionSettings.enabled ? 'active' : 'paused'}
                    />
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] text-[var(--text-muted)]">
                      Max Posts / Week
                    </span>
                    <span className="font-mono tabular-nums text-[var(--text-primary)]">
                      {profile.promotionSettings.maxPostsPerWeek}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] text-[var(--text-muted)]">Evergreen</span>
                    <span>{profile.promotionSettings.allowEvergreen ? 'Allowed' : 'Disabled'}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] text-[var(--text-muted)]">
                      Community Contributions
                    </span>
                    <span>
                      {profile.promotionSettings.allowCommunityContributions
                        ? 'Allowed'
                        : 'Disabled'}
                    </span>
                  </div>
                  <div>
                    <span className="text-[11px] text-[var(--text-muted)]">
                      Preferred Platforms
                    </span>
                    <div className="mt-1 flex flex-wrap gap-1">
                      {profile.promotionSettings.preferredPlatforms.length > 0 ? (
                        profile.promotionSettings.preferredPlatforms.map((p) => (
                          <Badge key={p} variant="info" className="capitalize">
                            {p}
                          </Badge>
                        ))
                      ) : (
                        <span className="text-[var(--text-muted)]">None selected</span>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
}
