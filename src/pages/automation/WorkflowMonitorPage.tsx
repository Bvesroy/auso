import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Bot,
  CheckCircle2,
  Clock,
  GitBranch,
  Play,
  RefreshCw,
  RotateCcw,
  Search,
  Workflow,
  XCircle,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Drawer,
  EmptyState,
  Input,
  MetricCard,
  PageHeader,
  ProvenanceBadge,
  Select,
  StatusPill,
} from '@/components/ui';
import { useServices } from '@/context/ServicesContext';
import type {
  Agent,
  AgentRole,
  AgentTask,
  Campaign,
  Repository,
  WorkflowExecution,
  WorkflowStatus,
  WorkflowStepRecord,
} from '@/types/domain';

function formatDuration(startIso: string | null, endIso: string | null): string {
  if (!startIso) return '—';
  const start = new Date(startIso).getTime();
  const end = endIso ? new Date(endIso).getTime() : NaN;
  if (Number.isNaN(start) || Number.isNaN(end)) return 'In progress';
  const diffSec = Math.max(0, Math.round((end - start) / 1000));
  if (diffSec < 60) return `${diffSec}s`;
  const mins = Math.floor(diffSec / 60);
  const secs = diffSec % 60;
  if (mins < 60) return secs > 0 ? `${mins}m ${secs}s` : `${mins}m`;
  const hours = Math.floor(mins / 60);
  const remMins = mins % 60;
  if (hours < 24) return remMins > 0 ? `${hours}h ${remMins}m` : `${hours}h`;
  const days = Math.floor(hours / 24);
  return `${days}d ${hours % 24}h`;
}

function formatTimestamp(iso: string | null): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

function formatTriggerLabel(trigger: WorkflowExecution['triggerType']): string {
  switch (trigger) {
    case 'github_event':
      return 'GitHub Event';
    case 'scheduled_cadence':
      return 'Scheduled Cadence';
    case 'community_signal':
      return 'Community Signal';
    case 'manual':
      return 'Manual Trigger';
  }
}

function extractRetryInfo(
  wf: WorkflowExecution,
  linkedTasks: AgentTask[],
): { count: number; label: string } {
  for (const step of wf.steps) {
    const match = step.summary?.match(/retry\s+(\d+)\/(\d+)/i);
    if (match) {
      return { count: Number(match[1]), label: `${match[1]}/${match[2]} retries` };
    }
  }
  for (const task of linkedTasks) {
    const match = task.errorMessage?.match(/retry\s+(\d+)\/(\d+)/i);
    if (match) {
      return { count: Number(match[1]), label: `${match[1]}/${match[2]} retries` };
    }
  }
  return { count: 0, label: '0 retries' };
}

function StepStatusIcon({ status }: { status: WorkflowStatus }) {
  switch (status) {
    case 'completed':
      return <CheckCircle2 className="h-4 w-4 text-[var(--status-success)] shrink-0" />;
    case 'running':
      return <Play className="h-4 w-4 text-[var(--status-info)] shrink-0" />;
    case 'failed':
      return <XCircle className="h-4 w-4 text-[var(--status-danger)] shrink-0" />;
    case 'paused':
      return <Clock className="h-4 w-4 text-[var(--status-warning)] shrink-0" />;
    default:
      return <Clock className="h-4 w-4 text-[var(--text-muted)] shrink-0" />;
  }
}

export function WorkflowMonitorPage() {
  const services = useServices();

  const [executions, setExecutions] = useState<WorkflowExecution[]>([]);
  const [agents, setAgents] = useState<Agent[]>([]);
  const [tasks, setTasks] = useState<AgentTask[]>([]);
  const [repositories, setRepositories] = useState<Repository[]>([]);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | WorkflowStatus>('all');
  const [triggerFilter, setTriggerFilter] = useState<'all' | WorkflowExecution['triggerType']>('all');
  const [selectedExecutionId, setSelectedExecutionId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [wfRes, agentsRes, tasksRes, reposRes, campaignsRes] = await Promise.all([
        services.workflows.listExecutions(),
        services.agents.listAgents(),
        services.agents.listTasks(),
        services.repositories.list(),
        services.campaigns.list(),
      ]);
      setExecutions(wfRes.data);
      setAgents(agentsRes.data);
      setTasks(tasksRes.data);
      setRepositories(reposRes.data);
      setCampaigns(campaignsRes.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load workflow executions.');
    } finally {
      setLoading(false);
    }
  }, [services]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const agentByRole = useMemo(() => {
    const map = new Map<AgentRole, Agent>();
    for (const agent of agents) {
      map.set(agent.role, agent);
    }
    return map;
  }, [agents]);

  const repoById = useMemo(() => {
    const map = new Map<string, Repository>();
    for (const repo of repositories) {
      map.set(repo.id, repo);
    }
    return map;
  }, [repositories]);

  const campaignById = useMemo(() => {
    const map = new Map<string, Campaign>();
    for (const camp of campaigns) {
      map.set(camp.id, camp);
    }
    return map;
  }, [campaigns]);

  const tasksByWorkflow = useMemo(() => {
    const map = new Map<string, AgentTask[]>();
    for (const task of tasks) {
      if (!task.workflowExecutionId) continue;
      const list = map.get(task.workflowExecutionId) ?? [];
      list.push(task);
      map.set(task.workflowExecutionId, list);
    }
    return map;
  }, [tasks]);

  const filteredExecutions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return executions.filter((wf) => {
      if (statusFilter !== 'all' && wf.status !== statusFilter) return false;
      if (triggerFilter !== 'all' && wf.triggerType !== triggerFilter) return false;
      if (!q) return true;
      const repoName = wf.repositoryId ? repoById.get(wf.repositoryId)?.fullName ?? '' : '';
      const campName = wf.campaignId ? campaignById.get(wf.campaignId)?.name ?? '' : '';
      return (
        wf.name.toLowerCase().includes(q) ||
        wf.id.toLowerCase().includes(q) ||
        repoName.toLowerCase().includes(q) ||
        campName.toLowerCase().includes(q)
      );
    });
  }, [executions, statusFilter, triggerFilter, searchQuery, repoById, campaignById]);

  const metrics = useMemo(() => {
    const total = executions.length;
    const running = executions.filter((w) => w.status === 'running').length;
    const completed = executions.filter((w) => w.status === 'completed').length;
    const failed = executions.filter((w) => w.status === 'failed').length;
    return { total, running, completed, failed };
  }, [executions]);

  const selectedExecution = useMemo(
    () => executions.find((w) => w.id === selectedExecutionId) ?? null,
    [executions, selectedExecutionId],
  );

  const getActiveStep = (wf: WorkflowExecution): WorkflowStepRecord | null => {
    if (wf.steps.length === 0) return null;
    return (
      wf.steps.find((s) => s.status === 'running' || s.status === 'failed') ??
      wf.steps[Math.min(wf.currentStepIndex, wf.steps.length - 1)] ??
      null
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Workflow Monitor"
        description="Inspect multi-stage autonomous pipeline runs, active agent handoffs, durations, retries, and failure diagnostics."
        badge={<ProvenanceBadge provenance="demo" />}
        actions={
          <Button
            variant="secondary"
            size="sm"
            icon={<RefreshCw className="h-3.5 w-3.5" />}
            onClick={() => void loadData()}
            loading={loading}
          >
            Refresh Pipelines
          </Button>
        }
      />

      {/* Pipeline KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          label="Tracked Pipelines"
          value={metrics.total}
          subtitle="Multi-agent workflow runs"
          provenance="demo"
          icon={<Workflow className="h-4 w-4" />}
        />
        <MetricCard
          label="Running Now"
          value={metrics.running}
          subtitle="Active multi-step pipelines"
          provenance="demo"
          icon={<Play className="h-4 w-4" />}
        />
        <MetricCard
          label="Completed"
          value={metrics.completed}
          subtitle="Finished all gates cleanly"
          provenance="demo"
          icon={<CheckCircle2 className="h-4 w-4" />}
        />
        <MetricCard
          label="Failed / Blocked"
          value={metrics.failed}
          subtitle="Requires retry or intervention"
          provenance="demo"
          icon={<AlertTriangle className="h-4 w-4" />}
        />
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 max-w-md">
            <Search
              className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]"
              aria-hidden="true"
            />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search workflow, repository, or campaign..."
              className="pl-8"
              aria-label="Search workflows"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Select
              aria-label="Filter by workflow status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | WorkflowStatus)}
              options={[
                { value: 'all', label: 'All Statuses' },
                { value: 'running', label: 'Running' },
                { value: 'completed', label: 'Completed' },
                { value: 'failed', label: 'Failed' },
                { value: 'paused', label: 'Paused' },
                { value: 'pending', label: 'Pending' },
                { value: 'cancelled', label: 'Cancelled' },
              ]}
            />
            <Select
              aria-label="Filter by trigger type"
              value={triggerFilter}
              onChange={(e) =>
                setTriggerFilter(e.target.value as 'all' | WorkflowExecution['triggerType'])
              }
              options={[
                { value: 'all', label: 'All Triggers' },
                { value: 'github_event', label: 'GitHub Event' },
                { value: 'scheduled_cadence', label: 'Scheduled Cadence' },
                { value: 'community_signal', label: 'Community Signal' },
                { value: 'manual', label: 'Manual Trigger' },
              ]}
            />
          </div>
        </CardContent>
      </Card>

      {error && (
        <Card className="border-[var(--status-danger)]/40 bg-[var(--status-danger)]/5">
          <CardContent className="flex items-center gap-2.5 py-3 text-xs text-[var(--status-danger)]">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </CardContent>
        </Card>
      )}

      {/* Visual Pipeline Execution Cards */}
      {!loading && filteredExecutions.length === 0 ? (
        <EmptyState
          icon={<Workflow className="h-5 w-5" />}
          title="No workflow runs match your filters"
          description="Clear the status or trigger filter to view all autonomous pipeline executions."
          action={
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setSearchQuery('');
                setStatusFilter('all');
                setTriggerFilter('all');
              }}
            >
              Reset Filters
            </Button>
          }
        />
      ) : (
        <div className="space-y-4">
          {filteredExecutions.map((wf) => {
            const linkedTasks = tasksByWorkflow.get(wf.id) ?? [];
            const activeStep = getActiveStep(wf);
            const activeAgent = activeStep ? agentByRole.get(activeStep.agentRole) : undefined;
            const repo = wf.repositoryId ? repoById.get(wf.repositoryId) : undefined;
            const campaign = wf.campaignId ? campaignById.get(wf.campaignId) : undefined;
            const retryInfo = extractRetryInfo(wf, linkedTasks);
            const totalDuration = formatDuration(wf.startedAt, wf.completedAt ?? wf.updatedAt);
            const failedSteps = wf.steps.filter((s) => s.status === 'failed');
            const failedTasks = linkedTasks.filter((t) => t.status === 'failed');
            const completedCount = wf.steps.filter((s) => s.status === 'completed').length;

            return (
              <Card
                key={wf.id}
                className={
                  wf.status === 'failed'
                    ? 'border-[var(--status-danger)]/40'
                    : 'hover:border-[var(--border-strong)] transition-colors'
                }
              >
                <CardHeader className="gap-3">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <CardTitle>{wf.name}</CardTitle>
                        <StatusPill status={wf.status} />
                        <Badge variant="neutral">{formatTriggerLabel(wf.triggerType)}</Badge>
                        <Badge variant="neutral" className="font-mono text-[10px]">
                          {wf.id}
                        </Badge>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[var(--text-secondary)]">
                        {repo && (
                          <span className="flex items-center gap-1">
                            <GitBranch className="h-3 w-3 text-[var(--text-muted)]" />
                            <span className="font-mono">{repo.fullName}</span>
                          </span>
                        )}
                        {campaign && (
                          <span>
                            Campaign: <strong className="text-[var(--text-primary)]">{campaign.name}</strong>
                          </span>
                        )}
                        <span className="flex items-center gap-1">
                          <Bot className="h-3 w-3 text-[var(--accent-primary)]" />
                          Active Agent:{' '}
                          <strong className="text-[var(--text-primary)]">
                            {activeAgent?.displayName ?? activeStep?.agentRole ?? 'Unassigned'}
                          </strong>
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0 flex-wrap">
                      <div className="flex items-center gap-3 text-[11px] text-[var(--text-secondary)] font-mono">
                        <span className="flex items-center gap-1" title="Elapsed pipeline duration">
                          <Clock className="h-3 w-3 text-[var(--text-muted)]" />
                          {totalDuration}
                        </span>
                        <span
                          className={
                            retryInfo.count > 0
                              ? 'flex items-center gap-1 text-[var(--status-warning)] font-semibold'
                              : 'flex items-center gap-1'
                          }
                        >
                          <RotateCcw className="h-3 w-3" />
                          {retryInfo.label}
                        </span>
                        <span>
                          {completedCount}/{wf.steps.length} stages
                        </span>
                      </div>

                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => setSelectedExecutionId(wf.id)}
                      >
                        Inspect Trace
                      </Button>
                    </div>
                  </div>
                </CardHeader>

                <CardContent className="space-y-4">
                  {/* Visual Pipeline Stages */}
                  <div className="flex flex-col gap-2 lg:flex-row lg:items-stretch lg:gap-1.5 overflow-x-auto pb-1">
                    {wf.steps.map((step, index) => {
                      const stepAgent = agentByRole.get(step.agentRole);
                      const stepDuration = formatDuration(
                        step.startedAt,
                        step.completedAt ?? (step.status === 'running' ? wf.updatedAt : null),
                      );
                      const isFailed = step.status === 'failed';
                      const isRunning = step.status === 'running';

                      return (
                        <div key={step.stepId} className="flex items-center gap-1.5 flex-1 min-w-[180px]">
                          <div
                            className={`flex-1 rounded-md border p-2.5 text-xs transition-colors ${
                              isFailed
                                ? 'border-[var(--status-danger)]/50 bg-[var(--status-danger)]/8'
                                : isRunning
                                  ? 'border-[var(--accent-primary)]/50 bg-[var(--accent-subtle)]'
                                  : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)]/40'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1.5">
                              <span className="font-mono text-[10px] text-[var(--text-muted)]">
                                STAGE {index + 1}
                              </span>
                              <StepStatusIcon status={step.status} />
                            </div>
                            <p className="mt-1 font-medium text-[var(--text-primary)] truncate">
                              {step.name}
                            </p>
                            <div className="mt-1 flex items-center justify-between gap-1 text-[10px] text-[var(--text-secondary)]">
                              <span className="truncate font-mono">
                                {stepAgent?.displayName ?? step.agentRole}
                              </span>
                              <span className="font-mono shrink-0 tabular-nums">
                                {stepDuration}
                              </span>
                            </div>
                            {step.summary && (
                              <p className="mt-1.5 text-[11px] text-[var(--text-secondary)] line-clamp-2 leading-snug">
                                {step.summary}
                              </p>
                            )}
                          </div>

                          {index < wf.steps.length - 1 && (
                            <ArrowRight
                              className="hidden lg:block h-3.5 w-3.5 text-[var(--text-muted)] shrink-0"
                              aria-hidden="true"
                            />
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* Error Details Banner */}
                  {(wf.status === 'failed' || failedSteps.length > 0 || failedTasks.length > 0) && (
                    <div className="rounded-md border border-[var(--status-danger)]/35 bg-[var(--status-danger)]/8 p-3 text-xs space-y-1">
                      <div className="flex items-center gap-1.5 font-semibold text-[var(--status-danger)]">
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                        <span>Pipeline Error Details</span>
                      </div>
                      {failedSteps.map((fs) => (
                        <p key={fs.stepId} className="text-[11px] text-[var(--text-primary)]">
                          <strong className="font-mono">[{fs.name} / {fs.agentRole}]</strong>{' '}
                          {fs.summary ?? 'Stage failed during execution.'}
                        </p>
                      ))}
                      {failedTasks.map((ft) => (
                        <p key={ft.id} className="text-[11px] text-[var(--text-secondary)]">
                          <strong className="font-mono">[Task {ft.id}]</strong>{' '}
                          {ft.errorMessage ?? ft.title}
                        </p>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Workflow Execution Trace Drawer */}
      <Drawer
        open={Boolean(selectedExecution)}
        onClose={() => setSelectedExecutionId(null)}
        title={selectedExecution ? selectedExecution.name : 'Workflow Trace'}
        description={
          selectedExecution
            ? `${formatTriggerLabel(selectedExecution.triggerType)} · Started ${formatTimestamp(selectedExecution.startedAt)}`
            : undefined
        }
        width="xl"
      >
        {selectedExecution && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-md border border-[var(--border-subtle)] p-2.5">
                <span className="text-[11px] text-[var(--text-muted)]">Status</span>
                <div className="mt-1">
                  <StatusPill status={selectedExecution.status} />
                </div>
              </div>
              <div className="rounded-md border border-[var(--border-subtle)] p-2.5">
                <span className="text-[11px] text-[var(--text-muted)]">Duration</span>
                <p className="mt-1 font-mono text-xs font-semibold text-[var(--text-primary)]">
                  {formatDuration(
                    selectedExecution.startedAt,
                    selectedExecution.completedAt ?? selectedExecution.updatedAt,
                  )}
                </p>
              </div>
              <div className="rounded-md border border-[var(--border-subtle)] p-2.5">
                <span className="text-[11px] text-[var(--text-muted)]">Retries</span>
                <p className="mt-1 font-mono text-xs font-semibold text-[var(--text-primary)]">
                  {extractRetryInfo(
                    selectedExecution,
                    tasksByWorkflow.get(selectedExecution.id) ?? [],
                  ).label}
                </p>
              </div>
              <div className="rounded-md border border-[var(--border-subtle)] p-2.5">
                <span className="text-[11px] text-[var(--text-muted)]">Last Updated</span>
                <p className="mt-1 font-mono text-xs font-medium text-[var(--text-primary)]">
                  {formatTimestamp(selectedExecution.updatedAt)}
                </p>
              </div>
            </div>

            {/* Stage-by-Stage Timeline */}
            <div className="space-y-2.5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-primary)]">
                Stage Execution Timeline ({selectedExecution.steps.length})
              </h3>
              <div className="space-y-2">
                {selectedExecution.steps.map((step, idx) => {
                  const agent = agentByRole.get(step.agentRole);
                  return (
                    <div
                      key={step.stepId}
                      className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 text-xs space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[11px] text-[var(--text-muted)]">
                            #{idx + 1}
                          </span>
                          <span className="font-medium text-[var(--text-primary)]">{step.name}</span>
                          <Badge variant="neutral" className="font-mono text-[10px]">
                            {agent?.displayName ?? step.agentRole}
                          </Badge>
                        </div>
                        <StatusPill status={step.status} />
                      </div>
                      {step.summary && (
                        <p className="text-[11px] text-[var(--text-secondary)]">{step.summary}</p>
                      )}
                      <div className="flex items-center gap-4 text-[10px] font-mono text-[var(--text-muted)]">
                        <span>Start: {formatTimestamp(step.startedAt)}</span>
                        <span>End: {formatTimestamp(step.completedAt)}</span>
                        <span>
                          Duration:{' '}
                          {formatDuration(
                            step.startedAt,
                            step.completedAt ??
                              (step.status === 'running' ? selectedExecution.updatedAt : null),
                          )}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Linked Agent Tasks */}
            <div className="space-y-2.5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-primary)]">
                Linked Agent Tasks ({(tasksByWorkflow.get(selectedExecution.id) ?? []).length})
              </h3>
              {(tasksByWorkflow.get(selectedExecution.id) ?? []).length === 0 ? (
                <p className="text-xs text-[var(--text-muted)]">
                  No individual agent tasks linked to this workflow run.
                </p>
              ) : (
                <div className="space-y-2">
                  {(tasksByWorkflow.get(selectedExecution.id) ?? []).map((task) => (
                    <div
                      key={task.id}
                      className="rounded-md border border-[var(--border-subtle)] p-3 text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-[var(--text-primary)]">{task.title}</span>
                        <StatusPill status={task.status} />
                      </div>
                      <p className="text-[11px] text-[var(--text-secondary)]">
                        {task.inputSummary}
                      </p>
                      {task.outputSummary && (
                        <p className="text-[11px] text-[var(--text-primary)]">
                          <strong>Output:</strong> {task.outputSummary}
                        </p>
                      )}
                      {task.errorMessage && (
                        <p className="text-[11px] text-[var(--status-danger)]">
                          <strong>Error:</strong> {task.errorMessage}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
}
