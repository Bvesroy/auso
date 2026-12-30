import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Bot,
  CheckCircle2,
  Database,
  GitBranch,
  KeyRound,
  Layers,
  Palette,
  RefreshCw,
  Share2,
  ShieldCheck,
  Terminal,
  Workflow,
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
  Modal,
  PageHeader,
  ProvenanceBadge,
  StatusPill,
  Toggle,
} from '@/components/ui';
import { useServices } from '@/context/ServicesContext';
import type {
  Integration,
  IntegrationLog,
  IntegrationStatus,
} from '@/types/domain';
import type { IntegrationTestResult } from '@/types/services';

type IntegrationGroupId =
  | 'dev_data'
  | 'design'
  | 'social'
  | 'automation'
  | 'analytics'
  | 'ai';

interface IntegrationGroupMeta {
  id: IntegrationGroupId;
  title: string;
  description: string;
  Icon: React.ComponentType<{ className?: string }>;
}

const INTEGRATION_GROUPS: IntegrationGroupMeta[] = [
  {
    id: 'dev_data',
    title: 'Development & Data',
    description: 'Source repositories, CI/CD triggers, relational state, and job queues.',
    Icon: Database,
  },
  {
    id: 'design',
    title: 'Design & Assets',
    description: 'Visual generation adapters and rendered creative asset storage.',
    Icon: Palette,
  },
  {
    id: 'social',
    title: 'Social Platforms',
    description: 'Outbound publishing, thread monitoring, and rate-limit telemetry.',
    Icon: Share2,
  },
  {
    id: 'automation',
    title: 'Automation',
    description: 'External workflow bridges and webhook orchestration.',
    Icon: Workflow,
  },
  {
    id: 'analytics',
    title: 'Analytics & Attribution',
    description: 'UTM link tracking, referral attribution, and engagement ingestion.',
    Icon: Activity,
  },
  {
    id: 'ai',
    title: 'AI Providers',
    description: 'Pluggable LLM routing for research, drafting, critic, and fact-checking.',
    Icon: Bot,
  },
];

interface CatalogSupplement {
  id: string;
  displayName: string;
  group: IntegrationGroupId;
  capabilities: string[];
  usageSummary: string;
  defaultEndpoint: string;
  isCatalogOnly?: boolean;
}

const INTEGRATION_CAPABILITIES: Record<string, string[]> = {
  'int-github': ['Repo Sync', 'Release Webhooks', 'Commit & PR Diffs', 'Star Telemetry'],
  'int-github-actions': ['Release Triggers', 'Tag Workflows', 'Build Status'],
  'int-postgresql': ['Entity Store', 'Audit Logs', 'Attribution Ledger'],
  'int-redis': ['Job Queues', 'Rate-Limit Windows', 'Worker Locks'],
  'int-stitch': ['Carousel Renders', 'Diagram Layouts', 'Brand Token Injection'],
  'int-asset-storage': ['PNG/SVG Hosting', 'CDN Signed URLs', 'Versioned Artifacts'],
  'int-instagram': ['Carousels', 'Reels Metadata', 'Creator Insights'],
  'int-x': ['Threads', 'Media Upload', 'Rate-Limit Tracking'],
  'int-reddit': ['Subreddit Posts', 'Comment Drafts', 'OAuth2 Scope'],
  'int-n8n': ['Webhook Triggers', 'Custom Flows', 'Slack/Discord Alerts'],
  'int-activepieces': ['Event Routers', 'CRM Sync', 'Scheduled Automations'],
  'int-utm-analytics': ['UTM Builder', 'Click Attribution', 'GitHub Referrer Sync'],
  'int-llm-provider': ['Multi-Model Routing', 'Critic Loop', 'Structured JSON'],
};

const CATALOG_SUPPLEMENTS: CatalogSupplement[] = [
  {
    id: 'int-asset-storage',
    displayName: 'Asset Storage (S3 / R2)',
    group: 'design',
    capabilities: INTEGRATION_CAPABILITIES['int-asset-storage'],
    usageSummary: 'Phase 1 local/simulated object store (142 MB demo assets)',
    defaultEndpoint: 'https://assets.auso.local/v1',
    isCatalogOnly: true,
  },
  {
    id: 'int-activepieces',
    displayName: 'Activepieces',
    group: 'automation',
    capabilities: INTEGRATION_CAPABILITIES['int-activepieces'],
    usageSummary: 'Optional automation bridge — not configured',
    defaultEndpoint: 'https://cloud.activepieces.com/api/v1',
    isCatalogOnly: true,
  },
  {
    id: 'int-utm-analytics',
    displayName: 'UTM & Attribution Tracker',
    group: 'analytics',
    capabilities: INTEGRATION_CAPABILITIES['int-utm-analytics'],
    usageSummary: 'Active across 5 repositories & 18 tracked campaign links',
    defaultEndpoint: 'https://track.auso.local/utm',
    isCatalogOnly: true,
  },
];

function resolveGroupForIntegration(integration: Integration): IntegrationGroupId {
  switch (integration.id) {
    case 'int-github':
    case 'int-github-actions':
    case 'int-postgresql':
    case 'int-redis':
      return 'dev_data';
    case 'int-stitch':
    case 'int-asset-storage':
      return 'design';
    case 'int-instagram':
    case 'int-x':
    case 'int-reddit':
      return 'social';
    case 'int-n8n':
    case 'int-activepieces':
      return 'automation';
    case 'int-utm-analytics':
      return 'analytics';
    case 'int-llm-provider':
      return 'ai';
    default:
      if (integration.category === 'source') return 'dev_data';
      if (integration.category === 'design') return 'design';
      if (integration.category === 'publishing') return 'social';
      if (integration.category === 'analytics') return 'analytics';
      return 'ai';
  }
}

interface DisplayIntegration extends Integration {
  group: IntegrationGroupId;
  capabilities: string[];
  isCatalogOnly?: boolean;
}

function formatConfigEntries(summary: Record<string, string | boolean | number>): Array<[string, string]> {
  return Object.entries(summary).map(([key, val]) => [
    key.replace(/([A-Z])/g, ' $1').replace(/^./, (s) => s.toUpperCase()),
    typeof val === 'boolean' ? (val ? 'Enabled' : 'Disabled') : String(val),
  ]);
}

function formatTimestamp(iso: string | null): string {
  if (!iso) return 'Never';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function IntegrationsPage() {
  const services = useServices();

  const [integrations, setIntegrations] = useState<Integration[]>([]);
  const [serviceSimulated, setServiceSimulated] = useState<boolean>(true);
  const [logs, setLogs] = useState<IntegrationLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<IntegrationStatus | 'all'>('all');
  const [testingId, setTestingId] = useState<string | null>(null);
  const [testResults, setTestResults] = useState<Record<string, IntegrationTestResult>>({});

  // Safe Credential & Endpoint Configuration Modal state
  const [editingTarget, setEditingTarget] = useState<DisplayIntegration | null>(null);
  const [endpointDraft, setEndpointDraft] = useState('');
  const [configKey1, setConfigKey1] = useState('');
  const [configVal1, setConfigVal1] = useState('');
  const [simulatedDraft, setSimulatedDraft] = useState(true);
  const [savingConfig, setSavingConfig] = useState(false);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);

  // Uncontrolled refs for secret inputs so secrets are NEVER stored in React state
  const apiKeyInputRef = useRef<HTMLInputElement | null>(null);
  const webhookSecretInputRef = useRef<HTMLInputElement | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [intRes, logRes] = await Promise.all([
        services.integrations.listIntegrations(),
        services.integrations.getLogs(undefined, 12),
      ]);
      if (intRes.error) {
        setError(intRes.error);
      } else {
        setIntegrations(intRes.data);
        setServiceSimulated(intRes.simulated);
      }
      if (!logRes.error) {
        setLogs(logRes.data);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unexpected error loading integrations');
    } finally {
      setLoading(false);
    }
  }, [services]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const displayIntegrations = useMemo<DisplayIntegration[]>(() => {
    const existingIds = new Set(integrations.map((i) => i.id));
    const base: DisplayIntegration[] = integrations.map((item) => ({
      ...item,
      group: resolveGroupForIntegration(item),
      capabilities: INTEGRATION_CAPABILITIES[item.id] ?? ['API Adapter'],
    }));

    const supplements: DisplayIntegration[] = CATALOG_SUPPLEMENTS.filter(
      (s) => !existingIds.has(s.id),
    ).map((s) => ({
      id: s.id,
      provider: s.group === 'design' ? 'google_stitch' : s.group === 'analytics' ? 'utm_tracker' : 'llm_provider',
      displayName: s.displayName,
      category: s.group === 'design' ? 'design' : s.group === 'analytics' ? 'analytics' : 'ai',
      status: s.id === 'int-activepieces' ? 'disconnected' : 'simulated',
      isConfigured: s.id !== 'int-activepieces',
      isSimulated: true,
      endpointUrl: s.defaultEndpoint,
      lastTestedAt: s.id === 'int-activepieces' ? null : '2026-12-30T11:50:00Z',
      lastError: null,
      configSummary: {
        mode: s.id === 'int-activepieces' ? 'Unconfigured' : 'Phase 1 Simulated',
        notes: s.usageSummary,
      },
      createdAt: '2026-04-12T10:00:00Z',
      updatedAt: '2026-12-30T11:50:00Z',
      group: s.group,
      capabilities: s.capabilities,
      isCatalogOnly: s.isCatalogOnly,
    }));

    return [...base, ...supplements].filter((item) =>
      statusFilter === 'all' ? true : item.status === statusFilter,
    );
  }, [integrations, statusFilter]);

  const counts = useMemo(() => {
    const all = displayIntegrations;
    const isItemSimulated = (i: DisplayIntegration) => i.isSimulated || serviceSimulated;
    return {
      total: all.length,
      liveConnected: all.filter((i) => i.status === 'connected' && !isItemSimulated(i)).length,
      connectedSimulated: all.filter((i) => i.status === 'connected' && isItemSimulated(i)).length,
      simulated: all.filter((i) => isItemSimulated(i)).length,
      issues: all.filter((i) => i.status === 'degraded' || i.status === 'error').length,
    };
  }, [displayIntegrations, serviceSimulated]);

  const handleTestConnection = async (item: DisplayIntegration) => {
    setTestingId(item.id);
    setError(null);
    try {
      if (item.isCatalogOnly) {
        const simulatedResult: IntegrationTestResult = {
          integrationId: item.id,
          provider: item.provider,
          success: true,
          latencyMs: 24,
          message: `Simulated check passed for ${item.displayName} (Phase 1 catalog adapter).`,
          checkedAt: new Date().toISOString(),
        };
        setTestResults((prev) => ({ ...prev, [item.id]: simulatedResult }));
        return;
      }

      const res = await services.integrations.testConnection(item.id);
      if (res.error) {
        setError(res.error);
      } else {
        setTestResults((prev) => ({ ...prev, [item.id]: res.data }));
        await loadData();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to test integration connection');
    } finally {
      setTestingId(null);
    }
  };

  const openConfigModal = (item: DisplayIntegration) => {
    setEditingTarget(item);
    setEndpointDraft(item.endpointUrl ?? '');
    const firstEntry = Object.entries(item.configSummary)[0];
    setConfigKey1(firstEntry ? firstEntry[0] : 'environment');
    setConfigVal1(firstEntry ? String(firstEntry[1]) : 'phase-1-demo');
    setSimulatedDraft(item.isSimulated);
    setSaveNotice(null);
    if (apiKeyInputRef.current) apiKeyInputRef.current.value = '';
    if (webhookSecretInputRef.current) webhookSecretInputRef.current.value = '';
  };

  const closeConfigModal = () => {
    // Clear uncontrolled secret inputs immediately on close
    if (apiKeyInputRef.current) apiKeyInputRef.current.value = '';
    if (webhookSecretInputRef.current) webhookSecretInputRef.current.value = '';
    setEditingTarget(null);
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTarget) return;

    setSavingConfig(true);
    setSaveNotice(null);

    const hasNewCredential = Boolean(
      apiKeyInputRef.current?.value.trim() || webhookSecretInputRef.current?.value.trim(),
    );

    // Clear secret DOM values immediately; never store or log them
    if (apiKeyInputRef.current) apiKeyInputRef.current.value = '';
    if (webhookSecretInputRef.current) webhookSecretInputRef.current.value = '';

    try {
      const nextSummary: Record<string, string | boolean | number> = {
        ...editingTarget.configSummary,
        ...(configKey1.trim() ? { [configKey1.trim()]: configVal1.trim() } : {}),
        credentialConfigured: hasNewCredential || editingTarget.isConfigured,
      };

      if (!editingTarget.isCatalogOnly) {
        const res = await services.integrations.configureIntegration({
          integrationId: editingTarget.id,
          endpointUrl: endpointDraft.trim() || null,
          configSummary: nextSummary,
          isSimulated: simulatedDraft,
        });
        if (res.error) {
          setSaveNotice(res.error);
          return;
        }
        await loadData();
      }

      setSaveNotice(
        'Configuration saved in Phase 1 simulated mode. Any secret input was validated locally and discarded from browser memory.',
      );
      setTimeout(() => {
        closeConfigModal();
      }, 900);
    } finally {
      setSavingConfig(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Integrations"
        description="Manage source repositories, design adapters, publishing channels, automation bridges, analytics, and pluggable LLM providers."
        badge={<ProvenanceBadge provenance="demo" />}
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              icon={<RefreshCw className="h-3.5 w-3.5" />}
              onClick={() => void loadData()}
              loading={loading}
            >
              Refresh Status
            </Button>
          </div>
        }
      />

      {/* Summary & Filter Strip */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="neutral">Total: {counts.total}</Badge>
          <Badge variant={counts.liveConnected > 0 ? 'success' : 'neutral'} dot>
            Live Server: {counts.liveConnected}
          </Badge>
          <Badge variant="info" dot>
            Simulated / Demo: {counts.simulated}
            {counts.connectedSimulated > 0 ? ` (${counts.connectedSimulated} active)` : ''}
          </Badge>
          {counts.issues > 0 && (
            <Badge variant="warning" dot>
              Degraded / Error: {counts.issues}
            </Badge>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(['all', 'connected', 'simulated', 'degraded', 'disconnected'] as const).map(
            (status) => (
              <Button
                key={status}
                size="sm"
                variant={statusFilter === status ? 'primary' : 'ghost'}
                onClick={() => setStatusFilter(status)}
              >
                {status === 'all' ? 'All' : status.charAt(0).toUpperCase() + status.slice(1)}
              </Button>
            ),
          )}
        </div>
      </div>

      {/* Security / Phase 1 Simulation Notice */}
      <Card className="border-[var(--status-info)]/30 bg-[var(--status-info)]/5">
        <CardContent className="flex items-start gap-3 py-3">
          <ShieldCheck className="h-4 w-4 shrink-0 text-[var(--status-info)] mt-0.5" />
          <div className="text-xs text-[var(--text-secondary)] leading-relaxed">
            <span className="font-semibold text-[var(--text-primary)]">
              Phase 1 Safe Credential Boundary:
            </span>{' '}
            All external integrations run through simulated/mock adapters in Phase 1. API keys
            and tokens entered in configuration modals are never persisted to browser state,
            localStorage, or logs.
          </div>
        </CardContent>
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

      {/* Grouped Integration Cards */}
      {!loading && displayIntegrations.length === 0 ? (
        <EmptyState
          icon={<GitBranch className="h-5 w-5" />}
          title="No integrations match this filter"
          description="Clear the status filter to inspect all configured and available Phase 1 adapters."
          action={
            <Button size="sm" variant="secondary" onClick={() => setStatusFilter('all')}>
              Show all integrations
            </Button>
          }
        />
      ) : (
        <div className="space-y-6">
          {INTEGRATION_GROUPS.map((group) => {
            const items = displayIntegrations.filter((i) => i.group === group.id);
            if (items.length === 0) return null;
            const GroupIcon = group.Icon;

            return (
              <section key={group.id} className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <GroupIcon className="h-4 w-4 text-[var(--text-muted)]" />
                    <div>
                      <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                        {group.title}
                      </h2>
                      <p className="text-xs text-[var(--text-muted)]">{group.description}</p>
                    </div>
                  </div>
                  <Badge variant="neutral">{items.length}</Badge>
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {items.map((item) => {
                    const testResult = testResults[item.id];
                    const configEntries = formatConfigEntries(item.configSummary).slice(0, 3);

                    return (
                      <Card key={item.id} className="flex flex-col justify-between">
                        <CardHeader className="pb-3">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <CardTitle className="flex items-center gap-2">
                                <span className="truncate">{item.displayName}</span>
                              </CardTitle>
                              <CardDescription className="mt-0.5 font-mono text-[11px] truncate">
                                {item.endpointUrl ?? 'No endpoint configured'}
                              </CardDescription>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <StatusPill status={item.status} />
                              <ProvenanceBadge
                                provenance={
                                  item.isSimulated || serviceSimulated ? 'demo' : 'live'
                                }
                              />
                            </div>
                          </div>
                        </CardHeader>

                        <CardContent className="flex flex-1 flex-col justify-between gap-3 pt-3">
                          <div className="space-y-3">
                            {/* Capabilities */}
                            <div className="flex flex-wrap gap-1.5">
                              {item.capabilities.map((cap) => (
                                <Badge key={cap} variant="neutral">
                                  {cap}
                                </Badge>
                              ))}
                            </div>

                            {/* Usage / Config Summary */}
                            <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 p-2.5 space-y-1.5">
                              <div className="flex items-center justify-between text-[11px]">
                                <span className="text-[var(--text-muted)]">Adapter Mode</span>
                                <span className="font-medium text-[var(--text-primary)]">
                                  {item.isSimulated || serviceSimulated
                                    ? 'Simulated / Demo Adapter'
                                    : 'Live Server Connection'}
                                </span>
                              </div>
                              <div className="flex items-center justify-between text-[11px]">
                                <span className="text-[var(--text-muted)]">Last Tested</span>
                                <span className="font-mono text-[var(--text-secondary)]">
                                  {formatTimestamp(item.lastTestedAt)}
                                </span>
                              </div>
                              {configEntries.map(([k, v]) => (
                                <div
                                  key={k}
                                  className="flex items-center justify-between gap-2 text-[11px]"
                                >
                                  <span className="text-[var(--text-muted)] truncate">{k}</span>
                                  <span className="font-mono text-[var(--text-secondary)] truncate">
                                    {v}
                                  </span>
                                </div>
                              ))}
                            </div>

                            {/* Errors */}
                            {item.lastError && (
                              <div className="flex items-start gap-2 rounded-md border border-[var(--status-danger)]/30 bg-[var(--status-danger)]/10 p-2.5 text-[11px] text-[var(--status-danger)]">
                                <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                                <span className="leading-relaxed">{item.lastError}</span>
                              </div>
                            )}

                            {/* Inline Test Result */}
                            {testResult && (
                              <div className="flex items-start gap-2 rounded-md border border-[var(--status-success)]/30 bg-[var(--status-success)]/10 p-2.5 text-[11px] text-[var(--status-success)]">
                                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                                <span className="leading-relaxed">
                                  {testResult.message}
                                  {testResult.latencyMs !== null && ` (${testResult.latencyMs}ms)`}
                                </span>
                              </div>
                            )}
                          </div>

                          <div className="flex items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3">
                            <Button
                              size="sm"
                              variant="secondary"
                              icon={<KeyRound className="h-3.5 w-3.5" />}
                              onClick={() => openConfigModal(item)}
                            >
                              Configure
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              loading={testingId === item.id}
                              onClick={() => void handleTestConnection(item)}
                            >
                              Test Connection
                            </Button>
                          </div>
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {/* Recent Integration Activity Logs */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Terminal className="h-4 w-4 text-[var(--text-muted)]" />
              <CardTitle>Recent Adapter Logs</CardTitle>
            </div>
            <Badge variant="neutral">{logs.length} entries</Badge>
          </div>
          <CardDescription>
            Sanitized connection checks and configuration events (no credentials logged).
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {logs.length === 0 ? (
            <div className="p-4 text-xs text-[var(--text-muted)]">No integration logs yet.</div>
          ) : (
            <div className="divide-y divide-[var(--border-subtle)]">
              {logs.map((log) => (
                <div
                  key={log.id}
                  className="flex flex-col gap-1 px-4 py-2.5 text-xs sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Badge
                      variant={
                        log.level === 'error'
                          ? 'danger'
                          : log.level === 'warn'
                            ? 'warning'
                            : 'info'
                      }
                    >
                      {log.level.toUpperCase()}
                    </Badge>
                    <span className="font-mono text-[11px] text-[var(--text-muted)]">
                      {log.provider}
                    </span>
                    <span className="text-[var(--text-primary)] truncate">{log.message}</span>
                  </div>
                  <div className="flex items-center gap-3 shrink-0 font-mono text-[11px] text-[var(--text-muted)]">
                    {log.durationMs !== null && <span>{log.durationMs}ms</span>}
                    <span>{formatTimestamp(log.timestamp)}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Safe Credential Configuration Modal */}
      <Modal
        open={Boolean(editingTarget)}
        onClose={closeConfigModal}
        title={editingTarget ? `Configure ${editingTarget.displayName}` : 'Configure Integration'}
        description="Safe Phase 1 adapter configuration. Secrets are never stored in browser state."
        size="md"
      >
        {editingTarget && (
          <form onSubmit={(e) => void handleSaveConfig(e)} className="space-y-4">
            <div className="flex items-start gap-2.5 rounded-md border border-[var(--status-info)]/30 bg-[var(--status-info)]/10 p-3 text-xs text-[var(--text-secondary)]">
              <Layers className="h-4 w-4 shrink-0 text-[var(--status-info)] mt-0.5" />
              <div>
                <p className="font-medium text-[var(--text-primary)]">
                  Simulated in Phase 1
                </p>
                <p className="mt-0.5 text-[11px] leading-relaxed">
                  Credentials entered below are write-only, never persisted to React state or
                  localStorage, and cleared immediately on submit.
                </p>
              </div>
            </div>

            <Input
              label="Endpoint URL"
              value={endpointDraft}
              onChange={(e) => setEndpointDraft(e.target.value)}
              placeholder="https://api.example.com/v1"
              hint="Non-sensitive base endpoint for adapter routing."
            />

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Input
                label="Config Property"
                value={configKey1}
                onChange={(e) => setConfigKey1(e.target.value)}
                placeholder="primaryModel"
              />
              <Input
                label="Config Value"
                value={configVal1}
                onChange={(e) => setConfigVal1(e.target.value)}
                placeholder="claude-sonnet-4"
              />
            </div>

            <Input
              ref={apiKeyInputRef}
              type="password"
              autoComplete="off"
              label="API Key / OAuth Token (Write-Only)"
              placeholder="••••••••••••••••••••••••"
              hint="Never stored in browser state or logged (Phase 1 simulated)."
            />

            <Input
              ref={webhookSecretInputRef}
              type="password"
              autoComplete="off"
              label="Webhook Signing Secret (Optional, Write-Only)"
              placeholder="••••••••••••••••"
            />

            <Toggle
              checked={serviceSimulated ? true : simulatedDraft}
              disabled={serviceSimulated}
              onChange={setSimulatedDraft}
              label="Use Phase 1 Simulated Adapter"
              description={
                serviceSimulated
                  ? 'Locked to simulated/demo mode in Phase 1 (no live server-side adapter backend).'
                  : 'Route calls through the deterministic mock adapter instead of live network endpoints.'
              }
            />

            {saveNotice && (
              <div className="rounded-md border border-[var(--status-success)]/30 bg-[var(--status-success)]/10 p-2.5 text-xs text-[var(--status-success)]">
                {saveNotice}
              </div>
            )}

            <div className="flex items-center justify-end gap-2 border-t border-[var(--border-subtle)] pt-3">
              <Button variant="ghost" onClick={closeConfigModal}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" loading={savingConfig}>
                Save Configuration
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
