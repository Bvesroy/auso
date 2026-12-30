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
  ExperimentResult,
  ExperimentStatus,
  MetricProvenance,
  Repository,
} from '@/types/domain';

const MIN_SAMPLE_SIZE_GUARD = 1000;
const MIN_ARM_SAMPLES = 100;
const MIN_CONFIDENCE_GUARD = 0.95;
const MAX_P_VALUE_GUARD = 0.05;
const MIN_POWER_GUARD = 0.8;

const SEED_ARM_CONVERSIONS: Record<string, number> = {
  'arm-exp1-a': 386,
  'arm-exp1-b': 854,
  'arm-exp2-a': 580,
  'arm-exp2-b': 355,
  'arm-exp3-a': 3,
  'arm-exp3-b': 3,
};

function normalCdf(x: number): number {
  const sign = x < 0 ? -1 : 1;
  const absX = Math.abs(x) / Math.SQRT2;
  const t = 1 / (1 + 0.3275911 * absX);
  const y =
    1 -
    (((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t +
      0.254829592) *
      t) *
      Math.exp(-absX * absX);
  return 0.5 * (1 + sign * y);
}

interface ArmStat {
  armId: string;
  sampleSize: number;
  conversions: number;
  conversionRatePct: number;
  ci95ArmLowPct: number;
  ci95ArmHighPct: number;
}

interface ExperimentStats {
  totalSamples: number;
  armStats: Map<string, ArmStat>;
  effectSizePp: number;
  effectSizeRelPct: number;
  ci95DiffLowPp: number;
  ci95DiffHighPp: number;
  pValue: number;
  power: number;
  mdePp: number | null;
  inconclusiveReason: string | null;
  canDeclareWinner: boolean;
  provenance: MetricProvenance;
}

function evaluateExperimentStats(
  exp: Experiment,
  recordedByArm: Record<string, { impressions: number; clicks: number }>,
): ExperimentStats {
  let hasRecordedObs = false;
  const armList: ArmStat[] = exp.arms.map((arm) => {
    const rec = recordedByArm[arm.id];
    if (rec && rec.impressions > 0) hasRecordedObs = true;
    const baseConv = SEED_ARM_CONVERSIONS[arm.id] ?? 0;
    const conversions = Math.min(arm.sampleSize, baseConv + (rec?.clicks ?? 0));
    const n = arm.sampleSize;
    const p = n > 0 ? conversions / n : 0;
    const se = n > 0 ? Math.sqrt((p * (1 - p)) / n) : 0;
    return {
      armId: arm.id,
      sampleSize: n,
      conversions,
      conversionRatePct: p * 100,
      ci95ArmLowPct: Math.max(0, (p - 1.96 * se) * 100),
      ci95ArmHighPct: Math.min(100, (p + 1.96 * se) * 100),
    };
  });

  const armStats = new Map(armList.map((a) => [a.armId, a]));
  const totalSamples = armList.reduce((s, a) => s + a.sampleSize, 0);
  const minArmSamples = armList.length > 0 ? Math.min(...armList.map((a) => a.sampleSize)) : 0;

  const ctrl = armList[0];
  const challengers = armList.slice(1);
  const bestChallenger =
    challengers.sort((a, b) => b.conversionRatePct - a.conversionRatePct)[0] ?? ctrl;

  const n1 = ctrl?.sampleSize ?? 0;
  const k1 = ctrl?.conversions ?? 0;
  const n2 = bestChallenger?.sampleSize ?? 0;
  const k2 = bestChallenger?.conversions ?? 0;

  const p1 = n1 > 0 ? k1 / n1 : 0;
  const p2 = n2 > 0 ? k2 / n2 : 0;
  const diff = p2 - p1;
  const effectSizePp = diff * 100;
  const effectSizeRelPct = p1 > 0 ? (diff / p1) * 100 : 0;

  const seDiff =
    n1 > 0 && n2 > 0 ? Math.sqrt((p1 * (1 - p1)) / n1 + (p2 * (1 - p2)) / n2) : 0;
  const ci95DiffLowPp = (diff - 1.96 * seDiff) * 100;
  const ci95DiffHighPp = (diff + 1.96 * seDiff) * 100;

  const pPooled = n1 + n2 > 0 ? (k1 + k2) / (n1 + n2) : 0;
  const sePool =
    n1 > 0 && n2 > 0
      ? Math.sqrt(pPooled * (1 - pPooled) * (1 / n1 + 1 / n2))
      : 0;
  const z = sePool > 0 ? diff / sePool : 0;
  const pValue = sePool > 0 ? Math.min(1, Math.max(0, 2 * (1 - normalCdf(Math.abs(z))))) : 1;

  const seMde =
    n1 > 0 && n2 > 0 && p1 > 0
      ? Math.sqrt(p1 * (1 - p1) * (1 / n1 + 1 / n2))
      : 0;
  const mdePp = seMde > 0 ? (1.96 + 0.8416) * seMde * 100 : null;

  const power =
    seDiff > 0
      ? Math.min(
          1,
          Math.max(
            0,
            1 -
              normalCdf(1.96 - Math.abs(diff) / seDiff) +
              normalCdf(-1.96 - Math.abs(diff) / seDiff),
          ),
        )
      : 0;

  const reasons: string[] = [];
  if (totalSamples === 0) {
    reasons.push('No observations recorded yet (0 samples)');
  } else {
    if (totalSamples < MIN_SAMPLE_SIZE_GUARD) {
      reasons.push(
        `Total sample size ${totalSamples.toLocaleString()} < ${MIN_SAMPLE_SIZE_GUARD.toLocaleString()} minimum`,
      );
    }
    if (minArmSamples < MIN_ARM_SAMPLES) {
      reasons.push(`Arm sample size ${minArmSamples} < ${MIN_ARM_SAMPLES} minimum`);
    }
    if (pValue >= MAX_P_VALUE_GUARD) {
      reasons.push(`p-value ${pValue.toFixed(4)} >= ${MAX_P_VALUE_GUARD}`);
    }
    if (exp.confidenceLevel < MIN_CONFIDENCE_GUARD) {
      reasons.push(
        `Confidence ${Math.round(exp.confidenceLevel * 100)}% < ${Math.round(MIN_CONFIDENCE_GUARD * 100)}%`,
      );
    }
    if (power < MIN_POWER_GUARD) {
      reasons.push(`Power ${Math.round(power * 100)}% < ${Math.round(MIN_POWER_GUARD * 100)}%`);
    }
  }

  const isConcludedWinner = exp.status === 'concluded' && Boolean(exp.winningArmId);
  const inconclusiveReason = isConcludedWinner
    ? null
    : reasons.length > 0
      ? reasons.join('; ')
      : null;

  const canDeclareWinner =
    exp.status === 'running' &&
    totalSamples >= MIN_SAMPLE_SIZE_GUARD &&
    minArmSamples >= MIN_ARM_SAMPLES &&
    pValue < MAX_P_VALUE_GUARD &&
    exp.confidenceLevel >= MIN_CONFIDENCE_GUARD &&
    power >= MIN_POWER_GUARD;

  return {
    totalSamples,
    armStats,
    effectSizePp,
    effectSizeRelPct,
    ci95DiffLowPp,
    ci95DiffHighPp,
    pValue,
    power,
    mdePp,
    inconclusiveReason,
    canDeclareWinner,
    provenance: hasRecordedObs ? 'estimated' : 'demo',
  };
}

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
  const [error, setError] = useState<string | null>(null);
  const [experiments, setExperiments] = useState<Experiment[]>([]);
  const [repositories, setRepositories] = useState<Repository[]>([]);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [recordedByArm, setRecordedByArm] = useState<
    Record<string, { impressions: number; clicks: number }>
  >({});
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
    setError(null);
    try {
      const [expRes, repoRes, campRes] = await Promise.all([
        services.experiments.list(),
        services.repositories.list(),
        services.campaigns.list(),
      ]);
      if (expRes.error) {
        setError(expRes.error);
      } else {
        setExperiments(expRes.data);
      }
      if (!repoRes.error) setRepositories(repoRes.data);
      if (!campRes.error) setCampaigns(campRes.data);

      if (repoRes.data.length > 0 && !expRepoId) {
        setExpRepoId(repoRes.data[0].id);
      }
      if (campRes.data.length > 0 && !expCampaignId) {
        setExpCampaignId(campRes.data[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load experiments');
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
    setError(null);
    try {
      const res: { data: ExperimentResult; error?: string } =
        await services.experiments.recordObservation({
          experimentId: exp.id,
          armId,
          impressions: 250,
          engagements: 18,
          clicks: 9,
        });
      if (res.error) {
        setError(res.error);
        return;
      }
      setRecordedByArm((prev) => {
        const cur = prev[armId] ?? { impressions: 0, clicks: 0 };
        return {
          ...prev,
          [armId]: {
            impressions: cur.impressions + res.data.impressions,
            clicks: cur.clicks + res.data.clicks,
          },
        };
      });
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to record observation');
    }
  };

  const handleConclude = async (exp: Experiment, winningArmId: string) => {
    const evalStats = evaluateExperimentStats(exp, recordedByArm);
    if (!evalStats.canDeclareWinner) {
      setError(
        `Cannot declare winner for "${exp.name}": ${evalStats.inconclusiveReason ?? 'Insufficient statistical evidence'}.`,
      );
      return;
    }
    setError(null);
    try {
      const res = await services.experiments.concludeExperiment({
        experimentId: exp.id,
        winningArmId,
      });
      if (res.error) {
        setError(res.error);
        return;
      }
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to conclude experiment');
    }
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

      <Tabs
        tabs={[
          { id: 'all', label: 'All Experiments', count: experiments.length },
          {
            id: 'running',
            label: 'Running',
            count: experiments.filter((e) => e.status === 'running').length,
          },
          {
            id: 'paused',
            label: 'Paused',
            count: experiments.filter((e) => e.status === 'paused').length,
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
            const evalStats = evaluateExperimentStats(exp, recordedByArm);
            const totalSamples = evalStats.totalSamples;
            const confidencePct = Math.round(exp.confidenceLevel * 100);
            const canDeclareWinner = evalStats.canDeclareWinner;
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
                      <ProvenanceBadge provenance={evalStats.provenance} />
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

                  {/* Real Statistical Evaluation Fields */}
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                    <div className="rounded-md border border-[var(--border-subtle)] px-3 py-2">
                      <span className="text-[11px] text-[var(--text-muted)]">
                        Sample Size
                      </span>
                      <p className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-[var(--text-primary)]">
                        {totalSamples.toLocaleString()}
                        <span className="block text-[10px] font-normal text-[var(--text-muted)]">
                          min {MIN_SAMPLE_SIZE_GUARD.toLocaleString()}
                        </span>
                      </p>
                    </div>
                    <div className="rounded-md border border-[var(--border-subtle)] px-3 py-2">
                      <span className="text-[11px] text-[var(--text-muted)]">
                        Effect Size (Δ)
                      </span>
                      <p className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-[var(--text-primary)]">
                        {evalStats.effectSizePp >= 0 ? '+' : ''}
                        {evalStats.effectSizePp.toFixed(2)} pp
                        <span className="block text-[10px] font-normal text-[var(--text-muted)]">
                          {evalStats.effectSizeRelPct >= 0 ? '+' : ''}
                          {evalStats.effectSizeRelPct.toFixed(1)}% rel.
                        </span>
                      </p>
                    </div>
                    <div className="rounded-md border border-[var(--border-subtle)] px-3 py-2">
                      <span className="text-[11px] text-[var(--text-muted)]">
                        95% Conf. Interval
                      </span>
                      <p className="mt-0.5 font-mono text-xs font-semibold tabular-nums text-[var(--text-primary)]">
                        [{evalStats.ci95DiffLowPp >= 0 ? '+' : ''}
                        {evalStats.ci95DiffLowPp.toFixed(2)},{' '}
                        {evalStats.ci95DiffHighPp >= 0 ? '+' : ''}
                        {evalStats.ci95DiffHighPp.toFixed(2)}] pp
                      </p>
                    </div>
                    <div className="rounded-md border border-[var(--border-subtle)] px-3 py-2">
                      <span className="text-[11px] text-[var(--text-muted)]">
                        p-value
                      </span>
                      <p className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-[var(--text-primary)]">
                        {evalStats.pValue < 0.0001
                          ? '< 0.0001'
                          : evalStats.pValue.toFixed(4)}
                        <span className="block text-[10px] font-normal text-[var(--text-muted)]">
                          α = {MAX_P_VALUE_GUARD} ({confidencePct}% conf.)
                        </span>
                      </p>
                    </div>
                    <div className="rounded-md border border-[var(--border-subtle)] px-3 py-2">
                      <span className="text-[11px] text-[var(--text-muted)]">
                        Statistical Power
                      </span>
                      <p className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-[var(--text-primary)]">
                        {Math.round(evalStats.power * 100)}%
                        <span className="block text-[10px] font-normal text-[var(--text-muted)]">
                          target ≥ {Math.round(MIN_POWER_GUARD * 100)}%
                        </span>
                      </p>
                    </div>
                    <div className="rounded-md border border-[var(--border-subtle)] px-3 py-2">
                      <span className="text-[11px] text-[var(--text-muted)]">
                        MDE (80% power)
                      </span>
                      <p className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-[var(--text-primary)]">
                        {evalStats.mdePp !== null ? `±${evalStats.mdePp.toFixed(2)} pp` : 'N/A'}
                        <span className="block text-[10px] font-normal text-[var(--text-muted)]">
                          {exp.status === 'concluded' && winningArm
                            ? `Winner: ${winningArm.label}`
                            : canDeclareWinner
                              ? 'Ready to conclude'
                              : 'Inconclusive'}
                        </span>
                      </p>
                    </div>
                  </div>

                  {/* Inconclusive Reason */}
                  {evalStats.inconclusiveReason && (
                    <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/50 px-3 py-2 text-xs text-[var(--text-secondary)]">
                      <span className="font-semibold text-[var(--text-primary)]">
                        Inconclusive Reason:
                      </span>{' '}
                      {evalStats.inconclusiveReason}
                    </div>
                  )}

                  {/* Candidate Variants (Arms) */}
                  <div className="space-y-2">
                    <h4 className="text-xs font-semibold text-[var(--text-secondary)]">
                      Candidate Variants ({exp.arms.length} arms)
                    </h4>
                    <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                      {exp.arms.map((arm) => {
                        const armStat = evalStats.armStats.get(arm.id);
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
                              {armStat && (
                                <div className="mt-2 flex flex-wrap items-center gap-3 font-mono text-[11px] text-[var(--text-muted)]">
                                  <span>
                                    Conv. Rate:{' '}
                                    <strong className="text-[var(--text-primary)]">
                                      {armStat.conversionRatePct.toFixed(2)}%
                                    </strong>
                                  </span>
                                  <span>
                                    95% CI: [{armStat.ci95ArmLowPct.toFixed(2)}%,{' '}
                                    {armStat.ci95ArmHighPct.toFixed(2)}%]
                                  </span>
                                  <span>Conv.: {armStat.conversions.toLocaleString()}</span>
                                </div>
                              )}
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
                                {canDeclareWinner ? (
                                  <Button
                                    variant="secondary"
                                    size="sm"
                                    onClick={() => void handleConclude(exp, arm.id)}
                                  >
                                    Declare Winner
                                  </Button>
                                ) : (
                                  <Button variant="secondary" size="sm" disabled>
                                    Winner Locked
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
                  {exp.status !== 'concluded' && !canDeclareWinner && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[var(--status-warning)]/30 bg-[var(--status-warning)]/5 px-3 py-2">
                      <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-[var(--status-warning)]" />
                        <span>
                          Guard active: Cannot declare{' '}
                          <strong className="text-[var(--text-primary)]">
                            {leadingArm?.label ?? 'leader'}
                          </strong>{' '}
                          as winner ({evalStats.inconclusiveReason}).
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
