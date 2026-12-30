import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FlaskConical,
  Plus,
  ShieldAlert,
  Sparkles,
  Trash2,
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
  MetricCard,
  Modal,
  PageHeader,
  ProvenanceBadge,
  Select,
  StatusPill,
  Tabs,
  Textarea,
  type SelectOption,
} from '@/components/ui';
import { useServices } from '@/context/ServicesContext';
import type {
  Campaign,
  Experiment,
  ExperimentStatus,
  Repository,
} from '@/types/domain';

const MIN_SAMPLE_SIZE_GUARD = 1000;
const MIN_CONFIDENCE_GUARD = 0.95;

const VARIABLE_OPTIONS: SelectOption[] = [
  { value: 'hook', label: 'Hook / Opening Line' },
  { value: 'visual_style', label: 'Visual Style' },
  { value: 'cta', label: 'Call to Action (CTA)' },
  { value: 'posting_time', label: 'Posting Window' },
  { value: 'format', label: 'Content Format' },
  { value: 'tone', label: 'Tone / Voice' },
];

const METRIC_OPTIONS: SelectOption[] = [
  { value: 'engagement_rate', label: 'Engagement Rate' },
  { value: 'ctr', label: 'Click-Through Rate (CTR)' },
  { value: 'github_visits', label: 'GitHub Referral Visits' },
  { value: 'stars_delta', label: 'GitHub Stars Delta' },
];

interface DraftArm {
  label: string;
  description: string;
}

export function ExperimentsPage() {
  const services = useServices();

  const [loading, setLoading] = useState(true);
  const [experiments, setExperiments] = useState<Experiment[]>([]);
  const [repositories, setRepositories] = useState<Repository[]>([]);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [statusTab, setStatusTab] = useState<'all' | ExperimentStatus>('all');
  const [variableFilter, setVariableFilter] = useState<string>('all');

  // Create Experiment Modal state
  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [expName, setExpName] = useState('');
  const [expHypothesis, setExpHypothesis] = useState('');
  const [expRepoId, setExpRepoId] = useState('');
  const [expCampaignId, setExpCampaignId] = useState('');
  const [expVariable, setExpVariable] = useState<Experiment['variableTested']>('hook');
  const [expMetric, setExpMetric] =
    useState<Experiment['primaryMetric']>('engagement_rate');
  const [draftArms, setDraftArms] = useState<DraftArm[]>([
    { label: 'Control (A)', description: 'Current baseline approach' },
    { label: 'Variant (B)', description: 'Experimental challenger' },
  ]);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [expRes, repoRes, campRes] = await Promise.all([
        services.experiments.list(),
        services.repositories.list(),
        services.campaigns.list(),
      ]);
      setExperiments(expRes.data);
      setRepositories(repoRes.data);
      setCampaigns(campRes.data);

      if (repoRes.data.length > 0 && !expRepoId) {
        setExpRepoId(repoRes.data[0].id);
      }
      if (campRes.data.length > 0 && !expCampaignId) {
        setExpCampaignId(campRes.data[0].id);
      }
    } finally {
      setLoading(false);
    }
  }, [services, expRepoId, expCampaignId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const repoById = useMemo(
    () => new Map(repositories.map((r) => [r.id, r])),
    [repositories],
  );
  const campaignById = useMemo(
    () => new Map(campaigns.map((c) => [c.id, c])),
    [campaigns],
  );

  const filteredExperiments = useMemo(() => {
    return experiments.filter((exp) => {
      if (statusTab !== 'all' && exp.status !== statusTab) return false;
      if (variableFilter !== 'all' && exp.variableTested !== variableFilter) return false;
      return true;
    });
  }, [experiments, statusTab, variableFilter]);

  const stats = useMemo(() => {
    const running = experiments.filter((e) => e.status === 'running').length;
    const concluded = experiments.filter((e) => e.status === 'concluded').length;
    const totalSamples = experiments.reduce(
      (sum, e) => sum + e.arms.reduce((aSum, arm) => aSum + arm.sampleSize, 0),
      0,
    );
    const guardedCount = experiments.filter((e) => {
      const samples = e.arms.reduce((s, a) => s + a.sampleSize, 0);
      return (
        e.status === 'running' &&
        (samples < MIN_SAMPLE_SIZE_GUARD || e.confidenceLevel < MIN_CONFIDENCE_GUARD)
      );
    }).length;
    return { running, concluded, totalSamples, guardedCount };
  }, [experiments]);

  const handleAddArm = () => {
    const nextChar = String.fromCharCode(65 + draftArms.length);
    setDraftArms((prev) => [
      ...prev,
      { label: `Variant (${nextChar})`, description: '' },
    ]);
  };

  const handleRemoveArm = (idx: number) => {
    if (draftArms.length <= 2) return;
    setDraftArms((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleArmChange = (idx: number, field: keyof DraftArm, value: string) => {
    setDraftArms((prev) =>
      prev.map((arm, i) => (i === idx ? { ...arm, [field]: value } : arm)),
    );
  };

  const handleCreateExperiment = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!expName.trim() || !expHypothesis.trim()) {
      setFormError('Experiment name and falsifiable hypothesis are required.');
      return;
    }
    if (!expRepoId || !expCampaignId) {
      setFormError('Select both a repository and a campaign.');
      return;
    }
    if (draftArms.some((a) => !a.label.trim() || !a.description.trim())) {
      setFormError('Each candidate variant must have a label and description.');
      return;
    }

    setCreating(true);
    try {
      const res = await services.experiments.create({
        repositoryId: expRepoId,
        campaignId: expCampaignId,
        name: expName.trim(),
        hypothesis: expHypothesis.trim(),
        variableTested: expVariable,
        primaryMetric: expMetric,
        arms: draftArms.map((a) => ({
          label: a.label.trim(),
          description: a.description.trim(),
        })),
      });
      setExperiments((prev) => [res.data, ...prev]);
      setCreateOpen(false);
      setExpName('');
      setExpHypothesis('');
      setDraftArms([
        { label: 'Control (A)', description: 'Current baseline approach' },
        { label: 'Variant (B)', description: 'Experimental challenger' },
      ]);
    } finally {
      setCreating(false);
    }
  };

  const handleRecordSampleObservation = async (exp: Experiment, armId: string) => {
    await services.experiments.recordObservation({
      experimentId: exp.id,
      armId,
      impressions: 250,
      engagements: 18,
      clicks: 9,
    });
    await loadData();
  };

  const handleConclude = async (exp: Experiment, winningArmId: string) => {
    await services.experiments.concludeExperiment({
      experimentId: exp.id,
      winningArmId,
    });
    await loadData();
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Experiments"
        description="A/B and multi-armed bandit experiments across visuals, headlines, hooks, formats, and posting windows."
        badge={<ProvenanceBadge provenance="demo" />}
        actions={
          <div className="flex items-center gap-2">
            <Select
              aria-label="Filter by variable"
              value={variableFilter}
              onChange={(e) => setVariableFilter(e.target.value)}
              options={[{ value: 'all', label: 'All Variables' }, ...VARIABLE_OPTIONS]}
              className="w-44"
            />
            <Button
              variant="primary"
              size="md"
              icon={<Plus className="h-3.5 w-3.5" />}
              onClick={() => setCreateOpen(true)}
            >
              Create Experiment
            </Button>
          </div>
        }
      />

      {/* Summary KPIs */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          label="Active Experiments"
          value={stats.running}
          provenance="demo"
          icon={<FlaskConical className="h-4 w-4" />}
          subtitle="Currently collecting observations"
        />
        <MetricCard
          label="Concluded"
          value={stats.concluded}
          provenance="demo"
          icon={<CheckCircle2 className="h-4 w-4" />}
          subtitle="Reached statistical threshold"
        />
        <MetricCard
          label="Total Sample Size"
          value={stats.totalSamples.toLocaleString()}
          provenance="demo"
          icon={<Sparkles className="h-4 w-4" />}
          subtitle="Impressions across all arms"
        />
        <MetricCard
          label="Guarded (Insufficient Data)"
          value={stats.guardedCount}
          provenance="estimated"
          icon={<ShieldAlert className="h-4 w-4" />}
          subtitle={`Locked below ${MIN_SAMPLE_SIZE_GUARD} samples or 95% conf.`}
        />
      </div>

      {/* Explicit Guard Policy Banner */}
      <Card className="border-[var(--status-warning)]/30 bg-[var(--status-warning)]/5 p-3.5">
        <div className="flex items-start gap-2.5">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[var(--status-warning)]" />
          <div className="text-xs text-[var(--text-secondary)] leading-relaxed">
            <span className="font-semibold text-[var(--text-primary)]">
              Statistical Significance Guard Active:
            </span>{' '}
            Winners cannot be declared until total sample size reaches{' '}
            <span className="font-mono font-medium text-[var(--text-primary)]">
              {MIN_SAMPLE_SIZE_GUARD.toLocaleString()}
            </span>{' '}
            impressions and confidence reaches{' '}
            <span className="font-mono font-medium text-[var(--text-primary)]">
              {Math.round(MIN_CONFIDENCE_GUARD * 100)}%
            </span>
            . Early peeking is blocked to prevent false positives.
          </div>
        </div>
      </Card>

      <Tabs
        tabs={[
          { id: 'all', label: 'All Experiments', count: experiments.length },
          {
            id: 'running',
            label: 'Running',
            count: experiments.filter((e) => e.status === 'running').length,
          },
          {
            id: 'concluded',
            label: 'Concluded',
            count: experiments.filter((e) => e.status === 'concluded').length,
          },
          {
            id: 'draft',
            label: 'Draft',
            count: experiments.filter((e) => e.status === 'draft').length,
          },
        ]}
        activeTab={statusTab}
        onChange={(id) => setStatusTab(id as 'all' | ExperimentStatus)}
      />

      {!loading && filteredExperiments.length === 0 ? (
        <EmptyState
          icon={<FlaskConical className="h-5 w-5" />}
          title="No experiments match this filter"
          description="Create a new A/B or bandit experiment to test hooks, visuals, or posting windows."
          action={
            <Button
              variant="primary"
              size="sm"
              icon={<Plus className="h-3.5 w-3.5" />}
              onClick={() => setCreateOpen(true)}
            >
              Create Experiment
            </Button>
          }
        />
      ) : (
        <div className="space-y-4">
          {filteredExperiments.map((exp) => {
            const totalSamples = exp.arms.reduce((s, a) => s + a.sampleSize, 0);
            const confidencePct = Math.round(exp.confidenceLevel * 100);
            const uncertaintyPct = Math.max(0, 100 - confidencePct);
            const meetsSampleGuard = totalSamples >= MIN_SAMPLE_SIZE_GUARD;
            const meetsConfGuard = exp.confidenceLevel >= MIN_CONFIDENCE_GUARD;
            const canDeclareWinner = meetsSampleGuard && meetsConfGuard;
            const winningArm = exp.arms.find((a) => a.id === exp.winningArmId);
            const leadingArm = [...exp.arms].sort((a, b) => b.sampleSize - a.sampleSize)[0];

            return (
              <Card key={exp.id}>
                <CardHeader>
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <CardTitle>{exp.name}</CardTitle>
                        <StatusPill status={exp.status} />
                        <Badge variant="default">
                          {exp.variableTested.replace(/_/g, ' ')}
                        </Badge>
                        <Badge variant="neutral">
                          Metric: {exp.primaryMetric.replace(/_/g, ' ')}
                        </Badge>
                      </div>
                      <CardDescription>
                        {repoById.get(exp.repositoryId)?.fullName ?? exp.repositoryId} ·{' '}
                        {campaignById.get(exp.campaignId)?.name ?? exp.campaignId}
                      </CardDescription>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <ProvenanceBadge provenance="demo" />
                    </div>
                  </div>
                </CardHeader>

                <CardContent className="space-y-4">
                  {/* Hypothesis */}
                  <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/40 px-3 py-2.5">
                    <span className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                      Hypothesis
                    </span>
                    <p className="mt-0.5 text-xs text-[var(--text-primary)] leading-relaxed">
                      {exp.hypothesis}
                    </p>
                  </div>

                  {/* Sample Size & Confidence / Uncertainty */}
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div className="rounded-md border border-[var(--border-subtle)] px-3 py-2">
                      <span className="text-[11px] text-[var(--text-muted)]">
                        Total Sample Size
                      </span>
                      <p className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-[var(--text-primary)]">
                        {totalSamples.toLocaleString()}{' '}
                        <span className="text-[11px] font-normal text-[var(--text-muted)]">
                          / {MIN_SAMPLE_SIZE_GUARD.toLocaleString()} min
                        </span>
                      </p>
                    </div>
                    <div className="rounded-md border border-[var(--border-subtle)] px-3 py-2">
                      <span className="text-[11px] text-[var(--text-muted)]">
                        Confidence / Uncertainty
                      </span>
                      <p className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-[var(--text-primary)]">
                        {confidencePct}% conf.{' '}
                        <span className="text-[11px] font-normal text-[var(--text-muted)]">
                          (±{uncertaintyPct}% uncertainty)
                        </span>
                      </p>
                    </div>
                    <div className="rounded-md border border-[var(--border-subtle)] px-3 py-2">
                      <span className="text-[11px] text-[var(--text-muted)]">
                        Conclusion
                      </span>
                      <p className="mt-0.5 text-xs font-medium text-[var(--text-primary)]">
                        {exp.status === 'concluded' && winningArm
                          ? `Winner: ${winningArm.label}`
                          : canDeclareWinner
                            ? 'Threshold met — ready to conclude'
                            : 'Inconclusive — collecting samples'}
                      </p>
                    </div>
                  </div>

                  {/* Candidate Variants (Arms) */}
                  <div className="space-y-2">
                    <h4 className="text-xs font-semibold text-[var(--text-secondary)]">
                      Candidate Variants ({exp.arms.length} arms)
                    </h4>
                    <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                      {exp.arms.map((arm) => {
                        const share =
                          totalSamples > 0
                            ? Math.round((arm.sampleSize / totalSamples) * 100)
                            : 0;
                        const isWinner = exp.winningArmId === arm.id;

                        return (
                          <div
                            key={arm.id}
                            className="flex flex-col justify-between rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3"
                          >
                            <div>
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-semibold text-[var(--text-primary)]">
                                  {arm.label}
                                </span>
                                <div className="flex items-center gap-1.5">
                                  {isWinner && (
                                    <Badge variant="success" dot>
                                      Winner
                                    </Badge>
                                  )}
                                  <span className="font-mono text-[11px] tabular-nums text-[var(--text-muted)]">
                                    {arm.sampleSize.toLocaleString()} ({share}%)
                                  </span>
                                </div>
                              </div>
                              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                                {arm.description}
                              </p>
                            </div>

                            {exp.status === 'running' && (
                              <div className="mt-3 flex items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-2">
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() =>
                                    void handleRecordSampleObservation(exp, arm.id)
                                  }
                                >
                                  +250 Sample Obs.
                                </Button>
                                {canDeclareWinner && (
                                  <Button
                                    variant="secondary"
                                    size="sm"
                                    onClick={() => void handleConclude(exp, arm.id)}
                                  >
                                    Declare Winner
                                  </Button>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Insufficient Data Guard Notice */}
                  {exp.status === 'running' && !canDeclareWinner && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[var(--status-warning)]/30 bg-[var(--status-warning)]/5 px-3 py-2">
                      <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-[var(--status-warning)]" />
                        <span>
                          Guard active: Cannot declare{' '}
                          <strong className="text-[var(--text-primary)]">
                            {leadingArm?.label ?? 'leader'}
                          </strong>{' '}
                          as winner yet (
                          {!meetsSampleGuard &&
                            `need ${(MIN_SAMPLE_SIZE_GUARD - totalSamples).toLocaleString()} more samples`}
                          {!meetsSampleGuard && !meetsConfGuard && '; '}
                          {!meetsConfGuard &&
                            `confidence ${confidencePct}% < ${Math.round(MIN_CONFIDENCE_GUARD * 100)}%`}
                          ).
                        </span>
                      </div>
                      <Button variant="secondary" size="sm" disabled>
                        Winner Locked
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Create Experiment Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create Experiment"
        description="Define a falsifiable hypothesis, variable under test, and candidate variants."
        size="lg"
      >
        <form onSubmit={handleCreateExperiment} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Select
              label="Repository"
              required
              value={expRepoId}
              onChange={(e) => setExpRepoId(e.target.value)}
              options={repositories.map((r) => ({ value: r.id, label: r.fullName }))}
            />
            <Select
              label="Campaign"
              required
              value={expCampaignId}
              onChange={(e) => setExpCampaignId(e.target.value)}
              options={campaigns.map((c) => ({ value: c.id, label: c.name }))}
            />
          </div>

          <Input
            label="Experiment Name"
            required
            value={expName}
            onChange={(e) => setExpName(e.target.value)}
            placeholder="e.g. Architecture Diagram vs Code Snippet Card on X"
          />

          <Textarea
            label="Hypothesis"
            required
            rows={2}
            value={expHypothesis}
            onChange={(e) => setExpHypothesis(e.target.value)}
            placeholder="e.g. Showing a clean architecture diagram increases CTR by >= 15% over raw code screenshots."
          />

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Select
              label="Variable Tested"
              required
              value={expVariable}
              onChange={(e) =>
                setExpVariable(e.target.value as Experiment['variableTested'])
              }
              options={VARIABLE_OPTIONS}
            />
            <Select
              label="Primary Metric"
              required
              value={expMetric}
              onChange={(e) =>
                setExpMetric(e.target.value as Experiment['primaryMetric'])
              }
              options={METRIC_OPTIONS}
            />
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[var(--text-primary)]">
                Candidate Variants (Arms)
              </span>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                icon={<Plus className="h-3.5 w-3.5" />}
                onClick={handleAddArm}
              >
                Add Variant
              </Button>
            </div>

            {draftArms.map((arm, idx) => (
              <div
                key={idx}
                className="grid grid-cols-1 gap-2 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/40 p-3 sm:grid-cols-12"
              >
                <div className="sm:col-span-4">
                  <Input
                    label={`Arm ${idx + 1} Label`}
                    required
                    value={arm.label}
                    onChange={(e) => handleArmChange(idx, 'label', e.target.value)}
                  />
                </div>
                <div className="sm:col-span-7">
                  <Input
                    label="Description"
                    required
                    value={arm.description}
                    onChange={(e) => handleArmChange(idx, 'description', e.target.value)}
                    placeholder="What makes this variant distinct?"
                  />
                </div>
                <div className="flex items-end justify-end sm:col-span-1">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={draftArms.length <= 2}
                    onClick={() => handleRemoveArm(idx)}
                    aria-label="Remove arm"
                    icon={<Trash2 className="h-3.5 w-3.5" />}
                  />
                </div>
              </div>
            ))}
          </div>

          {formError && (
            <p className="text-xs text-[var(--status-danger)]" role="alert">
              {formError}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 border-t border-[var(--border-subtle)] pt-3">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setCreateOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={creating}>
              Launch Experiment
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
