import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ChevronDown,
  ChevronRight,
  FileText,
  Filter,
  Info,
  RefreshCw,
  Search,
  ShieldAlert,
  XCircle,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  EmptyState,
  Input,
  MetricCard,
  PageHeader,
  ProvenanceBadge,
  Select,
  StatusPill,
} from '@/components/ui';
import { useServices } from '@/context/ServicesContext';
import { mockAuditLogs } from '@/data/mockData';
import type {
  Agent,
  AuditLog,
  Campaign,
  IntegrationLog,
  Repository,
} from '@/types/domain';

type LogSeverity = 'info' | 'warning' | 'error';

interface UnifiedLogEntry {
  id: string;
  source: 'audit' | 'integration' | 'stitch';
  timestamp: string;
  actorType: 'agent' | 'system' | 'user' | 'integration';
  actorId: string;
  actorLabel: string;
  eventType: string;
  entityType: string;
  entityId: string | null;
  repositoryId: string | null;
  campaignId: string | null;
  platform: string | null;
  severity: LogSeverity;
  status: string;
  summary: string;
  durationMs: number | null;
  metadata: Record<string, string | number | boolean | null>;
  explanation: string | null;
}

function formatTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
}

function deriveAuditSeverity(status: AuditLog['status']): LogSeverity {
  if (status === 'failure') return 'error';
  if (status === 'blocked') return 'warning';
  return 'info';
}

function deriveIntegrationSeverity(level: IntegrationLog['level']): LogSeverity {
  if (level === 'error') return 'error';
  if (level === 'warn') return 'warning';
  return 'info';
}

function inferPlatformFromText(text: string): string | null {
  const lower = text.toLowerCase();
  if (lower.includes('reddit') || lower.includes('r/')) return 'reddit';
  if (lower.includes('linkedin')) return 'linkedin';
  if (lower.includes('instagram') || lower.includes(' ig ')) return 'instagram';
  if (lower.includes('threads')) return 'threads';
  if (lower.includes('hacker news') || lower.includes('hackernews')) return 'hackernews';
  if (lower.includes('stitch')) return 'google_stitch';
  if (lower.includes('github')) return 'github';
  if (lower.includes(' to x ') || lower.includes('x (@') || lower.includes('x_api')) return 'x';
  return null;
}

function buildErrorExplanation(
  status: string,
  summary: string,
  metadata: Record<string, string | number | boolean | null>,
): string | null {
  if (status === 'success' || status === 'info') return null;

  if (metadata.httpStatus === 429 || summary.includes('429')) {
    const retryCount = metadata.retryCount ?? '?';
    const maxRetries = metadata.maxRetries ?? '?';
    return `External platform rate limit (HTTP 429) hit after ${retryCount}/${maxRetries} attempts. Publishing Agent enforces exponential backoff and will not bypass platform rate windows; reschedule or wait for quota reset.`;
  }

  if (status === 'blocked' && metadata.tokenExpired) {
    return `Execution blocked by Policy Engine: campaign requires manual high-risk sign-off and the target platform OAuth token is expired. Re-authenticate the publishing account in Integrations before retrying.`;
  }

  if (status === 'blocked') {
    return `Blocked by runtime governance policy. Review campaign ApprovalPolicyMode, quality score threshold, or human sign-off requirements.`;
  }

  if (status === 'warn' || status === 'warning') {
    return `Warning raised during integration or adapter execution. Operation continued or fell back to safe mode; inspect metadata for latency or quota details.`;
  }

  return `Execution failed. Inspect metadata and linked workflow/task diagnostics for root cause before re-queuing.`;
}

function SeverityIcon({ severity }: { severity: LogSeverity }) {
  if (severity === 'error') {
    return <XCircle className="h-3.5 w-3.5 text-[var(--status-danger)] shrink-0" />;
  }
  if (severity === 'warning') {
    return <AlertTriangle className="h-3.5 w-3.5 text-[var(--status-warning)] shrink-0" />;
  }
  return <Info className="h-3.5 w-3.5 text-[var(--status-info)] shrink-0" />;
}

export function AutomationLogsPage() {
  const services = useServices();

  const [agents, setAgents] = useState<Agent[]>([]);
  const [repositories, setRepositories] = useState<Repository[]>([]);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [integrationLogs, setIntegrationLogs] = useState<IntegrationLog[]>([]);
  const [stitchLogs, setStitchLogs] = useState<IntegrationLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filter state (all 8 dimensions + search)
  const [searchQuery, setSearchQuery] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [agentFilter, setAgentFilter] = useState('all');
  const [projectFilter, setProjectFilter] = useState('all');
  const [campaignFilter, setCampaignFilter] = useState('all');
  const [platformFilter, setPlatformFilter] = useState('all');
  const [eventTypeFilter, setEventTypeFilter] = useState('all');
  const [severityFilter, setSeverityFilter] = useState<'all' | LogSeverity>('all');
  const [statusFilter, setStatusFilter] = useState('all');

  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [agentsRes, reposRes, campaignsRes, intLogsRes, stitchLogsRes] = await Promise.all([
        services.agents.listAgents(),
        services.repositories.list(),
        services.campaigns.list(),
        services.integrations.getLogs(undefined, 100),
        services.stitch.getLogs(50),
      ]);
      setAgents(agentsRes.data);
      setRepositories(reposRes.data);
      setCampaigns(campaignsRes.data);
      setIntegrationLogs(intLogsRes.data);
      setStitchLogs(stitchLogsRes.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load automation logs.');
    } finally {
      setLoading(false);
    }
  }, [services]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const agentById = useMemo(() => {
    const map = new Map<string, Agent>();
    for (const a of agents) map.set(a.id, a);
    return map;
  }, [agents]);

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

  const unifiedLogs = useMemo<UnifiedLogEntry[]>(() => {
    const entries: UnifiedLogEntry[] = [];

    for (const log of mockAuditLogs) {
      const agent = agentById.get(log.actorId);
      const metaRepo =
        typeof log.metadata.repositoryId === 'string' ? log.metadata.repositoryId : null;
      const metaCamp =
        typeof log.metadata.campaignId === 'string' ? log.metadata.campaignId : null;
      const metaPlatform =
        typeof log.metadata.platform === 'string'
          ? log.metadata.platform
          : inferPlatformFromText(log.summary);

      // Infer repo/campaign from known IDs in summary or entityId
      let resolvedRepoId = metaRepo;
      let resolvedCampaignId = metaCamp;
      if (!resolvedCampaignId && log.entityType === 'Campaign' && log.entityId) {
        resolvedCampaignId = log.entityId;
      }
      if (!resolvedCampaignId) {
        const matchedCamp = campaigns.find((c) => log.summary.includes(c.id));
        if (matchedCamp) resolvedCampaignId = matchedCamp.id;
      }
      if (!resolvedRepoId && resolvedCampaignId) {
        resolvedRepoId = campaignById.get(resolvedCampaignId)?.repositoryId ?? null;
      }
      if (!resolvedRepoId) {
        const matchedRepo = repositories.find(
          (r) => log.summary.includes(r.name) || log.summary.includes(r.id),
        );
        if (matchedRepo) resolvedRepoId = matchedRepo.id;
      }

      const severity = deriveAuditSeverity(log.status);
      entries.push({
        id: log.id,
        source: 'audit',
        timestamp: log.timestamp,
        actorType: log.actorType,
        actorId: log.actorId,
        actorLabel: agent?.displayName ?? log.actorId,
        eventType: log.action,
        entityType: log.entityType,
        entityId: log.entityId,
        repositoryId: resolvedRepoId,
        campaignId: resolvedCampaignId,
        platform: metaPlatform,
        severity,
        status: log.status,
        summary: log.summary,
        durationMs: null,
        metadata: log.metadata,
        explanation: buildErrorExplanation(log.status, log.summary, log.metadata),
      });
    }

    const seenIntIds = new Set<string>();
    const addIntegrationLogs = (logs: IntegrationLog[], source: 'integration' | 'stitch') => {
      for (const il of logs) {
        if (seenIntIds.has(il.id)) continue;
        seenIntIds.add(il.id);
        const severity = deriveIntegrationSeverity(il.level);
        const status = il.level === 'error' ? 'failure' : il.level === 'warn' ? 'warn' : 'success';
        const meta: Record<string, string | number | boolean | null> = {
          provider: il.provider,
          integrationId: il.integrationId,
          durationMs: il.durationMs,
        };
        entries.push({
          id: il.id,
          source,
          timestamp: il.timestamp,
          actorType: 'integration',
          actorId: il.provider,
          actorLabel: il.provider,
          eventType: source === 'stitch' ? 'stitch_adapter_call' : 'integration_event',
          entityType: 'Integration',
          entityId: il.integrationId,
          repositoryId: null,
          campaignId: null,
          platform: il.provider === 'google_stitch' ? 'google_stitch' : inferPlatformFromText(il.provider),
          severity,
          status,
          summary: il.message,
          durationMs: il.durationMs,
          metadata: meta,
          explanation: buildErrorExplanation(status, il.message, meta),
        });
      }
    };

    addIntegrationLogs(integrationLogs, 'integration');
    addIntegrationLogs(stitchLogs, 'stitch');

    return entries.sort(
      (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime(),
    );
  }, [agentById, campaignById, campaigns, integrationLogs, repositories, stitchLogs]);

  const eventTypeOptions = useMemo(() => {
    const types = Array.from(new Set(unifiedLogs.map((l) => l.eventType))).sort();
    return [
      { value: 'all', label: 'All Event Types' },
      ...types.map((t) => ({ value: t, label: t })),
    ];
  }, [unifiedLogs]);

  const statusOptions = useMemo(() => {
    const statuses = Array.from(new Set(unifiedLogs.map((l) => l.status))).sort();
    return [
      { value: 'all', label: 'All Statuses' },
      ...statuses.map((s) => ({
        value: s,
        label: s.charAt(0).toUpperCase() + s.slice(1),
      })),
    ];
  }, [unifiedLogs]);

  const actorOptions = useMemo(() => {
    const actors = new Map<string, string>();
    for (const a of agents) actors.set(a.id, a.displayName);
    for (const l of unifiedLogs) {
      if (!actors.has(l.actorId)) actors.set(l.actorId, l.actorLabel);
    }
    return [
      { value: 'all', label: 'All Agents & Actors' },
      ...Array.from(actors.entries()).map(([value, label]) => ({ value, label })),
    ];
  }, [agents, unifiedLogs]);

  const filteredLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const startMs = startDate ? new Date(`${startDate}T00:00:00Z`).getTime() : null;
    const endMs = endDate ? new Date(`${endDate}T23:59:59Z`).getTime() : null;

    return unifiedLogs.filter((entry) => {
      const ts = new Date(entry.timestamp).getTime();
      if (startMs !== null && ts < startMs) return false;
      if (endMs !== null && ts > endMs) return false;
      if (agentFilter !== 'all' && entry.actorId !== agentFilter) return false;
      if (projectFilter !== 'all' && entry.repositoryId !== projectFilter) return false;
      if (campaignFilter !== 'all' && entry.campaignId !== campaignFilter) return false;
      if (platformFilter !== 'all' && entry.platform !== platformFilter) return false;
      if (eventTypeFilter !== 'all' && entry.eventType !== eventTypeFilter) return false;
      if (severityFilter !== 'all' && entry.severity !== severityFilter) return false;
      if (statusFilter !== 'all' && entry.status !== statusFilter) return false;

      if (!q) return true;
      return (
        entry.summary.toLowerCase().includes(q) ||
        entry.eventType.toLowerCase().includes(q) ||
        entry.actorLabel.toLowerCase().includes(q) ||
        (entry.entityId?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [
    unifiedLogs,
    searchQuery,
    startDate,
    endDate,
    agentFilter,
    projectFilter,
    campaignFilter,
    platformFilter,
    eventTypeFilter,
    severityFilter,
    statusFilter,
  ]);

  const logMetrics = useMemo(() => {
    const total = unifiedLogs.length;
    const errors = unifiedLogs.filter((l) => l.severity === 'error').length;
    const blocked = unifiedLogs.filter((l) => l.status === 'blocked' || l.severity === 'warning').length;
    const success = unifiedLogs.filter((l) => l.status === 'success').length;
    return { total, errors, blocked, success };
  }, [unifiedLogs]);

  const resetFilters = () => {
    setSearchQuery('');
    setStartDate('');
    setEndDate('');
    setAgentFilter('all');
    setProjectFilter('all');
    setCampaignFilter('all');
    setPlatformFilter('all');
    setEventTypeFilter('all');
    setSeverityFilter('all');
    setStatusFilter('all');
  };

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Automation Logs"
        description="Filterable audit trail and execution log viewer across autonomous agents, policy gates, and platform adapters."
        badge={<ProvenanceBadge provenance="demo" />}
        actions={
          <Button
            variant="secondary"
            size="sm"
            icon={<RefreshCw className="h-3.5 w-3.5" />}
            onClick={() => void loadData()}
            loading={loading}
          >
            Refresh Logs
          </Button>
        }
      />

      {/* KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          label="Total Log Events"
          value={logMetrics.total}
          subtitle="Audit + integration telemetry"
          provenance="demo"
          icon={<FileText className="h-4 w-4" />}
        />
        <MetricCard
          label="Succeeded"
          value={logMetrics.success}
          subtitle="Cleanly executed actions"
          provenance="demo"
          icon={<Info className="h-4 w-4" />}
        />
        <MetricCard
          label="Blocked / Warnings"
          value={logMetrics.blocked}
          subtitle="Policy gates & adapter warnings"
          provenance="demo"
          icon={<ShieldAlert className="h-4 w-4" />}
        />
        <MetricCard
          label="Failures"
          value={logMetrics.errors}
          subtitle="Errors requiring inspection"
          provenance="demo"
          icon={<XCircle className="h-4 w-4" />}
        />
      </div>

      {/* Multi-Dimensional Filter Panel */}
      <Card>
        <CardContent className="space-y-3 py-3.5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1 max-w-lg">
              <Search
                className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]"
                aria-hidden="true"
              />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search summary, event type, actor, or entity ID..."
                className="pl-8"
                aria-label="Search automation logs"
              />
            </div>

            <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
              <Filter className="h-3.5 w-3.5" />
              <span>
                Showing <strong className="text-[var(--text-primary)]">{filteredLogs.length}</strong> of{' '}
                {unifiedLogs.length} events
              </span>
              <Button variant="ghost" size="sm" onClick={resetFilters}>
                Clear All
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            <Input
              type="date"
              label="From Date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
            <Input
              type="date"
              label="To Date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
            />
            <Select
              label="Agent / Actor"
              value={agentFilter}
              onChange={(e) => setAgentFilter(e.target.value)}
              options={actorOptions}
            />
            <Select
              label="Project (Repository)"
              value={projectFilter}
              onChange={(e) => setProjectFilter(e.target.value)}
              options={[
                { value: 'all', label: 'All Projects' },
                ...repositories.map((r) => ({ value: r.id, label: r.fullName })),
              ]}
            />
            <Select
              label="Campaign"
              value={campaignFilter}
              onChange={(e) => setCampaignFilter(e.target.value)}
              options={[
                { value: 'all', label: 'All Campaigns' },
                ...campaigns.map((c) => ({ value: c.id, label: c.name })),
              ]}
            />
            <Select
              label="Platform"
              value={platformFilter}
              onChange={(e) => setPlatformFilter(e.target.value)}
              options={[
                { value: 'all', label: 'All Platforms' },
                { value: 'x', label: 'X (Twitter)' },
                { value: 'reddit', label: 'Reddit' },
                { value: 'instagram', label: 'Instagram' },
                { value: 'linkedin', label: 'LinkedIn' },
                { value: 'threads', label: 'Threads' },
                { value: 'hackernews', label: 'Hacker News' },
                { value: 'github', label: 'GitHub' },
                { value: 'google_stitch', label: 'Google Stitch' },
              ]}
            />
            <Select
              label="Event Type"
              value={eventTypeFilter}
              onChange={(e) => setEventTypeFilter(e.target.value)}
              options={eventTypeOptions}
            />
            <div className="grid grid-cols-2 gap-2">
              <Select
                label="Severity"
                value={severityFilter}
                onChange={(e) => setSeverityFilter(e.target.value as 'all' | LogSeverity)}
                options={[
                  { value: 'all', label: 'All' },
                  { value: 'info', label: 'Info' },
                  { value: 'warning', label: 'Warning' },
                  { value: 'error', label: 'Error' },
                ]}
              />
              <Select
                label="Status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                options={statusOptions}
              />
            </div>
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

      {/* Expandable Log List */}
      {!loading && filteredLogs.length === 0 ? (
        <EmptyState
          icon={<FileText className="h-5 w-5" />}
          title="No log events match your filters"
          description="Try widening the date range or clearing one of the agent, project, or severity filters."
          action={
            <Button variant="secondary" size="sm" onClick={resetFilters}>
              Reset All Filters
            </Button>
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="divide-y divide-[var(--border-subtle)]">
            {filteredLogs.map((entry) => {
              const isExpanded = Boolean(expandedIds[entry.id]);
              const repo = entry.repositoryId ? repoById.get(entry.repositoryId) : undefined;
              const campaign = entry.campaignId ? campaignById.get(entry.campaignId) : undefined;

              return (
                <div key={entry.id} className="text-xs">
                  <button
                    type="button"
                    onClick={() => toggleExpand(entry.id)}
                    aria-expanded={isExpanded}
                    className="w-full text-left px-4 py-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between hover:bg-[var(--bg-elevated)]/50 transition-colors cursor-pointer"
                  >
                    <div className="flex items-start gap-2.5 min-w-0 flex-1">
                      <span className="mt-0.5 text-[var(--text-muted)] shrink-0">
                        {isExpanded ? (
                          <ChevronDown className="h-4 w-4" />
                        ) : (
                          <ChevronRight className="h-4 w-4" />
                        )}
                      </span>
                      <span className="mt-0.5">
                        <SeverityIcon severity={entry.severity} />
                      </span>
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono text-[11px] text-[var(--text-muted)]">
                            {formatTimestamp(entry.timestamp)}
                          </span>
                          <Badge variant="neutral" className="font-mono text-[10px]">
                            {entry.eventType}
                          </Badge>
                          <span className="font-medium text-[var(--text-primary)]">
                            {entry.actorLabel}
                          </span>
                          {entry.platform && (
                            <Badge variant="info" className="font-mono text-[10px]">
                              {entry.platform}
                            </Badge>
                          )}
                          {repo && (
                            <Badge variant="neutral" className="font-mono text-[10px]">
                              {repo.name}
                            </Badge>
                          )}
                        </div>
                        <p className="text-[var(--text-secondary)] leading-relaxed">
                          {entry.summary}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 pl-7 sm:pl-0">
                      {entry.durationMs !== null && (
                        <span className="font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
                          {entry.durationMs}ms
                        </span>
                      )}
                      <StatusPill status={entry.status} />
                    </div>
                  </button>

                  {isExpanded && (
                    <div className="border-t border-[var(--border-subtle)] bg-[var(--bg-elevated)]/40 px-4 py-3.5 pl-11 space-y-3">
                      {entry.explanation && (
                        <div
                          className={`rounded-md border p-3 text-xs space-y-1 ${
                            entry.severity === 'error'
                              ? 'border-[var(--status-danger)]/35 bg-[var(--status-danger)]/8 text-[var(--status-danger)]'
                              : 'border-[var(--status-warning)]/35 bg-[var(--status-warning)]/8 text-[var(--status-warning)]'
                          }`}
                        >
                          <div className="font-semibold flex items-center gap-1.5">
                            <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
                            <span>Execution Diagnostic &amp; Policy Explanation</span>
                          </div>
                          <p className="text-[11px] leading-relaxed text-[var(--text-primary)]">
                            {entry.explanation}
                          </p>
                        </div>
                      )}

                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 text-[11px]">
                        <div>
                          <span className="text-[var(--text-muted)]">Log ID: </span>
                          <code className="font-mono text-[var(--text-primary)]">{entry.id}</code>
                        </div>
                        <div>
                          <span className="text-[var(--text-muted)]">Actor Type / ID: </span>
                          <code className="font-mono text-[var(--text-primary)]">
                            {entry.actorType} · {entry.actorId}
                          </code>
                        </div>
                        <div>
                          <span className="text-[var(--text-muted)]">Target Entity: </span>
                          <code className="font-mono text-[var(--text-primary)]">
                            {entry.entityType}
                            {entry.entityId ? ` (${entry.entityId})` : ''}
                          </code>
                        </div>
                        {repo && (
                          <div>
                            <span className="text-[var(--text-muted)]">Project: </span>
                            <span className="font-medium text-[var(--text-primary)]">
                              {repo.fullName}
                            </span>
                          </div>
                        )}
                        {campaign && (
                          <div>
                            <span className="text-[var(--text-muted)]">Campaign: </span>
                            <span className="font-medium text-[var(--text-primary)]">
                              {campaign.name}
                            </span>
                          </div>
                        )}
                        <div>
                          <span className="text-[var(--text-muted)]">ISO Timestamp: </span>
                          <code className="font-mono text-[var(--text-primary)]">
                            {entry.timestamp}
                          </code>
                        </div>
                      </div>

                      {Object.keys(entry.metadata).length > 0 && (
                        <div className="space-y-1">
                          <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                            Execution Metadata
                          </span>
                          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 md:grid-cols-3">
                            {Object.entries(entry.metadata).map(([key, val]) => (
                              <div
                                key={key}
                                className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 font-mono text-[11px] flex items-center justify-between gap-2"
                              >
                                <span className="text-[var(--text-muted)] truncate">{key}</span>
                                <span className="text-[var(--text-primary)] truncate">
                                  {val === null ? 'null' : String(val)}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </Card>
      )}
    </div>
  );
}
