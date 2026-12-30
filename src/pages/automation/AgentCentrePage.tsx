import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Bot,
  CheckCircle2,
  Clock,
  Cpu,
  GitBranch,
  Layers,
  Lock,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Zap,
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
  Tabs,
  Toggle,
} from '@/components/ui';
import { useServices } from '@/context/ServicesContext';
import type {
  Agent,
  AgentPermissions,
  AgentRole,
  AgentStatus,
  AgentTask,
  AgentTaskStatus,
  PublishingPolicy,
  SystemSettings,
  WorkflowExecution,
} from '@/types/domain';

interface ModelRoutingProfile {
  logicalTier: string;
  adapterRoute: string;
  determinism: string;
  tokenBudgetPerRun: string;
  fallbackPolicy: string;
}

const ROLE_ROUTING_PROFILES: Record<AgentRole, ModelRoutingProfile> = {
  central_orchestrator: {
    logicalTier: 'Reasoning / Policy Router',
    adapterRoute: 'llm-adapter://tier-reasoning-primary',
    determinism: 'Low temp (0.1)',
    tokenBudgetPerRun: '16k tokens',
    fallbackPolicy: 'Fail-safe pause & escalate',
  },
  github_research: {
    logicalTier: 'Code & Diff Comprehension',
    adapterRoute: 'llm-adapter://tier-code-analysis',
    determinism: 'Deterministic (0.0)',
    tokenBudgetPerRun: '32k tokens',
    fallbackPolicy: 'Retry 2x -> partial profile',
  },
  audience_research: {
    logicalTier: 'Synthesis & Clustering',
    adapterRoute: 'llm-adapter://tier-reasoning-standard',
    determinism: 'Balanced (0.3)',
    tokenBudgetPerRun: '24k tokens',
    fallbackPolicy: 'Use cached AudienceMemory',
  },
  community_intelligence: {
    logicalTier: 'Signal Triage & Tone',
    adapterRoute: 'llm-adapter://tier-fast-classifier',
    determinism: 'Low temp (0.2)',
    tokenBudgetPerRun: '12k tokens',
    fallbackPolicy: 'Queue for manual review',
  },
  campaign_strategy: {
    logicalTier: 'Planning & Deduplication',
    adapterRoute: 'llm-adapter://tier-reasoning-primary',
    determinism: 'Low temp (0.2)',
    tokenBudgetPerRun: '20k tokens',
    fallbackPolicy: 'Defer to human strategist',
  },
  creative_director: {
    logicalTier: 'Creative Brief & Critique',
    adapterRoute: 'llm-adapter://tier-multimodal-critic',
    determinism: 'Balanced (0.4)',
    tokenBudgetPerRun: '18k tokens',
    fallbackPolicy: 'Hold brief in draft',
  },
  stitch_design: {
    logicalTier: 'Visual Synthesis Adapter',
    adapterRoute: 'stitch-adapter://design-pipeline',
    determinism: 'Seeded / Revisioned',
    tokenBudgetPerRun: '4 renders / batch',
    fallbackPolicy: 'SVG fallback renderer',
  },
  content_writing: {
    logicalTier: 'Technical Copy Generation',
    adapterRoute: 'llm-adapter://tier-editorial-writer',
    determinism: 'Balanced (0.45)',
    tokenBudgetPerRun: '16k tokens',
    fallbackPolicy: 'Route to backup provider',
  },
  editor_critic: {
    logicalTier: 'Anti-Hype & Clarity Critic',
    adapterRoute: 'llm-adapter://tier-reasoning-primary',
    determinism: 'Low temp (0.15)',
    tokenBudgetPerRun: '12k tokens',
    fallbackPolicy: 'Block auto-approval',
  },
  fact_checking: {
    logicalTier: 'Grounding & Claim Verifier',
    adapterRoute: 'llm-adapter://tier-verification-strict',
    determinism: 'Deterministic (0.0)',
    tokenBudgetPerRun: '24k tokens',
    fallbackPolicy: 'Hard block publish gate',
  },
  platform_specialist: {
    logicalTier: 'Format & Constraint Adapter',
    adapterRoute: 'llm-adapter://tier-fast-structured',
    determinism: 'Low temp (0.1)',
    tokenBudgetPerRun: '8k tokens',
    fallbackPolicy: 'Rule-based formatter',
  },
  publishing: {
    logicalTier: 'Deterministic Dispatcher',
    adapterRoute: 'runtime://publisher-worker',
    determinism: 'Strict / Non-LLM',
    tokenBudgetPerRun: 'API quota-capped',
    fallbackPolicy: 'Exponential backoff (max 3)',
  },
  analytics: {
    logicalTier: 'Metric & Provenance Engine',
    adapterRoute: 'runtime://analytics-aggregator',
    determinism: 'Strict / Non-LLM',
    tokenBudgetPerRun: 'Query-bounded',
    fallbackPolicy: 'Mark provenance unavailable',
  },
  experimentation: {
    logicalTier: 'Statistical Significance',
    adapterRoute: 'llm-adapter://tier-analytical',
    determinism: 'Deterministic (0.0)',
    tokenBudgetPerRun: '12k tokens',
    fallbackPolicy: 'Extend observation window',
  },
  learning: {
    logicalTier: 'Memory Distillation',
    adapterRoute: 'llm-adapter://tier-reasoning-primary',
    determinism: 'Low temp (0.15)',
    tokenBudgetPerRun: '24k tokens',
    fallbackPolicy: 'Keep record as candidate',
  },
};

function formatRoleLabel(role: AgentRole): string {
  return role
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function formatTimestamp(iso: string | null): string {
  if (!iso) return 'Never';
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

function estimateFailedCount(tasksCompleted: number, successRate: number): number {
  if (successRate >= 100 || tasksCompleted === 0) return 0;
  const totalEstimated = tasksCompleted / (successRate / 100);
  return Math.max(0, Math.round(totalEstimated - tasksCompleted));
}

function estimateResourceUnits(agent: Agent): string {
  const baseCredits = Math.round((agent.avgLatencyMs / 1000) * 14 + agent.tasksCompleted * 0.4);
  return `${baseCredits} CU/24h`;
}

type QueueTab = 'all' | 'active' | 'pending' | 'completed' | 'failed';

function matchesQueueTab(status: AgentTaskStatus, tab: QueueTab): boolean {
  if (tab === 'all') return true;
  if (tab === 'active') return status === 'in_progress' || status === 'awaiting_review';
  if (tab === 'pending') return status === 'queued';
  if (tab === 'completed') return status === 'completed';
  return status === 'failed' || status === 'cancelled';
}

export function AgentCentrePage() {
  const services = useServices();

  const [agents, setAgents] = useState<Agent[]>([]);
  const [tasks, setTasks] = useState<AgentTask[]>([]);
  const [workflows, setWorkflows] = useState<WorkflowExecution[]>([]);
  const [settings, setSettings] = useState<SystemSettings | null>(null);
  const [publishingPolicy, setPublishingPolicy] = useState<PublishingPolicy | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [boundaryError, setBoundaryError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | AgentStatus>('all');
  const [selectedAgentId, setSelectedAgentId] = useState<string | null>(null);
  const [queueTab, setQueueTab] = useState<QueueTab>('all');

  const [savingPermission, setSavingPermission] = useState<string | null>(null);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskInput, setNewTaskInput] = useState('');
  const [newTaskPriority, setNewTaskPriority] = useState<AgentTask['priority']>('normal');
  const [assigningTask, setAssigningTask] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [agentsRes, tasksRes, workflowsRes, settingsRes, policyRes] = await Promise.all([
        services.agents.listAgents(),
        services.agents.listTasks(),
        services.workflows.listExecutions(),
        services.settings.getSettings(),
        services.publishing.getPolicy(),
      ]);
      setAgents(agentsRes.data);
      setTasks(tasksRes.data);
      setWorkflows(workflowsRes.data);
      setSettings(settingsRes.data);
      setPublishingPolicy(policyRes.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load agent telemetry.');
    } finally {
      setLoading(false);
    }
  }, [services]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const tasksByAgent = useMemo(() => {
    const map = new Map<string, AgentTask[]>();
    for (const task of tasks) {
      const list = map.get(task.agentId) ?? [];
      list.push(task);
      map.set(task.agentId, list);
    }
    return map;
  }, [tasks]);

  const workflowById = useMemo(() => {
    const map = new Map<string, WorkflowExecution>();
    for (const wf of workflows) {
      map.set(wf.id, wf);
    }
    return map;
  }, [workflows]);

  const filteredAgents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return agents.filter((agent) => {
      if (statusFilter !== 'all' && agent.status !== statusFilter) return false;
      if (!q) return true;
      return (
        agent.displayName.toLowerCase().includes(q) ||
        agent.role.toLowerCase().includes(q) ||
        agent.description.toLowerCase().includes(q)
      );
    });
  }, [agents, searchQuery, statusFilter]);

  const selectedAgent = useMemo(
    () => agents.find((a) => a.id === selectedAgentId) ?? null,
    [agents, selectedAgentId],
  );

  const selectedAgentTasks = useMemo(() => {
    if (!selectedAgent) return [];
    return tasksByAgent.get(selectedAgent.id) ?? [];
  }, [selectedAgent, tasksByAgent]);

  const filteredSelectedTasks = useMemo(
    () => selectedAgentTasks.filter((t) => matchesQueueTab(t.status, queueTab)),
    [selectedAgentTasks, queueTab],
  );

  const fleetMetrics = useMemo(() => {
    const total = agents.length;
    const active = agents.filter((a) => a.status === 'working' || a.status === 'waiting').length;
    const errored = agents.filter((a) => a.status === 'error').length;
    const failedTasks = tasks.filter((t) => t.status === 'failed').length;
    const avgSuccess =
      total > 0
        ? (agents.reduce((acc, a) => acc + a.successRate, 0) / total).toFixed(1)
        : '0.0';
    return { total, active, errored, failedTasks, avgSuccess };
  }, [agents, tasks]);

  const handleTogglePermission = async (
    agent: Agent,
    key: keyof AgentPermissions,
    value: boolean,
  ) => {
    setBoundaryError(null);

    // Enforce immutable role & policy boundaries
    if (key === 'canPublishExternally' && value && agent.role !== 'publishing') {
      setBoundaryError(
        `Permission boundary enforced: "${agent.displayName}" (${agent.role}) cannot escalate to external publishing. Only the Publishing Agent may hold canPublishExternally.`,
      );
      return;
    }
    if (
      key === 'canModifyBrand' &&
      value &&
      agent.role !== 'creative_director' &&
      agent.role !== 'central_orchestrator'
    ) {
      setBoundaryError(
        `Permission boundary enforced: "${agent.displayName}" (${agent.role}) cannot modify BrandMemory. Only Creative Director or Central Orchestrator may hold canModifyBrand.`,
      );
      return;
    }
    if (
      key === 'requiresHumanSignoffForHighRisk' &&
      !value &&
      (agent.role === 'publishing' ||
        agent.role === 'fact_checking' ||
        agent.role === 'central_orchestrator') &&
      (settings?.factCheckRequiredBeforePublish !== false ||
        publishingPolicy?.mode !== 'autonomous')
    ) {
      setBoundaryError(
        `Publishing policy lock: high-risk human sign-off cannot be disabled for ${formatRoleLabel(agent.role)} while pre-publish fact-checking or non-autonomous PublishingPolicy is active.`,
      );
      return;
    }

    setSavingPermission(key);
    try {
      const res = await services.agents.updatePermissions(agent.id, { [key]: value });
      if (res.error) {
        setBoundaryError(res.error);
        return;
      }
      setAgents((prev) => prev.map((a) => (a.id === agent.id ? res.data : a)));
    } catch (err) {
      setBoundaryError(err instanceof Error ? err.message : 'Failed to update agent permissions.');
    } finally {
      setSavingPermission(null);
    }
  };

  const handleAssignTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAgent || !newTaskTitle.trim()) return;
    setBoundaryError(null);

    if (selectedAgent.status === 'paused' || selectedAgent.status === 'error') {
      setBoundaryError(
        `Execution boundary enforced: "${selectedAgent.displayName}" is in ${selectedAgent.status} state. Resolve the agent state before queueing new tasks.`,
      );
      return;
    }

    const activeAgentQueueCount = (tasksByAgent.get(selectedAgent.id) ?? []).filter(
      (t) => t.status === 'queued' || t.status === 'in_progress' || t.status === 'awaiting_review',
    ).length;
    const perAgentQueueCap = Math.max(5, (settings?.maxConcurrentWorkflows ?? 3) * 3);
    if (activeAgentQueueCount >= perAgentQueueCap) {
      setBoundaryError(
        `Budget & concurrency cap reached: "${selectedAgent.displayName}" already has ${activeAgentQueueCount}/${perAgentQueueCap} active or queued tasks.`,
      );
      return;
    }

    setAssigningTask(true);
    try {
      const res = await services.agents.assignTask({
        agentId: selectedAgent.id,
        title: newTaskTitle.trim(),
        inputSummary: newTaskInput.trim() || 'Operator-queued task via Agent Centre.',
        priority: newTaskPriority,
      });
      if (res.error) {
        setBoundaryError(res.error);
        return;
      }
      setTasks((prev) => [res.data, ...prev]);
      setNewTaskTitle('');
      setNewTaskInput('');
      setNewTaskPriority('normal');
    } catch (err) {
      setBoundaryError(err instanceof Error ? err.message : 'Failed to assign task.');
    } finally {
      setAssigningTask(false);
    }
  };

  const getTaskDependencies = (task: AgentTask) => {
    if (!task.workflowExecutionId) return null;
    const wf = workflowById.get(task.workflowExecutionId);
    if (!wf) return null;
    const stepIdx = wf.steps.findIndex((s) => s.agentRole === task.agentRole);
    const upstream = stepIdx > 0 ? wf.steps[stepIdx - 1] : null;
    const downstream = stepIdx >= 0 && stepIdx < wf.steps.length - 1 ? wf.steps[stepIdx + 1] : null;
    return { wf, upstream, downstream };
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Agent Centre"
        description="Monitor all 15 autonomous agents, provider-independent model routing, safety boundaries, and per-agent task queues."
        badge={<ProvenanceBadge provenance="demo" />}
        actions={
          <Button
            variant="secondary"
            size="sm"
            icon={<RefreshCw className="h-3.5 w-3.5" />}
            onClick={() => void loadData()}
            loading={loading}
          >
            Refresh Fleet
          </Button>
        }
      />

      {/* Fleet KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          label="Autonomous Agents"
          value={fleetMetrics.total}
          subtitle="15 specialized roles registered"
          provenance="demo"
          icon={<Bot className="h-4 w-4" />}
        />
        <MetricCard
          label="Active / In-Flight"
          value={fleetMetrics.active}
          subtitle="Working or waiting on gates"
          provenance="demo"
          icon={<Activity className="h-4 w-4" />}
        />
        <MetricCard
          label="Fleet Success Rate"
          value={`${fleetMetrics.avgSuccess}%`}
          subtitle="Across completed executions"
          provenance="demo"
          icon={<CheckCircle2 className="h-4 w-4" />}
        />
        <MetricCard
          label="Errors / Failed Tasks"
          value={`${fleetMetrics.errored} / ${fleetMetrics.failedTasks}`}
          subtitle="Agents in error / failed queue items"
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
              placeholder="Search by agent name, role, or responsibility..."
              className="pl-8"
              aria-label="Search agents"
            />
          </div>

          <div className="flex items-center gap-2.5">
            <Select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | AgentStatus)}
              options={[
                { value: 'all', label: 'All Statuses (15)' },
                { value: 'working', label: 'Working' },
                { value: 'waiting', label: 'Waiting' },
                { value: 'idle', label: 'Idle' },
                { value: 'paused', label: 'Paused' },
                { value: 'error', label: 'Error' },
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

      {/* Agent Grid */}
      {!loading && filteredAgents.length === 0 ? (
        <EmptyState
          icon={<Bot className="h-5 w-5" />}
          title="No matching agents"
          description="Adjust your search query or status filter to inspect the 15 specialized agents."
          action={
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setSearchQuery('');
                setStatusFilter('all');
              }}
            >
              Reset Filters
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filteredAgents.map((agent) => {
            const agentTasks = tasksByAgent.get(agent.id) ?? [];
            const assignedTask =
              agentTasks.find((t) => t.id === agent.currentTaskId) ??
              agentTasks.find((t) => t.status === 'in_progress' || t.status === 'awaiting_review');
            const failedTasks = agentTasks.filter((t) => t.status === 'failed');
            const estimatedFailures = estimateFailedCount(agent.tasksCompleted, agent.successRate);
            const routing = ROLE_ROUTING_PROFILES[agent.role];

            return (
              <Card
                key={agent.id}
                className="flex flex-col justify-between transition-colors hover:border-[var(--border-strong)]"
              >
                <CardHeader className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <CardTitle className="truncate">{agent.displayName}</CardTitle>
                      <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                        <Badge variant="neutral" className="font-mono text-[10px]">
                          {agent.role}
                        </Badge>
                        <StatusPill status={agent.status} />
                      </div>
                    </div>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        setSelectedAgentId(agent.id);
                        setQueueTab('all');
                        setBoundaryError(null);
                      }}
                    >
                      Inspect
                    </Button>
                  </div>
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                    {agent.description}
                  </p>
                </CardHeader>

                <CardContent className="space-y-3 text-xs">
                  {/* Assigned Task */}
                  <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 p-2.5">
                    <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
                      <span className="font-medium uppercase tracking-wider">Assigned Task</span>
                      {assignedTask && <StatusPill status={assignedTask.status} />}
                    </div>
                    <p className="mt-1 font-medium text-[var(--text-primary)] line-clamp-2">
                      {assignedTask ? assignedTask.title : 'Standby — awaiting orchestrator dispatch'}
                    </p>
                  </div>

                  {/* Execution & History */}
                  <div className="grid grid-cols-2 gap-2 text-[11px]">
                    <div className="rounded-md border border-[var(--border-subtle)] p-2">
                      <span className="text-[var(--text-muted)] flex items-center gap-1">
                        <Clock className="h-3 w-3" /> Last Execution
                      </span>
                      <span className="mt-0.5 block font-mono font-medium text-[var(--text-primary)]">
                        {formatTimestamp(agent.lastActiveAt)}
                      </span>
                    </div>
                    <div className="rounded-md border border-[var(--border-subtle)] p-2">
                      <span className="text-[var(--text-muted)] flex items-center gap-1">
                        <CheckCircle2 className="h-3 w-3" /> Success / Fail
                      </span>
                      <span className="mt-0.5 block font-mono font-medium text-[var(--text-primary)] tabular-nums">
                        {agent.tasksCompleted} ok / {estimatedFailures} err ({agent.successRate}%)
                      </span>
                    </div>
                  </div>

                  {/* Resource Consumption & Model Routing */}
                  <div className="space-y-1.5 rounded-md border border-[var(--border-subtle)] p-2.5 text-[11px]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[var(--text-muted)] flex items-center gap-1">
                        <Cpu className="h-3 w-3" /> Avg Latency / Compute
                      </span>
                      <span className="font-mono text-[var(--text-primary)] tabular-nums">
                        {agent.avgLatencyMs} ms · {estimateResourceUnits(agent)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[var(--text-muted)] flex items-center gap-1">
                        <Zap className="h-3 w-3" /> Routing Tier
                      </span>
                      <span className="font-medium text-[var(--text-primary)] truncate">
                        {routing.logicalTier}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[var(--text-muted)]">Adapter Route</span>
                      <code className="font-mono text-[10px] text-[var(--accent-primary)] truncate">
                        {routing.adapterRoute}
                      </code>
                    </div>
                  </div>

                  {/* Error Reports */}
                  {failedTasks.length > 0 ? (
                    <div className="rounded-md border border-[var(--status-danger)]/30 bg-[var(--status-danger)]/8 p-2.5 text-[11px] text-[var(--status-danger)]">
                      <div className="font-semibold flex items-center gap-1.5">
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                        <span>Latest Error Report ({failedTasks.length})</span>
                      </div>
                      <p className="mt-1 leading-relaxed text-[var(--text-primary)]">
                        {failedTasks[0].errorMessage ?? 'Execution failed without error payload.'}
                      </p>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)] px-0.5">
                      <span className="flex items-center gap-1">
                        <ShieldCheck className="h-3.5 w-3.5 text-[var(--status-success)]" />
                        No active error reports
                      </span>
                      <span className="font-mono">{agentTasks.length} queued/logged</span>
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Agent Detail Drawer */}
      <Drawer
        open={Boolean(selectedAgent)}
        onClose={() => setSelectedAgentId(null)}
        title={selectedAgent ? selectedAgent.displayName : 'Agent Details'}
        description={selectedAgent ? selectedAgent.description : undefined}
        width="xl"
      >
        {selectedAgent && (
          <div className="space-y-6">
            {/* Top Metadata Strip */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/50 p-2.5">
                <span className="text-[11px] text-[var(--text-muted)]">Status</span>
                <div className="mt-1">
                  <StatusPill status={selectedAgent.status} />
                </div>
              </div>
              <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/50 p-2.5">
                <span className="text-[11px] text-[var(--text-muted)]">Role ID</span>
                <p className="mt-1 font-mono text-xs font-medium text-[var(--text-primary)] truncate">
                  {selectedAgent.role}
                </p>
              </div>
              <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/50 p-2.5">
                <span className="text-[11px] text-[var(--text-muted)]">Success Rate</span>
                <p className="mt-1 font-mono text-xs font-semibold text-[var(--text-primary)] tabular-nums">
                  {selectedAgent.successRate}% ({selectedAgent.tasksCompleted} runs)
                </p>
              </div>
              <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/50 p-2.5">
                <span className="text-[11px] text-[var(--text-muted)]">Avg Latency</span>
                <p className="mt-1 font-mono text-xs font-semibold text-[var(--text-primary)] tabular-nums">
                  {selectedAgent.avgLatencyMs} ms
                </p>
              </div>
            </div>

            {/* Provider-Independent Model Routing */}
            <div className="rounded-lg border border-[var(--border-subtle)] p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-primary)] flex items-center gap-1.5">
                  <Layers className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                  Provider-Independent Model Routing
                </h3>
                <Badge variant="info">Pluggable Adapter</Badge>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 text-xs">
                <div>
                  <span className="text-[var(--text-muted)]">Logical Capability Tier:</span>{' '}
                  <span className="font-medium text-[var(--text-primary)]">
                    {ROLE_ROUTING_PROFILES[selectedAgent.role].logicalTier}
                  </span>
                </div>
                <div>
                  <span className="text-[var(--text-muted)]">Adapter Route:</span>{' '}
                  <code className="font-mono text-[11px] text-[var(--accent-primary)]">
                    {ROLE_ROUTING_PROFILES[selectedAgent.role].adapterRoute}
                  </code>
                </div>
                <div>
                  <span className="text-[var(--text-muted)]">Determinism / Temp:</span>{' '}
                  <span className="font-medium text-[var(--text-primary)]">
                    {ROLE_ROUTING_PROFILES[selectedAgent.role].determinism}
                  </span>
                </div>
                <div>
                  <span className="text-[var(--text-muted)]">Budget Ceiling / Fallback:</span>{' '}
                  <span className="font-medium text-[var(--text-primary)]">
                    {ROLE_ROUTING_PROFILES[selectedAgent.role].tokenBudgetPerRun} ·{' '}
                    {ROLE_ROUTING_PROFILES[selectedAgent.role].fallbackPolicy}
                  </span>
                </div>
              </div>
            </div>

            {/* Permissions & Explicit Safety Boundaries */}
            <div className="rounded-lg border border-[var(--border-subtle)] p-4 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-primary)] flex items-center gap-1.5">
                  <ShieldAlert className="h-3.5 w-3.5 text-[var(--status-warning)]" />
                  Permissions &amp; Operational Boundaries
                </h3>
                <Badge variant="neutral" className="font-mono text-[10px]">
                  Operator-Controlled
                </Badge>
              </div>

              {/* Explicit Hard Enforcement Banner */}
              {boundaryError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-md border border-[var(--status-danger)]/40 bg-[var(--status-danger)]/10 p-3 text-xs text-[var(--status-danger)]"
                >
                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{boundaryError}</span>
                </div>
              )}

              <div className="rounded-md border border-[var(--status-warning)]/35 bg-[var(--status-warning)]/8 p-3 text-xs space-y-1.5">
                <div className="font-semibold text-[var(--text-primary)] flex items-center gap-1.5">
                  <Lock className="h-3.5 w-3.5 text-[var(--status-warning)] shrink-0" />
                  Immutable Safety Guarantees Enforced by Runtime
                </div>
                <ul className="list-disc pl-5 space-y-1 text-[11px] text-[var(--text-secondary)]">
                  <li>
                    <strong>No Self-Escalation:</strong> Agents cannot modify their own{' '}
                    <code className="font-mono">AgentPermissions</code> or grant themselves external
                    publishing, brand-mutation, or campaign-trigger rights.
                  </li>
                  <li>
                    <strong>Budget &amp; Concurrency Caps:</strong> Agents cannot exceed allocated
                    per-run token/API budgets or the global concurrency ceiling (
                    <span className="font-mono">
                      maxConcurrentWorkflows: {settings?.maxConcurrentWorkflows ?? 3}
                    </span>
                    ).
                  </li>
                  <li>
                    <strong>Publishing Policy Lock:</strong> Agents cannot bypass{' '}
                    <code className="font-mono">PublishingPolicy</code>,{' '}
                    <code className="font-mono">ApprovalPolicyMode</code>,{' '}
                    {settings?.factCheckRequiredBeforePublish
                      ? 'mandatory pre-publish fact-checking'
                      : 'fact-check gates'}
                    , or quality score thresholds (min{' '}
                    <span className="font-mono">{settings?.minQualityScoreThreshold ?? 80}/100</span>
                    ).
                  </li>
                </ul>
              </div>

              <div className="space-y-3 pt-1">
                <Toggle
                  label="Can Publish Externally"
                  description="Permits dispatching approved posts to connected social APIs (still gated by PublishingPolicy)."
                  checked={selectedAgent.permissions.canPublishExternally}
                  disabled={savingPermission === 'canPublishExternally'}
                  onChange={(val) =>
                    void handleTogglePermission(selectedAgent, 'canPublishExternally', val)
                  }
                />
                <Toggle
                  label="Can Modify Brand Identity"
                  description="Permits proposing or updating visual/tone guidelines in BrandMemory."
                  checked={selectedAgent.permissions.canModifyBrand}
                  disabled={savingPermission === 'canModifyBrand'}
                  onChange={(val) =>
                    void handleTogglePermission(selectedAgent, 'canModifyBrand', val)
                  }
                />
                <Toggle
                  label="Can Trigger Campaigns"
                  description="Permits initiating new campaign drafts from GitHub or community signals."
                  checked={selectedAgent.permissions.canTriggerCampaigns}
                  disabled={savingPermission === 'canTriggerCampaigns'}
                  onChange={(val) =>
                    void handleTogglePermission(selectedAgent, 'canTriggerCampaigns', val)
                  }
                />
                <Toggle
                  label="Require Human Sign-Off for High Risk"
                  description="Forces manual operator approval whenever risk level is medium/high or confidence is low."
                  checked={selectedAgent.permissions.requiresHumanSignoffForHighRisk}
                  disabled={savingPermission === 'requiresHumanSignoffForHighRisk'}
                  onChange={(val) =>
                    void handleTogglePermission(
                      selectedAgent,
                      'requiresHumanSignoffForHighRisk',
                      val,
                    )
                  }
                />
              </div>
            </div>

            {/* Task Management Queue */}
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-primary)] flex items-center gap-1.5">
                  <GitBranch className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                  Task Management Queue ({selectedAgentTasks.length})
                </h3>
              </div>

              <Tabs
                activeTab={queueTab}
                onChange={(id) => setQueueTab(id as QueueTab)}
                tabs={[
                  { id: 'all', label: 'All', count: selectedAgentTasks.length },
                  {
                    id: 'active',
                    label: 'Active',
                    count: selectedAgentTasks.filter((t) => matchesQueueTab(t.status, 'active')).length,
                  },
                  {
                    id: 'pending',
                    label: 'Pending',
                    count: selectedAgentTasks.filter((t) => matchesQueueTab(t.status, 'pending')).length,
                  },
                  {
                    id: 'completed',
                    label: 'Completed',
                    count: selectedAgentTasks.filter((t) => matchesQueueTab(t.status, 'completed')).length,
                  },
                  {
                    id: 'failed',
                    label: 'Failed',
                    count: selectedAgentTasks.filter((t) => matchesQueueTab(t.status, 'failed')).length,
                  },
                ]}
              />

              {filteredSelectedTasks.length === 0 ? (
                <div className="rounded-md border border-dashed border-[var(--border-subtle)] p-6 text-center text-xs text-[var(--text-muted)]">
                  No tasks in the <span className="font-medium">{queueTab}</span> queue for{' '}
                  {formatRoleLabel(selectedAgent.role)}.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {filteredSelectedTasks.map((task) => {
                    const deps = getTaskDependencies(task);
                    return (
                      <div
                        key={task.id}
                        className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 text-xs space-y-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="font-medium text-[var(--text-primary)]">{task.title}</p>
                            <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                              {task.inputSummary}
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <Badge
                              variant={
                                task.priority === 'urgent'
                                  ? 'danger'
                                  : task.priority === 'high'
                                    ? 'warning'
                                    : 'neutral'
                              }
                            >
                              {task.priority}
                            </Badge>
                            <StatusPill status={task.status} />
                          </div>
                        </div>

                        {task.outputSummary && (
                          <p className="rounded bg-[var(--bg-elevated)] px-2.5 py-1.5 text-[11px] text-[var(--text-primary)]">
                            <span className="font-medium text-[var(--text-muted)]">Output: </span>
                            {task.outputSummary}
                          </p>
                        )}

                        {task.errorMessage && (
                          <p className="rounded border border-[var(--status-danger)]/30 bg-[var(--status-danger)]/8 px-2.5 py-1.5 text-[11px] text-[var(--status-danger)]">
                            {task.errorMessage}
                          </p>
                        )}

                        {/* Dependencies & Timing */}
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[var(--border-subtle)] text-[11px] text-[var(--text-muted)]">
                          <div className="flex flex-wrap items-center gap-2">
                            {deps ? (
                              <>
                                <span className="font-mono text-[10px] text-[var(--accent-primary)]">
                                  Workflow: {deps.wf.id}
                                </span>
                                {deps.upstream && (
                                  <span>
                                    ← Depends on: <strong>{deps.upstream.name}</strong> (
                                    {deps.upstream.status})
                                  </span>
                                )}
                                {deps.downstream && (
                                  <span>
                                    → Unblocks: <strong>{deps.downstream.name}</strong>
                                  </span>
                                )}
                              </>
                            ) : (
                              <span>Standalone task (no workflow dependencies)</span>
                            )}
                          </div>
                          <span className="font-mono">
                            {task.completedAt
                              ? `Completed ${formatTimestamp(task.completedAt)}`
                              : task.startedAt
                                ? `Started ${formatTimestamp(task.startedAt)}`
                                : `Queued ${formatTimestamp(task.createdAt)}`}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Queue New Task Form */}
              <form
                onSubmit={(e) => void handleAssignTask(e)}
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/40 p-3 space-y-2.5"
              >
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                  Queue New Task
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <Input
                    wrapperClassName="sm:col-span-2"
                    placeholder="Task title (e.g. Audit v1.9.0 release diff)"
                    value={newTaskTitle}
                    onChange={(e) => setNewTaskTitle(e.target.value)}
                    required
                  />
                  <Select
                    aria-label="Task priority"
                    value={newTaskPriority}
                    onChange={(e) => setNewTaskPriority(e.target.value as AgentTask['priority'])}
                    options={[
                      { value: 'low', label: 'Priority: Low' },
                      { value: 'normal', label: 'Priority: Normal' },
                      { value: 'high', label: 'Priority: High' },
                      { value: 'urgent', label: 'Priority: Urgent' },
                    ]}
                  />
                </div>
                <div className="flex items-center gap-2">
                  <Input
                    wrapperClassName="flex-1"
                    placeholder="Input summary / context for the agent..."
                    value={newTaskInput}
                    onChange={(e) => setNewTaskInput(e.target.value)}
                  />
                  <Button
                    type="submit"
                    variant="primary"
                    size="md"
                    loading={assigningTask}
                    icon={<Plus className="h-3.5 w-3.5" />}
                  >
                    Queue Task
                  </Button>
                </div>
              </form>
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
}
