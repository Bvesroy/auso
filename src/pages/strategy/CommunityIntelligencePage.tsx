import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  MessageSquare,
  Search,
  Send,
  ShieldCheck,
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
  DataTable,
  Drawer,
  EmptyState,
  Input,
  MetricCard,
  PageHeader,
  Select,
  StatusPill,
  Tabs,
  Textarea,
  Toggle,
  type DataTableColumn,
  type TabItem,
} from '@/components/ui';
import { useServices } from '@/context/ServicesContext';
import type {
  CommunityDiscussion,
  CommunityDiscussionStatus,
  Platform,
  Repository,
} from '@/types/domain';

type WorkflowStage = 'all' | 'research' | 'prepare' | 'publish';

const PLATFORM_LABELS: Record<Platform, string> = {
  x: 'X',
  reddit: 'Reddit',
  hackernews: 'Hacker News',
  linkedin: 'LinkedIn',
  instagram: 'Instagram',
  threads: 'Threads',
};

function getStageForStatus(status: CommunityDiscussionStatus): Exclude<WorkflowStage, 'all'> {
  if (status === 'discovered' || status === 'researching') return 'research';
  if (status === 'response_drafted') return 'prepare';
  return 'publish';
}

function getStageLabel(status: CommunityDiscussionStatus): string {
  const stage = getStageForStatus(status);
  if (stage === 'research') return '1. Researching Discussion';
  if (stage === 'prepare') return '2. Preparing Useful Answer';
  return '3. Publishing Contribution';
}

export function CommunityIntelligencePage() {
  const services = useServices();

  const [discussions, setDiscussions] = useState<CommunityDiscussion[]>([]);
  const [repositories, setRepositories] = useState<Repository[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [stageTab, setStageTab] = useState<WorkflowStage>('all');
  const [platformFilter, setPlatformFilter] = useState<'all' | Platform>('all');
  const [repoFilter, setRepoFilter] = useState<string>('all');
  const [search, setSearch] = useState('');

  // Active discussion drawer
  const [activeDiscussion, setActiveDiscussion] = useState<CommunityDiscussion | null>(null);
  const [toneGuidance, setToneGuidance] = useState(
    'Helpful, technical, concise, zero promotional hype. Share reproducible details first.',
  );
  const [includeRepoLink, setIncludeRepoLink] = useState(true);
  const [finalResponse, setFinalResponse] = useState('');
  const [publishedUrl, setPublishedUrl] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [discRes, repoRes] = await Promise.all([
        services.community.listDiscussions(),
        services.repositories.list(),
      ]);
      if (discRes.error) setError(discRes.error);
      else setDiscussions(discRes.data);
      if (repoRes.error) setError((prev) => prev ?? repoRes.error ?? null);
      else setRepositories(repoRes.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load community discussions.');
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

  const countsByStage = useMemo(() => {
    let research = 0;
    let prepare = 0;
    let publish = 0;
    for (const d of discussions) {
      const stage = getStageForStatus(d.status);
      if (stage === 'research') research += 1;
      else if (stage === 'prepare') prepare += 1;
      else publish += 1;
    }
    return { research, prepare, publish };
  }, [discussions]);

  const filteredDiscussions = useMemo(() => {
    const q = search.trim().toLowerCase();
    return discussions.filter((d) => {
      if (stageTab !== 'all' && getStageForStatus(d.status) !== stageTab) return false;
      if (platformFilter !== 'all' && d.platform !== platformFilter) return false;
      if (repoFilter !== 'all' && d.repositoryId !== repoFilter) return false;
      if (q) {
        const haystack = [
          d.communityName,
          d.threadTitle,
          d.snippet,
          d.opportunityType,
          d.authorHandle,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [discussions, stageTab, platformFilter, repoFilter, search]);

  const updateDiscussionInState = (updated: CommunityDiscussion) => {
    setDiscussions((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
    setActiveDiscussion(updated);
    setFinalResponse(updated.draftedResponse ?? '');
  };

  const handleResearch = async (discussionId: string) => {
    setBusyId(discussionId);
    setError(null);
    try {
      const res = await services.community.researchDiscussion(discussionId);
      if (res.error) setError(res.error);
      else updateDiscussionInState(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to research discussion.');
    } finally {
      setBusyId(null);
    }
  };

  const handlePrepare = async (discussionId: string) => {
    setBusyId(discussionId);
    setError(null);
    try {
      const res = await services.community.prepareResponse({
        discussionId,
        toneGuidance,
        includeRepositoryLink: includeRepoLink,
      });
      if (res.error) setError(res.error);
      else updateDiscussionInState(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to prepare response.');
    } finally {
      setBusyId(null);
    }
  };

  const handlePublish = async (discussionId: string) => {
    setBusyId(discussionId);
    setError(null);
    try {
      const res = await services.community.markContributionPublished({
        discussionId,
        finalResponseText: finalResponse.trim() || undefined,
        publishedUrl: publishedUrl.trim() || undefined,
      });
      if (res.error) setError(res.error);
      else updateDiscussionInState(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to mark contribution published.');
    } finally {
      setBusyId(null);
    }
  };

  const openDrawer = (d: CommunityDiscussion) => {
    setActiveDiscussion(d);
    setFinalResponse(d.draftedResponse ?? '');
    setPublishedUrl(d.threadUrl);
  };

  const stageTabs: TabItem[] = [
    { id: 'all', label: 'All Discussions', count: discussions.length },
    { id: 'research', label: '1. Researching Discussion', count: countsByStage.research },
    { id: 'prepare', label: '2. Preparing Useful Answer', count: countsByStage.prepare },
    { id: 'publish', label: '3. Publishing Contribution', count: countsByStage.publish },
  ];

  const columns: DataTableColumn<CommunityDiscussion>[] = [
    {
      key: 'thread',
      header: 'Discussion',
      sortable: true,
      sortValue: (row) => row.threadTitle,
      render: (row) => (
        <div className="min-w-0 max-w-md py-0.5">
          <div className="font-medium text-xs text-[var(--text-primary)] truncate">
            {row.threadTitle}
          </div>
          <div className="mt-0.5 flex items-center gap-2 text-[11px] text-[var(--text-muted)]">
            <Badge variant="default">{PLATFORM_LABELS[row.platform]}</Badge>
            <span className="font-mono">{row.communityName}</span>
            <span>·</span>
            <span>{repoById.get(row.repositoryId)?.name ?? row.repositoryId}</span>
          </div>
        </div>
      ),
    },
    {
      key: 'need',
      header: 'Topic & Audience Need',
      sortable: true,
      sortValue: (row) => row.opportunityType,
      render: (row) => (
        <div className="max-w-xs space-y-1">
          <div className="flex items-center gap-1.5">
            <Badge variant="neutral">{row.opportunityType.replace(/_/g, ' ')}</Badge>
            <Badge variant="info">{row.sentiment.replace(/_/g, ' ')}</Badge>
          </div>
          <p className="text-[11px] text-[var(--text-secondary)] line-clamp-1">{row.snippet}</p>
        </div>
      ),
    },
    {
      key: 'relevance',
      header: 'Relevance',
      align: 'right',
      sortable: true,
      sortValue: (row) => row.relevanceScore,
      render: (row) => (
        <span className="font-mono text-xs font-semibold tabular-nums text-[var(--text-primary)]">
          {row.relevanceScore}/100
        </span>
      ),
    },
    {
      key: 'stage',
      header: 'Workflow Stage & Status',
      sortable: true,
      sortValue: (row) => row.status,
      render: (row) => (
        <div className="space-y-1">
          <div className="text-[11px] font-medium text-[var(--text-secondary)]">
            {getStageLabel(row.status)}
          </div>
          <div className="flex items-center gap-1.5">
            <StatusPill status={row.status} />
            <Badge variant={row.riskLevel === 'high' ? 'danger' : row.riskLevel === 'medium' ? 'warning' : 'neutral'}>
              {row.riskLevel} risk
            </Badge>
          </div>
        </div>
      ),
    },
    {
      key: 'response',
      header: 'Prepared Response',
      render: (row) => (
        <span className="text-[11px] text-[var(--text-secondary)] line-clamp-2 max-w-[220px]">
          {row.draftedResponse ?? 'Not drafted yet'}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Community Intelligence"
        description="Discover high-signal developer discussions across Reddit, X, and Hacker News. Strictly separated into 3 anti-spam workflow stages."
        badge={
          <Badge variant="success" className="gap-1">
            <ShieldCheck className="h-3 w-3" />
            Anti-Spam Guardrails Active
          </Badge>
        }
      />

      {/* 3-Stage Workflow Overview */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <Card
          onClick={() => setStageTab('research')}
          className="cursor-pointer hover:border-[var(--border-strong)] transition-colors"
        >
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <Badge variant="info">Stage 1</Badge>
              <span className="font-mono text-sm font-semibold tabular-nums">
                {countsByStage.research}
              </span>
            </div>
            <CardTitle className="pt-1">Researching Discussion</CardTitle>
            <CardDescription>
              Verify thread context, author need, and whether our project genuinely helps.
            </CardDescription>
          </CardHeader>
        </Card>

        <Card
          onClick={() => setStageTab('prepare')}
          className="cursor-pointer hover:border-[var(--border-strong)] transition-colors"
        >
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <Badge variant="warning">Stage 2</Badge>
              <span className="font-mono text-sm font-semibold tabular-nums">
                {countsByStage.prepare}
              </span>
            </div>
            <CardTitle className="pt-1">Preparing Useful Answer</CardTitle>
            <CardDescription>
              Draft a concrete, non-promotional technical answer addressing the root question.
            </CardDescription>
          </CardHeader>
        </Card>

        <Card
          onClick={() => setStageTab('publish')}
          className="cursor-pointer hover:border-[var(--border-strong)] transition-colors"
        >
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <Badge variant="success">Stage 3</Badge>
              <span className="font-mono text-sm font-semibold tabular-nums">
                {countsByStage.publish}
              </span>
            </div>
            <CardTitle className="pt-1">Publishing Contribution</CardTitle>
            <CardDescription>
              Human-verified sign-off and contribution logging. Never auto-spam threads.
            </CardDescription>
          </CardHeader>
        </Card>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard label="Tracked Discussions" value={discussions.length} provenance="demo" />
        <MetricCard
          label="Avg. Relevance Score"
          value={
            discussions.length > 0
              ? `${Math.round(discussions.reduce((a, b) => a + b.relevanceScore, 0) / discussions.length)}/100`
              : '0/100'
          }
          provenance="estimated"
        />
        <MetricCard
          label="Ready / Drafted"
          value={
            discussions.filter(
              (d) => d.status === 'response_drafted' || d.status === 'ready_for_review',
            ).length
          }
          provenance="demo"
        />
        <MetricCard
          label="Published Contributions"
          value={discussions.filter((d) => d.status === 'published').length}
          provenance="demo"
        />
      </div>

      <Tabs
        tabs={stageTabs}
        activeTab={stageTab}
        onChange={(id) => setStageTab(id as WorkflowStage)}
      />

      {/* Filter Bar */}
      <Card>
        <CardContent className="p-3.5">
          <div className="grid grid-cols-1 gap-2.5 md:grid-cols-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search threads, communities, topics..."
                className="pl-8"
              />
            </div>
            <Select
              value={platformFilter}
              onChange={(e) => setPlatformFilter(e.target.value as 'all' | Platform)}
              options={[
                { value: 'all', label: 'All Platforms' },
                { value: 'reddit', label: 'Reddit' },
                { value: 'x', label: 'X (Twitter)' },
                { value: 'hackernews', label: 'Hacker News' },
              ]}
            />
            <Select
              value={repoFilter}
              onChange={(e) => setRepoFilter(e.target.value)}
              options={[
                { value: 'all', label: 'All Repositories' },
                ...repositories.map((r) => ({ value: r.id, label: r.fullName })),
              ]}
            />
          </div>
        </CardContent>
      </Card>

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

      {loading ? (
        <Card>
          <CardContent className="py-10 text-center text-xs text-[var(--text-muted)]">
            Loading community discussions...
          </CardContent>
        </Card>
      ) : filteredDiscussions.length === 0 ? (
        <EmptyState
          icon={<MessageSquare className="h-4 w-4" />}
          title="No discussions in this stage"
          description="Switch stages or clear filters to inspect other community threads."
          action={
            stageTab !== 'all' ||
            platformFilter !== 'all' ||
            repoFilter !== 'all' ||
            search.trim().length > 0 ? (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setStageTab('all');
                  setPlatformFilter('all');
                  setRepoFilter('all');
                  setSearch('');
                }}
              >
                Reset Filters
              </Button>
            ) : undefined
          }
        />
      ) : (
        <DataTable
          columns={columns}
          data={filteredDiscussions}
          keyExtractor={(row) => row.id}
          onRowClick={openDrawer}
          pageSize={10}
        />
      )}

      {/* 3-Stage Workflow Drawer */}
      <Drawer
        open={Boolean(activeDiscussion)}
        onClose={() => setActiveDiscussion(null)}
        title={activeDiscussion?.threadTitle ?? 'Discussion Workflow'}
        description={
          activeDiscussion
            ? `${PLATFORM_LABELS[activeDiscussion.platform]} · ${activeDiscussion.communityName} · ${activeDiscussion.authorHandle}`
            : undefined
        }
        width="xl"
      >
        {activeDiscussion && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <StatusPill status={activeDiscussion.status} />
                <Badge variant="info">Relevance {activeDiscussion.relevanceScore}/100</Badge>
                <Badge variant="neutral">{activeDiscussion.opportunityType.replace(/_/g, ' ')}</Badge>
                <Badge variant={activeDiscussion.riskLevel === 'high' ? 'danger' : 'warning'}>
                  {activeDiscussion.riskLevel} risk
                </Badge>
              </div>
              <a
                href={activeDiscussion.threadUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-xs text-[var(--accent-primary)] hover:underline"
              >
                Open Thread <ExternalLink className="h-3 w-3" />
              </a>
            </div>

            <Card>
              <CardHeader>
                <CardTitle>Audience Need & Thread Context</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-xs">
                <p className="text-[var(--text-primary)] leading-relaxed">
                  {activeDiscussion.snippet}
                </p>
                <div className="text-[11px] text-[var(--text-muted)]">
                  Target Repository:{' '}
                  <span className="font-mono text-[var(--text-secondary)]">
                    {repoById.get(activeDiscussion.repositoryId)?.fullName ??
                      activeDiscussion.repositoryId}
                  </span>
                </div>
              </CardContent>
            </Card>

            {/* Stage 1 */}
            <Card>
              <CardHeader>
                <CardTitle className="text-xs">Stage 1 · Researching Discussion</CardTitle>
                <CardDescription>
                  Analyze thread context, technical constraints, and relevance before drafting.
                </CardDescription>
              </CardHeader>
              <CardContent className="flex items-center justify-between gap-3">
                <span className="text-xs text-[var(--text-secondary)]">
                  Current research status:{' '}
                  <strong className="text-[var(--text-primary)]">{activeDiscussion.status}</strong>
                </span>
                <Button
                  size="sm"
                  variant="secondary"
                  loading={busyId === activeDiscussion.id}
                  onClick={() => void handleResearch(activeDiscussion.id)}
                >
                  Run / Refresh Research
                </Button>
              </CardContent>
            </Card>

            {/* Stage 2 */}
            <Card>
              <CardHeader>
                <CardTitle className="text-xs flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                  Stage 2 · Preparing Useful Answer
                </CardTitle>
                <CardDescription>
                  Generate an anti-spam, value-first technical response.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <Input
                  label="Tone & Technical Guidance"
                  value={toneGuidance}
                  onChange={(e) => setToneGuidance(e.target.value)}
                />
                <Toggle
                  checked={includeRepoLink}
                  onChange={setIncludeRepoLink}
                  label="Include transparent repository reference"
                  description="Only include a link if it directly answers the thread's technical question."
                />
                <div className="flex justify-end">
                  <Button
                    size="sm"
                    variant="primary"
                    loading={busyId === activeDiscussion.id}
                    onClick={() => void handlePrepare(activeDiscussion.id)}
                  >
                    Prepare Useful Answer
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Stage 3 */}
            <Card>
              <CardHeader>
                <CardTitle className="text-xs flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-[var(--status-success)]" />
                  Stage 3 · Publishing Contribution
                </CardTitle>
                <CardDescription>
                  Review and edit the final answer before marking the contribution published.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <Textarea
                  label="Prepared Response"
                  rows={4}
                  value={finalResponse}
                  onChange={(e) => setFinalResponse(e.target.value)}
                  placeholder="Draft or edit the useful technical answer..."
                />
                <Input
                  label="Published Comment / Thread URL"
                  value={publishedUrl}
                  onChange={(e) => setPublishedUrl(e.target.value)}
                />
                <div className="flex justify-end">
                  <Button
                    size="sm"
                    variant="primary"
                    icon={<Send className="h-3.5 w-3.5" />}
                    disabled={activeDiscussion.status === 'published'}
                    loading={busyId === activeDiscussion.id}
                    onClick={() => void handlePublish(activeDiscussion.id)}
                  >
                    {activeDiscussion.status === 'published'
                      ? 'Contribution Published'
                      : 'Mark Contribution Published'}
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </Drawer>
    </div>
  );
}
