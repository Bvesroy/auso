import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Bot,
  ExternalLink,
  FilterX,
  GitBranch,
  RefreshCw,
  Search,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  EmptyState,
  Input,
  PageHeader,
  Select,
  StatusPill,
  Tabs,
} from '@/components/ui';
import { useServices } from '@/context/ServicesContext';
import type { Repository } from '@/types/domain';
import {
  buildUnifiedActivityStream,
  formatRelativeTime,
  type ActivityCategory,
  type ActivitySeverity,
  type UnifiedActivityEvent,
} from './activityUtils';

const SEVERITY_VARIANT: Record<ActivitySeverity, 'info' | 'success' | 'warning' | 'danger'> = {
  info: 'info',
  success: 'success',
  warning: 'warning',
  error: 'danger',
};

export function ActivityCentrePage() {
  const services = useServices();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [events, setEvents] = useState<UnifiedActivityEvent[]>([]);
  const [repositories, setRepositories] = useState<Repository[]>([]);

  const [categoryFilter, setCategoryFilter] = useState<'all' | ActivityCategory>('all');
  const [severityFilter, setSeverityFilter] = useState<'all' | ActivitySeverity>('all');
  const [projectFilter, setProjectFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const loadActivity = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [
        reposRes,
        repoEventsRes,
        campaignsRes,
        contentItemsRes,
        workflowsRes,
        tasksRes,
        publishedRes,
        logsRes,
        notificationsRes,
      ] = await Promise.all([
        services.repositories.list(),
        services.github.getRepoEvents({ limit: 100 }),
        services.campaigns.list(),
        services.content.listItems(),
        services.workflows.listExecutions(),
        services.agents.listTasks(),
        services.publishing.listPublishedPosts({ limit: 100 }),
        services.integrations.getLogs(undefined, 100),
        services.notifications.list(),
      ]);

      setRepositories(reposRes.data);
      setEvents(
        buildUnifiedActivityStream({
          repositories: reposRes.data,
          repoEvents: repoEventsRes.data,
          campaigns: campaignsRes.data,
          contentItems: contentItemsRes.data,
          workflowExecutions: workflowsRes.data,
          agentTasks: tasksRes.data,
          publishedPosts: publishedRes.data,
          integrationLogs: logsRes.data,
          notifications: notificationsRes.data,
        }),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load activity stream.');
    } finally {
      setLoading(false);
    }
  }, [services]);

  useEffect(() => {
    void loadActivity();
  }, [loadActivity]);

  const categoryCounts = useMemo(() => {
    const counts: Record<'all' | ActivityCategory, number> = {
      all: events.length,
      repository: 0,
      campaign: 0,
      content: 0,
      agent: 0,
      publishing: 0,
      system: 0,
    };
    for (const ev of events) {
      counts[ev.category] += 1;
    }
    return counts;
  }, [events]);

  const filteredEvents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return events.filter((ev) => {
      if (categoryFilter !== 'all' && ev.category !== categoryFilter) return false;
      if (severityFilter !== 'all' && ev.severity !== severityFilter) return false;
      if (projectFilter !== 'all' && ev.repositoryId !== projectFilter) return false;
      if (q) {
        const hay = `${ev.title} ${ev.description} ${ev.actor} ${ev.repositoryName ?? ''} ${ev.statusLabel ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [events, categoryFilter, severityFilter, projectFilter, searchQuery]);

  const hasActiveFilters =
    categoryFilter !== 'all' ||
    severityFilter !== 'all' ||
    projectFilter !== 'all' ||
    searchQuery.trim().length > 0;

  const resetFilters = () => {
    setCategoryFilter('all');
    setSeverityFilter('all');
    setProjectFilter('all');
    setSearchQuery('');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Activity Centre"
        description="Unified chronological stream of GitHub repository events, campaign & content updates, agent executions, and publishing logs."
        badge={
          <Badge variant="neutral">
            {filteredEvents.length} / {events.length} events
          </Badge>
        }
        actions={
          <Button
            variant="secondary"
            size="sm"
            icon={<RefreshCw className="h-3.5 w-3.5" />}
            loading={loading}
            onClick={() => void loadActivity()}
          >
            Refresh
          </Button>
        }
      />

      <Tabs
        activeTab={categoryFilter}
        onChange={(id) => setCategoryFilter(id as 'all' | ActivityCategory)}
        tabs={[
          { id: 'all', label: 'All Activity', count: categoryCounts.all },
          { id: 'repository', label: 'Repository', count: categoryCounts.repository },
          { id: 'campaign', label: 'Campaigns', count: categoryCounts.campaign },
          { id: 'content', label: 'Content', count: categoryCounts.content },
          { id: 'agent', label: 'Agents', count: categoryCounts.agent },
          { id: 'publishing', label: 'Publishing', count: categoryCounts.publishing },
          { id: 'system', label: 'System', count: categoryCounts.system },
        ]}
      />

      {/* Filter Controls */}
      <Card>
        <CardContent className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 items-end">
          <div className="relative">
            <Input
              label="Search Events"
              placeholder="Search title, actor, repo..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-8"
            />
            <Search
              className="pointer-events-none absolute left-2.5 bottom-2 h-3.5 w-3.5 text-[var(--text-muted)]"
              aria-hidden="true"
            />
          </div>

          <Select
            label="Severity"
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value as 'all' | ActivitySeverity)}
            options={[
              { value: 'all', label: 'All severities' },
              { value: 'info', label: 'Info' },
              { value: 'success', label: 'Success' },
              { value: 'warning', label: 'Warning' },
              { value: 'error', label: 'Error' },
            ]}
          />

          <Select
            label="Project / Repository"
            value={projectFilter}
            onChange={(e) => setProjectFilter(e.target.value)}
            options={[
              { value: 'all', label: 'All repositories' },
              ...repositories.map((repo) => ({
                value: repo.id,
                label: repo.fullName,
              })),
            ]}
          />

          <div className="flex items-center justify-end gap-2">
            {hasActiveFilters && (
              <Button
                variant="ghost"
                size="sm"
                icon={<FilterX className="h-3.5 w-3.5" />}
                onClick={resetFilters}
              >
                Clear filters
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {error ? (
        <EmptyState
          title="Failed to load activity stream"
          description={error}
          action={
            <Button variant="primary" onClick={() => void loadActivity()}>
              Retry
            </Button>
          }
        />
      ) : filteredEvents.length === 0 && !loading ? (
        <EmptyState
          icon={<Activity className="h-5 w-5" />}
          title="No matching activity events"
          description="Try widening your category, severity, project, or search filters."
          action={
            hasActiveFilters ? (
              <Button variant="secondary" onClick={resetFilters}>
                Reset Filters
              </Button>
            ) : undefined
          }
        />
      ) : (
        <Card>
          <CardContent className="divide-y divide-[var(--border-subtle)] p-0">
            {filteredEvents.map((ev) => (
              <div
                key={ev.id}
                className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-start sm:justify-between"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant={SEVERITY_VARIANT[ev.severity]} dot>
                      {ev.category}
                    </Badge>
                    {ev.repositoryName && (
                      <span className="inline-flex items-center gap-1 rounded bg-[var(--bg-elevated)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-secondary)]">
                        <GitBranch className="h-2.5 w-2.5" />
                        {ev.repositoryName}
                      </span>
                    )}
                    {ev.statusLabel && <StatusPill status={ev.statusLabel} />}
                  </div>
                  <h3 className="text-xs font-semibold text-[var(--text-primary)]">
                    {ev.title}
                  </h3>
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                    {ev.description}
                  </p>
                </div>

                <div className="flex shrink-0 items-center justify-between gap-4 sm:flex-col sm:items-end sm:gap-1">
                  <div className="text-right">
                    <div className="font-mono text-[11px] tabular-nums text-[var(--text-secondary)]">
                      {formatRelativeTime(ev.timestamp)}
                    </div>
                    <div className="font-mono text-[10px] tabular-nums text-[var(--text-muted)]">
                      {new Date(ev.timestamp).toLocaleString()}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 text-[11px] text-[var(--text-muted)]">
                    <span className="inline-flex items-center gap-1">
                      <Bot className="h-3 w-3" />
                      {ev.actor}
                    </span>
                    {ev.sourceUrl && (
                      <a
                        href={ev.sourceUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-0.5 text-[var(--accent-primary)] hover:underline"
                      >
                        <span>Open</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
