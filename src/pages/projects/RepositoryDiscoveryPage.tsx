import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  FolderGit2,
  Github,
  Lock,
  Plug,
  PowerOff,
  Radar,
  RefreshCw,
  ShieldAlert,
  Unlock,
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
  PageHeader,
  ProvenanceBadge,
  Select,
  StatusPill,
  Toggle,
} from '@/components/ui';
import { useServices } from '@/context/ServicesContext';
import type {
  GitHubConnectionStatus,
  ProjectEvent,
  ProjectEventType,
  Repository,
} from '@/types/domain';

const EVENT_TYPE_OPTIONS: { value: ProjectEventType | 'all'; label: string }[] = [
  { value: 'all', label: 'All event types' },
  { value: 'release', label: 'Release' },
  { value: 'push', label: 'Push' },
  { value: 'pull_request_merged', label: 'PR Merged' },
  { value: 'milestone_reached', label: 'Milestone Reached' },
  { value: 'star_spike', label: 'Star Spike' },
  { value: 'issue_trending', label: 'Issue Trending' },
  { value: 'readme_updated', label: 'README Updated' },
];

function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getVisibilityVariant(visibility: Repository['visibility']) {
  if (visibility === 'public') return 'info' as const;
  if (visibility === 'private') return 'warning' as const;
  return 'neutral' as const;
}

export function RepositoryDiscoveryPage() {
  const services = useServices();

  const [connection, setConnection] = useState<GitHubConnectionStatus | null>(null);
  const [repositories, setRepositories] = useState<Repository[]>([]);
  const [events, setEvents] = useState<ProjectEvent[]>([]);

  const [loading, setLoading] = useState(true);
  const [connecting, setConnecting] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Simulated connection & scan options
  const [demoUsername, setDemoUsername] = useState('auso-demo-org');
  const [includePrivate, setIncludePrivate] = useState(true);
  const [eventRepoFilter, setEventRepoFilter] = useState<string>('all');
  const [eventTypeFilter, setEventTypeFilter] = useState<ProjectEventType | 'all'>('all');

  const loadInitialState = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [statusRes, reposRes, eventsRes] = await Promise.all([
        services.github.getConnectionStatus(),
        services.repositories.list(),
        services.github.getRepoEvents({ limit: 30 }),
      ]);

      if (statusRes.error) setError(statusRes.error);
      else setConnection(statusRes.data);

      if (!reposRes.error) setRepositories(reposRes.data);
      if (!eventsRes.error) setEvents(eventsRes.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load GitHub discovery state.');
    } finally {
      setLoading(false);
    }
  }, [services]);

  useEffect(() => {
    void loadInitialState();
  }, [loadInitialState]);

  const handleConnect = useCallback(async () => {
    setConnecting(true);
    setError(null);
    try {
      const res = await services.github.connect({
        mode: 'demo',
        username: demoUsername.trim() || 'auso-demo-org',
        scopes: ['repo:read', 'metadata:read'],
      });
      if (res.error) {
        setError(res.error);
      } else {
        setConnection(res.data);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to connect GitHub.');
    } finally {
      setConnecting(false);
    }
  }, [services, demoUsername]);

  const handleDisconnect = useCallback(async () => {
    setConnecting(true);
    setError(null);
    try {
      const res = await services.github.disconnect();
      if (res.error) {
        setError(res.error);
      } else {
        setConnection(res.data);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to disconnect GitHub.');
    } finally {
      setConnecting(false);
    }
  }, [services]);

  const handleScanRepositories = useCallback(async () => {
    setScanning(true);
    setError(null);
    try {
      const [scanRes, statusRes, eventsRes] = await Promise.all([
        services.github.scanRepositories({
          includePrivate,
          forceRefresh: true,
        }),
        services.github.getConnectionStatus(),
        services.github.getRepoEvents({ limit: 30 }),
      ]);

      if (scanRes.error) {
        setError(scanRes.error);
      } else {
        setRepositories(scanRes.data);
      }
      if (!statusRes.error) setConnection(statusRes.data);
      if (!eventsRes.error) setEvents(eventsRes.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to scan repositories.');
    } finally {
      setScanning(false);
    }
  }, [services, includePrivate]);

  const handleToggleExclude = useCallback(
    async (repo: Repository, excluded: boolean) => {
      setError(null);
      try {
        const res = await services.repositories.excludeRepository(repo.id, excluded);
        if (res.error) {
          setError(res.error);
        } else {
          setRepositories((prev) =>
            prev.map((item) => (item.id === repo.id ? res.data : item)),
          );
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to update exclusion state.');
      }
    },
    [services],
  );

  const handleTogglePromotion = useCallback(
    async (repo: Repository, enabled: boolean) => {
      setError(null);
      try {
        const res = await services.repositories.togglePromotion(repo.id, enabled);
        if (res.error) {
          setError(res.error);
        } else {
          setRepositories((prev) =>
            prev.map((item) => (item.id === repo.id ? res.data : item)),
          );
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to update promotion toggle.');
      }
    },
    [services],
  );

  const repoNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const r of repositories) {
      map.set(r.id, r.fullName);
    }
    return map;
  }, [repositories]);

  const repoFilterOptions = useMemo(
    () => [
      { value: 'all', label: 'All repositories' },
      ...repositories.map((r) => ({ value: r.id, label: r.fullName })),
    ],
    [repositories],
  );

  const filteredEvents = useMemo(() => {
    return events.filter((ev) => {
      if (eventRepoFilter !== 'all' && ev.repositoryId !== eventRepoFilter) return false;
      if (eventTypeFilter !== 'all' && ev.type !== eventTypeFilter) return false;
      return true;
    });
  }, [events, eventRepoFilter, eventTypeFilter]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Repository Discovery"
        description="Connect GitHub (Simulated/Demo), scan repositories, control include/exclude and promotion eligibility, and monitor repository activity."
        badge={
          <ProvenanceBadge
            provenance={
              connection?.provenance === 'live' ? 'demo' : (connection?.provenance ?? 'demo')
            }
          />
        }
        actions={
          <Button
            variant="primary"
            size="sm"
            icon={<Radar className="h-3.5 w-3.5" />}
            loading={scanning}
            disabled={!connection?.connected}
            onClick={() => void handleScanRepositories()}
          >
            Scan Repositories
          </Button>
        }
      />

      {error && (
        <div
          role="alert"
          className="flex items-center justify-between rounded-lg border border-[var(--status-danger)]/30 bg-[var(--status-danger)]/10 px-4 py-3 text-xs text-[var(--status-danger)]"
        >
          <span>{error}</span>
          <Button variant="ghost" size="sm" onClick={() => void loadInitialState()}>
            Retry
          </Button>
        </div>
      )}

      {/* GitHub Connection Status Card */}
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)]">
              <Github className="h-4 w-4 text-[var(--text-primary)]" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <CardTitle>GitHub Connection</CardTitle>
                <StatusPill status={connection?.connected ? 'connected' : 'disconnected'} />
                <Badge variant="info">Simulated / Demo</Badge>
              </div>
              <CardDescription className="mt-0.5">
                Simulated/Demo mode — no real OAuth token or PAT is stored in your browser.
              </CardDescription>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {connection?.connected ? (
              <>
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<RefreshCw className="h-3.5 w-3.5" />}
                  loading={scanning}
                  onClick={() => void handleScanRepositories()}
                >
                  Scan Repositories
                </Button>
                <Button
                  variant="danger"
                  size="sm"
                  icon={<PowerOff className="h-3.5 w-3.5" />}
                  loading={connecting}
                  onClick={() => void handleDisconnect()}
                >
                  Disconnect
                </Button>
              </>
            ) : (
              <Button
                variant="primary"
                size="sm"
                icon={<Plug className="h-3.5 w-3.5" />}
                loading={connecting}
                onClick={() => void handleConnect()}
              >
                Connect Demo GitHub
              </Button>
            )}
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-4 text-xs">
            <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/40 p-2.5">
              <span className="text-[11px] text-[var(--text-muted)]">Account / Org</span>
              <p className="mt-0.5 font-mono font-medium text-[var(--text-primary)]">
                {connection?.username ?? 'Not connected'}
              </p>
            </div>
            <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/40 p-2.5">
              <span className="text-[11px] text-[var(--text-muted)]">Scopes</span>
              <p className="mt-0.5 font-mono text-[var(--text-primary)]">
                {connection?.scopes.length ? connection.scopes.join(', ') : '—'}
              </p>
            </div>
            <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/40 p-2.5">
              <span className="text-[11px] text-[var(--text-muted)]">Rate Limit Remaining</span>
              <p className="mt-0.5 font-mono tabular-nums text-[var(--text-primary)]">
                {connection?.rateLimitRemaining !== null &&
                connection?.rateLimitRemaining !== undefined
                  ? connection.rateLimitRemaining.toLocaleString()
                  : '—'}
              </p>
            </div>
            <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/40 p-2.5">
              <span className="text-[11px] text-[var(--text-muted)]">Last Synced</span>
              <p className="mt-0.5 tabular-nums text-[var(--text-primary)]">
                {formatDateTime(connection?.lastSyncedAt)}
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-3 border-t border-[var(--border-subtle)] pt-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2 max-w-xs w-full">
              <Input
                value={demoUsername}
                onChange={(e) => setDemoUsername(e.target.value)}
                placeholder="Simulated org or username"
                disabled={connection?.connected}
                aria-label="Simulated GitHub username"
              />
            </div>
            <Toggle
              checked={includePrivate}
              onChange={setIncludePrivate}
              label="Include private repositories in scan"
              description="Simulated scan filter for private visibility repos"
            />
          </div>
        </CardContent>
      </Card>

      {/* Discovered Repositories List */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-2">
            <div>
              <CardTitle>Discovered Repositories ({repositories.length})</CardTitle>
              <CardDescription>
                Control which discovered repositories are included in AUSO and enabled for promotion.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="divide-y divide-[var(--border-subtle)] p-0">
          {loading && repositories.length === 0 ? (
            <div className="py-10 text-center text-xs text-[var(--text-muted)]">
              Loading discovered repositories...
            </div>
          ) : repositories.length === 0 ? (
            <div className="p-4">
              <EmptyState
                icon={<FolderGit2 className="h-5 w-5" />}
                title="No repositories discovered"
                description="Connect your simulated GitHub account and click Scan Repositories."
              />
            </div>
          ) : (
            repositories.map((repo) => (
              <div
                key={repo.id}
                className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-medium text-[var(--text-primary)]">
                      {repo.fullName}
                    </span>
                    <Badge variant={getVisibilityVariant(repo.visibility)}>
                      {repo.visibility === 'private' ? (
                        <Lock className="h-3 w-3" aria-hidden="true" />
                      ) : (
                        <Unlock className="h-3 w-3" aria-hidden="true" />
                      )}
                      {repo.visibility}
                    </Badge>
                    <StatusPill status={repo.promotionStatus} />
                    {repo.primaryLanguage && (
                      <Badge variant="neutral">{repo.primaryLanguage}</Badge>
                    )}
                  </div>
                  <p className="text-xs text-[var(--text-secondary)] line-clamp-1">
                    {repo.description || 'No description'}
                  </p>
                  <div className="flex items-center gap-3 text-[11px] text-[var(--text-muted)] tabular-nums">
                    <span>Branch: {repo.defaultBranch}</span>
                    <span>Stars: {repo.stars.toLocaleString()}</span>
                    <span>Last commit: {formatDateTime(repo.lastCommitAt)}</span>
                  </div>
                </div>

                <div className="flex items-center gap-5 shrink-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-[var(--text-secondary)]">
                      {repo.excluded ? 'Excluded' : 'Included'}
                    </span>
                    <Toggle
                      checked={!repo.excluded}
                      onChange={(included) => void handleToggleExclude(repo, !included)}
                      aria-label={`Include or exclude ${repo.fullName}`}
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-[var(--text-secondary)]">Promotion</span>
                    <Toggle
                      checked={repo.promotionEnabled}
                      disabled={repo.excluded}
                      onChange={(enabled) => void handleTogglePromotion(repo, enabled)}
                      aria-label={`Enable promotion for ${repo.fullName}`}
                    />
                  </div>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      {/* Repository Activity Monitoring */}
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-[var(--accent-primary)]" />
              Repository Activity Monitoring ({filteredEvents.length})
            </CardTitle>
            <CardDescription>
              Real-time simulated event stream of commits, releases, PR merges, and star spikes.
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={eventRepoFilter}
              onChange={(e) => setEventRepoFilter(e.target.value)}
              options={repoFilterOptions}
              className="w-48"
              aria-label="Filter events by repository"
            />
            <Select
              value={eventTypeFilter}
              onChange={(e) =>
                setEventTypeFilter(e.target.value as ProjectEventType | 'all')
              }
              options={EVENT_TYPE_OPTIONS}
              className="w-40"
              aria-label="Filter events by type"
            />
          </div>
        </CardHeader>

        <CardContent className="divide-y divide-[var(--border-subtle)] p-0">
          {filteredEvents.length === 0 ? (
            <div className="p-4">
              <EmptyState
                icon={<ShieldAlert className="h-5 w-5" />}
                title="No repository events"
                description="No activity events match the current repository or event type filter."
              />
            </div>
          ) : (
            filteredEvents.map((ev) => (
              <div
                key={ev.id}
                className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <Badge variant="default" className="font-mono text-[10px]">
                      {ev.type.replace(/_/g, ' ')}
                    </Badge>
                    <span className="text-xs font-medium text-[var(--text-primary)]">
                      {ev.title}
                    </span>
                    <span className="text-[11px] font-mono text-[var(--text-muted)]">
                      {repoNameById.get(ev.repositoryId) ?? ev.repositoryId}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--text-secondary)]">{ev.summary}</p>
                </div>

                <div className="flex items-center gap-3 shrink-0 text-xs">
                  <div className="flex items-center gap-1 font-mono tabular-nums text-[var(--text-secondary)]">
                    <CheckCircle2 className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                    <span>Score {ev.significanceScore}</span>
                  </div>
                  <StatusPill status={ev.status} />
                  <span className="text-[11px] text-[var(--text-muted)] tabular-nums">
                    {formatDateTime(ev.occurredAt)}
                  </span>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
