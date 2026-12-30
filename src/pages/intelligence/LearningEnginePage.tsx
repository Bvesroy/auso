import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bot,
  CheckCircle2,
  FlaskConical,
  History,
  Sparkles,
  TrendingDown,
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
  EmptyState,
  MetricCard,
  PageHeader,
  ProvenanceBadge,
  Select,
  StatusPill,
  type SelectOption,
} from '@/components/ui';
import { useServices } from '@/context/ServicesContext';
import type {
  Agent,
  Campaign,
  Experiment,
  LearningRecord,
  Platform,
  Repository,
} from '@/types/domain';

const PLATFORM_FILTER_OPTIONS: SelectOption[] = [
  { value: 'all', label: 'All Platforms' },
  { value: 'x', label: 'X (Twitter)' },
  { value: 'reddit', label: 'Reddit' },
  { value: 'linkedin', label: 'LinkedIn' },
  { value: 'instagram', label: 'Instagram' },
  { value: 'threads', label: 'Threads' },
  { value: 'hackernews', label: 'Hacker News' },
];

function inferAgentsUpdated(record: LearningRecord): string[] {
  const titleLower = `${record.patternTitle} ${record.recommendation}`.toLowerCase();
  const agents = new Set<string>(['Learning Agent', 'Campaign Strategy Agent']);
  if (
    titleLower.includes('hook') ||
    titleLower.includes('copy') ||
    titleLower.includes('thread') ||
    titleLower.includes('headline')
  ) {
    agents.add('Content Writing Agent');
    agents.add('Editor / Critic Agent');
  }
  if (
    titleLower.includes('visual') ||
    titleLower.includes('diagram') ||
    titleLower.includes('carousel') ||
    titleLower.includes('card')
  ) {
    agents.add('Creative Director Agent');
    agents.add('Stitch Design Agent');
  }
  if (titleLower.includes('time') || titleLower.includes('window') || titleLower.includes('cadence')) {
    agents.add('Publishing Agent');
  }
  return Array.from(agents);
}

export function LearningEnginePage() {
  const services = useServices();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [records, setRecords] = useState<LearningRecord[]>([]);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [repositories, setRepositories] = useState<Repository[]>([]);
  const [experiments, setExperiments] = useState<Experiment[]>([]);
  const [agents, setAgents] = useState<Agent[]>([]);
  const [platformFilter, setPlatformFilter] = useState<Platform | 'all'>('all');
  const [applyingId, setApplyingId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [recRes, campRes, repoRes, expRes, agentRes] = await Promise.all([
        services.learning.listRecords({ platform: platformFilter }),
        services.campaigns.list(),
        services.repositories.list(),
        services.experiments.list(),
        services.agents.listAgents(),
      ]);
      if (recRes.error) setError(recRes.error);
      setRecords(recRes.data);
      setCampaigns(campRes.data);
      setRepositories(repoRes.data);
      setExperiments(expRes.data);
      setAgents(agentRes.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load learning records');
    } finally {
      setLoading(false);
    }
  }, [services, platformFilter]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const repoById = useMemo(
    () => new Map(repositories.map((r) => [r.id, r])),
    [repositories],
  );

  // Partition into Successful vs Unsuccessful patterns
  const successfulPatterns = useMemo(
    () =>
      records.filter(
        (r) =>
          r.status !== 'retired' &&
          r.confidenceScore >= 0.65 &&
          !r.patternTitle.toLowerCase().includes('underperform'),
      ),
    [records],
  );

  const unsuccessfulPatterns = useMemo(
    () =>
      records.filter(
        (r) =>
          r.status === 'retired' ||
          r.confidenceScore < 0.65 ||
          r.patternTitle.toLowerCase().includes('underperform'),
      ),
    [records],
  );

  // System Improvement History sorted chronologically (newest first)
  const improvementHistory = useMemo(() => {
    return [...records]
      .sort(
        (a, b) =>
          new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
      )
      .map((rec) => {
        const linkedExperiments = experiments.filter(
          (e) =>
            (rec.repositoryId && e.repositoryId === rec.repositoryId) ||
            rec.appliedToCampaignIds.includes(e.campaignId),
        );
        return {
          record: rec,
          agentsUpdated: inferAgentsUpdated(rec),
          followUpExperiments: linkedExperiments.slice(0, 2),
        };
      });
  }, [records, experiments]);

  const handleApplyRecord = async (record: LearningRecord) => {
    setApplyingId(record.id);
    try {
      const targetCampaign = campaigns.find(
        (c) =>
          (!record.repositoryId || c.repositoryId === record.repositoryId) &&
          !record.appliedToCampaignIds.includes(c.id),
      );
      await services.learning.applyLearningUpdate({
        recordId: record.id,
        targetCampaignId: targetCampaign?.id,
        status: 'applied',
      });
      await loadData();
    } finally {
      setApplyingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Learning Engine"
        description="Closed-loop intelligence: validated patterns, retired hypotheses, and system-wide strategy & agent updates."
        badge={<ProvenanceBadge provenance="demo" />}
        actions={
          <Select
            aria-label="Filter by platform"
            value={platformFilter}
            onChange={(e) => setPlatformFilter(e.target.value as Platform | 'all')}
            options={PLATFORM_FILTER_OPTIONS}
            className="w-44"
          />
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

      {/* Top KPIs */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          label="Successful Patterns"
          value={successfulPatterns.length}
          provenance="demo"
          icon={<TrendingUp className="h-4 w-4" />}
          subtitle="Validated or applied to campaigns"
        />
        <MetricCard
          label="Unsuccessful / Retired"
          value={unsuccessfulPatterns.length}
          provenance="demo"
          icon={<TrendingDown className="h-4 w-4" />}
          subtitle="Low-confidence or negative signal"
        />
        <MetricCard
          label="Applied Updates"
          value={records.filter((r) => r.status === 'applied').length}
          provenance="demo"
          icon={<CheckCircle2 className="h-4 w-4" />}
          subtitle="Active in production prompts/policies"
        />
        <MetricCard
          label="Connected Agents"
          value={agents.length}
          provenance="demo"
          icon={<Bot className="h-4 w-4" />}
          subtitle="Receiving continuous policy updates"
        />
      </div>

      {/* Section 1: Successful Patterns */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-[var(--status-success)]" />
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              1. Successful Patterns
            </h2>
            <Badge variant="success">{successfulPatterns.length}</Badge>
          </div>
          <span className="text-xs text-[var(--text-muted)]">
            High-confidence learnings ready for campaign application
          </span>
        </div>

        {!loading && successfulPatterns.length === 0 ? (
          <EmptyState
            title="No successful patterns in this filter"
            description="Switch platform filters or run more experiments to validate winning patterns."
          />
        ) : (
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            {successfulPatterns.map((rec) => (
              <Card key={rec.id} className="border-l-2 border-l-[var(--status-success)]">
                <CardHeader>
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <CardTitle>{rec.patternTitle}</CardTitle>
                        <StatusPill status={rec.status} />
                      </div>
                      <CardDescription>
                        {rec.repositoryId
                          ? repoById.get(rec.repositoryId)?.fullName ?? rec.repositoryId
                          : 'Cross-Repository'}{' '}
                        · Platform: {rec.platform.toUpperCase()} · Category:{' '}
                        {rec.category.replace(/_/g, ' ')}
                      </CardDescription>
                    </div>
                    <ProvenanceBadge provenance={rec.provenance} />
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                    {rec.observation}
                  </p>

                  <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/40 px-3 py-2">
                    <span className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                      Recommended Strategy
                    </span>
                    <p className="mt-0.5 text-xs font-medium text-[var(--text-primary)]">
                      {rec.recommendation}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div className="flex items-center gap-3 font-mono text-[11px] text-[var(--text-muted)]">
                      <span>
                        Conf:{' '}
                        <strong className="text-[var(--text-primary)]">
                          {Math.round(rec.confidenceScore * 100)}%
                        </strong>
                      </span>
                      <span>Samples: {rec.sampleCount}</span>
                      <span>Impact: {rec.impactMetric}</span>
                    </div>

                    <Button
                      variant={rec.status === 'applied' ? 'secondary' : 'primary'}
                      size="sm"
                      loading={applyingId === rec.id}
                      icon={<Sparkles className="h-3.5 w-3.5" />}
                      onClick={() => void handleApplyRecord(rec)}
                    >
                      {rec.status === 'applied' ? 'Apply to Another' : 'Apply Pattern'}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>

      {/* Section 2: Unsuccessful Patterns */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <TrendingDown className="h-4 w-4 text-[var(--status-danger)]" />
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              2. Unsuccessful Patterns
            </h2>
            <Badge variant="danger">{unsuccessfulPatterns.length}</Badge>
          </div>
          <span className="text-xs text-[var(--text-muted)]">
            Retired approaches & anti-patterns avoided by agents
          </span>
        </div>

        {!loading && unsuccessfulPatterns.length === 0 ? (
          <EmptyState
            title="No unsuccessful or retired patterns recorded"
            description="Hypotheses that underperform statistical baselines or fail quality gates will be logged here."
          />
        ) : (
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            {unsuccessfulPatterns.map((rec) => (
              <Card key={rec.id} className="border-l-2 border-l-[var(--status-danger)]">
                <CardHeader>
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <CardTitle>{rec.patternTitle}</CardTitle>
                        <StatusPill status={rec.status} />
                      </div>
                      <CardDescription>
                        Platform: {rec.platform.toUpperCase()} · Confidence:{' '}
                        {Math.round(rec.confidenceScore * 100)}% ({rec.sampleCount}{' '}
                        samples)
                      </CardDescription>
                    </div>
                    <ProvenanceBadge provenance={rec.provenance} />
                  </div>
                </CardHeader>
                <CardContent className="space-y-2">
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                    {rec.observation}
                  </p>
                  <p className="text-xs font-medium text-[var(--text-primary)]">
                    Guardrail: {rec.recommendation}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>

      {/* Section 3: System Improvement History */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <History className="h-4 w-4 text-[var(--accent-primary)]" />
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              3. System Improvement History
            </h2>
            <Badge variant="default">{improvementHistory.length}</Badge>
          </div>
          <span className="text-xs text-[var(--text-muted)]">
            What was learned, evidence, agents updated, strategies changed & follow-ups
          </span>
        </div>

        <Card>
          <CardContent className="divide-y divide-[var(--border-subtle)] p-0">
            {improvementHistory.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  title="No system improvement history yet"
                  description="Applied learning updates and follow-up experiments will appear in this timeline."
                />
              </div>
            ) : (
              improvementHistory.map(({ record, agentsUpdated, followUpExperiments }) => (
                <div key={record.id} className="space-y-2.5 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold text-[var(--text-primary)]">
                        {record.patternTitle}
                      </span>
                      <StatusPill status={record.status} />
                      <ProvenanceBadge provenance={record.provenance} />
                    </div>
                    <span className="font-mono text-[11px] text-[var(--text-muted)]">
                      {new Date(record.discoveredAt).toLocaleDateString()} · Conf:{' '}
                      {Math.round(record.confidenceScore * 100)}%
                    </span>
                  </div>

                  <div className="grid grid-cols-1 gap-3 text-xs md:grid-cols-3">
                    <div>
                      <span className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                        Evidence & Metric
                      </span>
                      <p className="mt-0.5 text-[var(--text-secondary)]">
                        {record.sampleCount} samples · {record.impactMetric}
                      </p>
                    </div>

                    <div>
                      <span className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                        Strategy Changed
                      </span>
                      <p className="mt-0.5 text-[var(--text-primary)]">
                        {record.recommendation}
                      </p>
                    </div>

                    <div>
                      <span className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                        Agents Updated
                      </span>
                      <div className="mt-1 flex flex-wrap gap-1">
                        {agentsUpdated.map((ag) => (
                          <Badge key={ag} variant="neutral">
                            {ag}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  </div>

                  {followUpExperiments.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px] text-[var(--text-muted)]">
                      <FlaskConical className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                      <span>Follow-up experiments:</span>
                      {followUpExperiments.map((exp) => (
                        <Badge key={exp.id} variant="info">
                          {exp.name} ({exp.status})
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
