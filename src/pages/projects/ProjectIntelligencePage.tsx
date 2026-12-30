import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Cpu,
  ExternalLink,
  FileWarning,
  GitCommit,
  Megaphone,
  Radar,
  RefreshCw,
  Sparkles,
  Tag,
  Target,
  Users,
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
  MetricCard,
  PageHeader,
  ProvenanceBadge,
  Select,
  StatusPill,
  Tabs,
  type TabItem,
} from '@/components/ui';
import { useServices } from '@/context/ServicesContext';
import type {
  BrandIdentity,
  Campaign,
  ContentItem,
  ProjectEvent,
  ProjectProfile,
  Repository,
} from '@/types/domain';

type IntelligenceTab =
  | 'features'
  | 'changes'
  | 'releases'
  | 'docs'
  | 'audience'
  | 'opportunities'
  | 'gaps';

interface AssetGap {
  id: string;
  field: string;
  severity: 'high' | 'medium' | 'low';
  title: string;
  recommendation: string;
}

function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function computeAssetGaps(repo: Repository, profile: ProjectProfile): AssetGap[] {
  const gaps: AssetGap[] = [];

  if (!profile.readmeOverview.trim()) {
    gaps.push({
      id: 'gap-readme',
      field: 'readmeOverview',
      severity: 'high',
      title: 'Missing README overview',
      recommendation:
        'Extract or author a concise README overview so content agents have accurate product context.',
    });
  }

  if (profile.documentationLinks.length === 0) {
    gaps.push({
      id: 'gap-docs',
      field: 'documentationLinks',
      severity: 'high',
      title: 'No documentation links',
      recommendation:
        'Add docs or quickstart links so educational and tutorial campaigns can cite canonical references.',
    });
  }

  if (profile.demoLinks.length === 0) {
    gaps.push({
      id: 'gap-demo',
      field: 'demoLinks',
      severity: 'medium',
      title: 'No live demo or sandbox links',
      recommendation:
        'Link an interactive demo, playground, or video walkthrough to boost product_demo conversion.',
    });
  }

  if (profile.screenshots.length === 0) {
    gaps.push({
      id: 'gap-screenshots',
      field: 'screenshots',
      severity: 'high',
      title: 'Missing visual screenshots',
      recommendation:
        'Attach UI or CLI screenshots so Creative Director and Stitch Design have reference visuals.',
    });
  }

  if (profile.targetAudience.length === 0) {
    gaps.push({
      id: 'gap-audience',
      field: 'targetAudience',
      severity: 'medium',
      title: 'Target audience not defined',
      recommendation:
        'Specify developer personas in GitHub Projects to sharpen platform fit and hook generation.',
    });
  }

  if (profile.knownLimitations.length === 0) {
    gaps.push({
      id: 'gap-limitations',
      field: 'knownLimitations',
      severity: 'low',
      title: 'Known limitations undocumented',
      recommendation:
        'Document caveats or unsupported environments to help Fact Checking prevent overclaiming.',
    });
  }

  if (profile.releases.length === 0) {
    gaps.push({
      id: 'gap-releases',
      field: 'releases',
      severity: 'low',
      title: 'No tagged releases detected',
      recommendation:
        'Publish a tagged GitHub release to unlock release-driven launch campaigns.',
    });
  }

  if (!profile.brandIdentityId && !repo.brandIdentityId) {
    gaps.push({
      id: 'gap-brand',
      field: 'brandIdentityId',
      severity: 'low',
      title: 'No project-specific brand identity',
      recommendation:
        'Using master brand identity. Optionally assign a project-specific voice or palette override.',
    });
  }

  if (profile.promotionSettings.preferredPlatforms.length === 0) {
    gaps.push({
      id: 'gap-platforms',
      field: 'promotionSettings.preferredPlatforms',
      severity: 'medium',
      title: 'No preferred promotion platforms',
      recommendation:
        'Select at least one target platform in Promotion Settings to schedule autonomous posts.',
    });
  }

  return gaps;
}

export function ProjectIntelligencePage() {
  const services = useServices();

  const [repositories, setRepositories] = useState<Repository[]>([]);
  const [selectedRepoId, setSelectedRepoId] = useState<string>('');
  const [activeTab, setActiveTab] = useState<IntelligenceTab>('features');

  const [profile, setProfile] = useState<ProjectProfile | null>(null);
  const [events, setEvents] = useState<ProjectEvent[]>([]);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [contentItems, setContentItems] = useState<ContentItem[]>([]);
  const [brandIdentity, setBrandIdentity] = useState<BrandIdentity | null>(null);

  const [loadingRepos, setLoadingRepos] = useState(true);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadRepositories = useCallback(async () => {
    setLoadingRepos(true);
    setError(null);
    try {
      const res = await services.repositories.list();
      if (res.error) {
        setError(res.error);
      } else {
        setRepositories(res.data);
        if (res.data.length > 0 && !selectedRepoId) {
          setSelectedRepoId(res.data[0].id);
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load repositories.');
    } finally {
      setLoadingRepos(false);
    }
  }, [services, selectedRepoId]);

  useEffect(() => {
    void loadRepositories();
  }, [loadRepositories]);

  const loadRepositoryIntelligence = useCallback(
    async (repoId: string) => {
      if (!repoId) return;
      setLoadingDetails(true);
      setError(null);
      try {
        const [profileRes, eventsRes, campaignsRes, contentRes, brandsRes, masterBrandRes] =
          await Promise.all([
            services.repositories.getProfile(repoId),
            services.github.getRepoEvents({ repositoryId: repoId, limit: 50 }),
            services.campaigns.list({ repositoryId: repoId }),
            services.content.listItems({ repositoryId: repoId }),
            services.brand.listProjectIdentities(repoId),
            services.brand.getMasterIdentity(),
          ]);

        if (profileRes.error) setError(profileRes.error);
        else setProfile(profileRes.data);

        if (!eventsRes.error) setEvents(eventsRes.data);
        if (!campaignsRes.error) setCampaigns(campaignsRes.data);
        if (!contentRes.error) setContentItems(contentRes.data);

        const brandId = profileRes.data?.brandIdentityId;
        if (brandId) {
          const matched =
            brandsRes.data.find((b) => b.id === brandId) ??
            (masterBrandRes.data.id === brandId ? masterBrandRes.data : masterBrandRes.data);
          setBrandIdentity(matched);
        } else {
          setBrandIdentity(masterBrandRes.data);
        }
      } catch (err) {
        setError(
          err instanceof Error ? err.message : 'Failed to load project intelligence.',
        );
      } finally {
        setLoadingDetails(false);
      }
    },
    [services],
  );

  useEffect(() => {
    if (selectedRepoId) {
      void loadRepositoryIntelligence(selectedRepoId);
    }
  }, [selectedRepoId, loadRepositoryIntelligence]);

  const selectedRepo = useMemo(
    () => repositories.find((r) => r.id === selectedRepoId) ?? null,
    [repositories, selectedRepoId],
  );

  const changeEvents = useMemo(
    () =>
      events.filter((ev) =>
        ['push', 'pull_request_merged', 'readme_updated', 'star_spike', 'issue_trending'].includes(
          ev.type,
        ),
      ),
    [events],
  );

  const releaseEvents = useMemo(
    () =>
      events.filter((ev) => ev.type === 'release' || ev.type === 'milestone_reached'),
    [events],
  );

  const promotionalOpportunities = useMemo(
    () =>
      events
        .filter((ev) => ev.significanceScore >= 60 && ev.status !== 'ignored')
        .sort((a, b) => b.significanceScore - a.significanceScore),
    [events],
  );

  const assetGaps = useMemo(() => {
    if (!selectedRepo || !profile) return [];
    return computeAssetGaps(selectedRepo, profile);
  }, [selectedRepo, profile]);

  const tabs = useMemo<TabItem[]>(
    () => [
      {
        id: 'features',
        label: 'Feature Extraction',
        count: profile?.keyFeatures.length ?? 0,
      },
      {
        id: 'changes',
        label: 'Change Detection',
        count: changeEvents.length,
      },
      {
        id: 'releases',
        label: 'Release Tracking',
        count: profile?.releases.length ?? 0,
      },
      {
        id: 'docs',
        label: 'Technical Docs',
        count: (profile?.documentationLinks.length ?? 0) + (profile?.demoLinks.length ?? 0),
      },
      {
        id: 'audience',
        label: 'Audience Relevance',
        count: profile?.targetAudience.length ?? 0,
      },
      {
        id: 'opportunities',
        label: 'Promotional Opportunities',
        count: promotionalOpportunities.length,
      },
      {
        id: 'gaps',
        label: 'Missing Assets & Docs',
        count: assetGaps.length,
      },
    ],
    [profile, changeEvents.length, promotionalOpportunities.length, assetGaps.length],
  );

  const repoOptions = useMemo(
    () => repositories.map((r) => ({ value: r.id, label: r.fullName })),
    [repositories],
  );

  return (
    <div className="space-y-5">
      <PageHeader
        title="Project Intelligence"
        description="Deep repository analysis per project: extracted features, change detection, releases, documentation, audience fit, promotional opportunities, and asset gaps."
        badge={<ProvenanceBadge provenance="demo" />}
        actions={
          <div className="flex items-center gap-2">
            <Select
              value={selectedRepoId}
              onChange={(e) => setSelectedRepoId(e.target.value)}
              options={repoOptions}
              disabled={loadingRepos || repositories.length === 0}
              className="w-60"
              aria-label="Select repository for intelligence"
            />
            <Button
              variant="secondary"
              size="sm"
              icon={<RefreshCw className="h-3.5 w-3.5" />}
              loading={loadingDetails}
              disabled={!selectedRepoId}
              onClick={() => void loadRepositoryIntelligence(selectedRepoId)}
            >
              Refresh
            </Button>
          </div>
        }
      />

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-[var(--status-danger)]/30 bg-[var(--status-danger)]/10 px-4 py-3 text-xs text-[var(--status-danger)]"
        >
          {error}
        </div>
      )}

      {!selectedRepo || !profile ? (
        loadingRepos || loadingDetails ? (
          <Card>
            <CardContent className="py-12 text-center text-xs text-[var(--text-muted)]">
              Analyzing repository intelligence...
            </CardContent>
          </Card>
        ) : (
          <EmptyState
            icon={<Cpu className="h-5 w-5" />}
            title="No repository selected"
            description="Select a tracked repository above or scan repositories in Repository Discovery."
          />
        )
      ) : (
        <>
          {/* Selected Repository Summary Strip */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <MetricCard
              label="Extracted Features"
              value={profile.keyFeatures.length}
              provenance="demo"
              icon={<Sparkles className="h-4 w-4" />}
              subtitle={`${profile.mainTechnologies.length} technologies detected`}
            />
            <MetricCard
              label="Tracked Events"
              value={events.length}
              provenance="demo"
              icon={<Radar className="h-4 w-4" />}
              subtitle={`${promotionalOpportunities.length} high-signal opportunities`}
            />
            <MetricCard
              label="Releases & Milestones"
              value={`${profile.releases.length} / ${profile.milestones.length}`}
              provenance="demo"
              icon={<Tag className="h-4 w-4" />}
              subtitle={selectedRepo.lastReleaseTag ?? 'No release tag'}
            />
            <MetricCard
              label="Asset & Doc Gaps"
              value={assetGaps.length}
              provenance="demo"
              icon={<FileWarning className="h-4 w-4" />}
              subtitle={
                assetGaps.filter((g) => g.severity === 'high').length > 0
                  ? `${assetGaps.filter((g) => g.severity === 'high').length} high priority`
                  : 'Profile healthy'
              }
            />
          </div>

          {/* Intelligence Tabs */}
          <Tabs
            tabs={tabs}
            activeTab={activeTab}
            onChange={(id) => setActiveTab(id as IntelligenceTab)}
          />

          {/* Tab 1: Feature Extraction */}
          {activeTab === 'features' && (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-[var(--accent-primary)]" />
                    Extracted Key Features
                  </CardTitle>
                  <CardDescription>
                    Capabilities automatically distilled from codebase and README
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-2 text-xs">
                  {profile.keyFeatures.length > 0 ? (
                    profile.keyFeatures.map((feat, idx) => (
                      <div
                        key={idx}
                        className="flex items-start gap-2 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/40 p-2.5"
                      >
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--status-success)]" />
                        <span className="text-[var(--text-primary)]">{feat}</span>
                      </div>
                    ))
                  ) : (
                    <p className="text-[var(--text-muted)]">No features extracted yet.</p>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Technology Stack & Objectives</CardTitle>
                  <CardDescription>
                    Detected languages, frameworks, and core engineering goals
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4 text-xs">
                  <div>
                    <span className="text-[11px] font-medium text-[var(--text-muted)]">
                      Main Technologies
                    </span>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {profile.mainTechnologies.map((tech) => (
                        <Badge key={tech} variant="default">
                          {tech}
                        </Badge>
                      ))}
                    </div>
                  </div>
                  <div>
                    <span className="text-[11px] font-medium text-[var(--text-muted)]">
                      Project Objectives
                    </span>
                    <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[var(--text-secondary)]">
                      {profile.projectObjectives.map((obj, i) => (
                        <li key={i}>{obj}</li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <span className="text-[11px] font-medium text-[var(--text-muted)]">
                      Primary Use Cases
                    </span>
                    <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[var(--text-secondary)]">
                      {profile.useCases.map((uc, i) => (
                        <li key={i}>{uc}</li>
                      ))}
                    </ul>
                  </div>
                </CardContent>
              </Card>
            </div>
          )}

          {/* Tab 2: Change Detection */}
          {activeTab === 'changes' && (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Radar className="h-4 w-4 text-[var(--accent-primary)]" />
                    Detected Repository Changes ({changeEvents.length})
                  </CardTitle>
                  <CardDescription>
                    Pushes, merged PRs, README updates, and traction spikes
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-2.5 text-xs">
                  {changeEvents.length > 0 ? (
                    changeEvents.map((ev) => (
                      <div
                        key={ev.id}
                        className="rounded-md border border-[var(--border-subtle)] p-3 space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <Badge variant="default" className="font-mono text-[10px]">
                              {ev.type.replace(/_/g, ' ')}
                            </Badge>
                            <span className="font-medium text-[var(--text-primary)]">
                              {ev.title}
                            </span>
                          </div>
                          <StatusPill status={ev.status} />
                        </div>
                        <p className="text-[var(--text-secondary)]">{ev.summary}</p>
                        <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                          <span className="font-mono">
                            Significance: {ev.significanceScore}/100
                          </span>
                          <span>{formatDate(ev.occurredAt)}</span>
                        </div>
                      </div>
                    ))
                  ) : (
                    <p className="text-[var(--text-muted)]">No change events recorded.</p>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <GitCommit className="h-4 w-4 text-[var(--accent-primary)]" />
                    Recent Commit Stream ({profile.recentCommits.length})
                  </CardTitle>
                  <CardDescription>
                    Latest commits inspected for promotional relevance
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-2.5 text-xs">
                  {profile.recentCommits.length > 0 ? (
                    profile.recentCommits.map((commit) => (
                      <div
                        key={commit.sha}
                        className="rounded-md border border-[var(--border-subtle)] p-2.5 space-y-1"
                      >
                        <p className="font-medium text-[var(--text-primary)]">
                          {commit.message}
                        </p>
                        <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                          <span>
                            <span className="font-mono">{commit.sha.slice(0, 7)}</span> •{' '}
                            {commit.author} • {commit.filesChanged} files
                          </span>
                          <span>{formatDate(commit.committedAt)}</span>
                        </div>
                      </div>
                    ))
                  ) : (
                    <p className="text-[var(--text-muted)]">No recent commits.</p>
                  )}
                </CardContent>
              </Card>
            </div>
          )}

          {/* Tab 3: Release Tracking */}
          {activeTab === 'releases' && (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Tag className="h-4 w-4 text-[var(--accent-primary)]" />
                    Tagged Releases ({profile.releases.length})
                  </CardTitle>
                  <CardDescription>
                    Published versions and release-note summaries
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3 text-xs">
                  {profile.releases.length > 0 ? (
                    profile.releases.map((rel) => (
                      <div
                        key={rel.id}
                        className="rounded-md border border-[var(--border-subtle)] p-3 space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-semibold text-[var(--text-primary)]">
                              {rel.tagName}
                            </span>
                            <span className="text-[var(--text-secondary)]">{rel.name}</span>
                          </div>
                          {rel.prerelease ? (
                            <Badge variant="warning">Prerelease</Badge>
                          ) : (
                            <Badge variant="success">Stable</Badge>
                          )}
                        </div>
                        <p className="text-[var(--text-secondary)] leading-relaxed">
                          {rel.bodySummary}
                        </p>
                        <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                          <span>Published {formatDate(rel.publishedAt)}</span>
                          <a
                            href={rel.url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-[var(--accent-primary)] hover:underline"
                          >
                            Release Notes <ExternalLink className="h-3 w-3" />
                          </a>
                        </div>
                      </div>
                    ))
                  ) : (
                    <p className="text-[var(--text-muted)]">No releases published yet.</p>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Target className="h-4 w-4 text-[var(--accent-primary)]" />
                    Milestones & Release Events
                  </CardTitle>
                  <CardDescription>
                    Roadmap progress and milestone-triggered signals
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3 text-xs">
                  {profile.milestones.map((ms) => (
                    <div
                      key={ms.id}
                      className="rounded-md border border-[var(--border-subtle)] p-3 space-y-1.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-medium text-[var(--text-primary)]">
                          {ms.title}
                        </span>
                        <StatusPill status={ms.state} />
                      </div>
                      <p className="text-[11px] text-[var(--text-secondary)]">
                        {ms.description}
                      </p>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-elevated)]">
                        <div
                          className="h-full bg-[var(--accent-primary)]"
                          style={{
                            width: `${Math.min(100, Math.max(0, ms.progressPercent))}%`,
                          }}
                        />
                      </div>
                      <div className="flex justify-between text-[10px] text-[var(--text-muted)] tabular-nums">
                        <span>{ms.progressPercent}% complete</span>
                        <span>Due {formatDate(ms.dueOn)}</span>
                      </div>
                    </div>
                  ))}

                  {releaseEvents.length > 0 && (
                    <div className="space-y-2 pt-2 border-t border-[var(--border-subtle)]">
                      <span className="text-[11px] font-medium text-[var(--text-muted)]">
                        Release & Milestone Events
                      </span>
                      {releaseEvents.map((ev) => (
                        <div
                          key={ev.id}
                          className="flex items-center justify-between rounded border border-[var(--border-subtle)] px-2.5 py-1.5"
                        >
                          <span className="text-[var(--text-primary)] truncate">
                            {ev.title}
                          </span>
                          <StatusPill status={ev.status} />
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          )}

          {/* Tab 4: Technical Documentation */}
          {activeTab === 'docs' && (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <BookOpen className="h-4 w-4 text-[var(--accent-primary)]" />
                    README & Technical Overview
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3 text-xs">
                  <p className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/40 p-3 text-[var(--text-secondary)] leading-relaxed whitespace-pre-line">
                    {profile.readmeOverview || 'No README overview available.'}
                  </p>
                  <div>
                    <span className="text-[11px] font-medium text-[var(--text-muted)]">
                      Known Limitations & Caveats
                    </span>
                    {profile.knownLimitations.length > 0 ? (
                      <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[var(--text-secondary)]">
                        {profile.knownLimitations.map((lim, i) => (
                          <li key={i}>{lim}</li>
                        ))}
                      </ul>
                    ) : (
                      <p className="mt-1 text-[var(--text-muted)]">None documented.</p>
                    )}
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Documentation & Demo Links</CardTitle>
                  <CardDescription>
                    Canonical references used by writing & fact-checking agents
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4 text-xs">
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
                            className="flex items-center justify-between rounded border border-[var(--border-subtle)] px-3 py-2 hover:bg-[var(--bg-elevated)]"
                          >
                            <span className="font-medium text-[var(--text-primary)]">
                              {link.label}
                            </span>
                            <ExternalLink className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                          </a>
                        ))
                      ) : (
                        <p className="text-[var(--text-muted)]">No documentation links.</p>
                      )}
                    </div>
                  </div>

                  <div>
                    <span className="text-[11px] font-medium text-[var(--text-muted)]">
                      Demo & Video Links ({profile.demoLinks.length})
                    </span>
                    <div className="mt-1.5 space-y-1.5">
                      {profile.demoLinks.length > 0 ? (
                        profile.demoLinks.map((link, idx) => (
                          <a
                            key={idx}
                            href={link.url}
                            target="_blank"
                            rel="noreferrer"
                            className="flex items-center justify-between rounded border border-[var(--border-subtle)] px-3 py-2 hover:bg-[var(--bg-elevated)]"
                          >
                            <span className="font-medium text-[var(--text-primary)]">
                              {link.label}
                            </span>
                            <ExternalLink className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                          </a>
                        ))
                      ) : (
                        <p className="text-[var(--text-muted)]">No demo links.</p>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          )}

          {/* Tab 5: Audience Relevance */}
          {activeTab === 'audience' && (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Users className="h-4 w-4 text-[var(--accent-primary)]" />
                    Target Developer Personas
                  </CardTitle>
                  <CardDescription>
                    Audiences mapped to this repository&apos;s technical value proposition
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3 text-xs">
                  <div className="flex flex-wrap gap-1.5">
                    {profile.targetAudience.length > 0 ? (
                      profile.targetAudience.map((aud) => (
                        <Badge key={aud} variant="info">
                          {aud}
                        </Badge>
                      ))
                    ) : (
                      <p className="text-[var(--text-muted)]">No target audience defined.</p>
                    )}
                  </div>
                  <div className="border-t border-[var(--border-subtle)] pt-3">
                    <span className="text-[11px] font-medium text-[var(--text-muted)]">
                      Preferred Distribution Channels
                    </span>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {profile.promotionSettings.preferredPlatforms.map((platform) => (
                        <Badge key={platform} variant="default" className="capitalize">
                          {platform}
                        </Badge>
                      ))}
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Brand & Performance Alignment</CardTitle>
                  <CardDescription>
                    Historical channel fit and linked brand voice
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3 text-xs">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-md border border-[var(--border-subtle)] p-2.5">
                      <span className="text-[11px] text-[var(--text-muted)]">
                        Top Performing Platform
                      </span>
                      <p className="mt-0.5 font-medium capitalize text-[var(--text-primary)]">
                        {profile.performanceSummary.topPlatform ?? '—'}
                      </p>
                    </div>
                    <div className="rounded-md border border-[var(--border-subtle)] p-2.5">
                      <span className="text-[11px] text-[var(--text-muted)]">
                        Top Campaign Category
                      </span>
                      <p className="mt-0.5 font-medium text-[var(--text-primary)]">
                        {profile.performanceSummary.topCampaignCategory?.replace(/_/g, ' ') ??
                          '—'}
                      </p>
                    </div>
                  </div>

                  {brandIdentity && (
                    <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/40 p-3 space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="font-medium text-[var(--text-primary)]">
                          Brand: {brandIdentity.name}
                        </span>
                        <Badge variant="neutral">{brandIdentity.scope}</Badge>
                      </div>
                      <p className="text-[var(--text-secondary)]">
                        {brandIdentity.tagline}
                      </p>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          )}

          {/* Tab 6: Promotional Opportunities */}
          {activeTab === 'opportunities' && (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Megaphone className="h-4 w-4 text-[var(--accent-primary)]" />
                    High-Signal Promotional Opportunities
                  </CardTitle>
                  <CardDescription>
                    Repository events with significance score &ge; 60 suitable for campaigns
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-2.5 text-xs">
                  {promotionalOpportunities.length > 0 ? (
                    promotionalOpportunities.map((ev) => (
                      <div
                        key={ev.id}
                        className="rounded-md border border-[var(--border-subtle)] p-3 space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-medium text-[var(--text-primary)]">
                            {ev.title}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <Badge variant="default" className="font-mono">
                              Score {ev.significanceScore}
                            </Badge>
                            <StatusPill status={ev.status} />
                          </div>
                        </div>
                        <p className="text-[var(--text-secondary)]">{ev.summary}</p>
                        <p className="text-[10px] text-[var(--text-muted)]">
                          {ev.triggeredCampaignId
                            ? `Triggered campaign: ${ev.triggeredCampaignId}`
                            : 'Ready for campaign generation'}
                        </p>
                      </div>
                    ))
                  ) : (
                    <p className="text-[var(--text-muted)]">
                      No high-signal promotional opportunities detected yet.
                    </p>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Active & Historical Campaigns / Content</CardTitle>
                  <CardDescription>
                    Existing coverage so agents avoid duplicate angles
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3 text-xs">
                  <div>
                    <span className="text-[11px] font-medium text-[var(--text-muted)]">
                      Campaigns ({campaigns.length})
                    </span>
                    <div className="mt-1.5 space-y-1.5">
                      {campaigns.length > 0 ? (
                        campaigns.map((c) => (
                          <div
                            key={c.id}
                            className="flex items-center justify-between rounded border border-[var(--border-subtle)] px-2.5 py-1.5"
                          >
                            <span className="font-medium text-[var(--text-primary)] truncate">
                              {c.name}
                            </span>
                            <StatusPill status={c.status} />
                          </div>
                        ))
                      ) : (
                        <p className="text-[var(--text-muted)]">No campaigns yet.</p>
                      )}
                    </div>
                  </div>

                  <div>
                    <span className="text-[11px] font-medium text-[var(--text-muted)]">
                      Content Items ({contentItems.length})
                    </span>
                    <div className="mt-1.5 space-y-1.5">
                      {contentItems.length > 0 ? (
                        contentItems.slice(0, 6).map((item) => (
                          <div
                            key={item.id}
                            className="flex items-center justify-between rounded border border-[var(--border-subtle)] px-2.5 py-1.5"
                          >
                            <span className="text-[var(--text-primary)] truncate">
                              {item.title}
                            </span>
                            <StatusPill status={item.status} />
                          </div>
                        ))
                      ) : (
                        <p className="text-[var(--text-muted)]">No content items yet.</p>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          )}

          {/* Tab 7: Missing Documentation / Promotional Assets */}
          {activeTab === 'gaps' && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 text-[var(--status-warning)]" />
                  Missing Documentation & Promotional Assets ({assetGaps.length})
                </CardTitle>
                <CardDescription>
                  Automated completeness audit across the 21-field ProjectProfile
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2.5 text-xs">
                {assetGaps.length === 0 ? (
                  <div className="flex items-center gap-2 rounded-md border border-[var(--status-success)]/30 bg-[var(--status-success)]/10 p-4 text-[var(--status-success)]">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    <span>
                      All core documentation, media, and promotional fields are populated for{' '}
                      <strong>{selectedRepo.fullName}</strong>.
                    </span>
                  </div>
                ) : (
                  assetGaps.map((gap) => (
                    <div
                      key={gap.id}
                      className="flex flex-col gap-1 rounded-md border border-[var(--border-subtle)] p-3 sm:flex-row sm:items-start sm:justify-between"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <Badge
                            variant={
                              gap.severity === 'high'
                                ? 'danger'
                                : gap.severity === 'medium'
                                  ? 'warning'
                                  : 'neutral'
                            }
                          >
                            {gap.severity}
                          </Badge>
                          <span className="font-medium text-[var(--text-primary)]">
                            {gap.title}
                          </span>
                          <span className="font-mono text-[10px] text-[var(--text-muted)]">
                            {gap.field}
                          </span>
                        </div>
                        <p className="text-[var(--text-secondary)]">{gap.recommendation}</p>
                      </div>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
