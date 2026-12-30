import type {
  AgentTask,
  Campaign,
  ContentItem,
  IntegrationLog,
  Notification,
  ProjectEvent,
  PublishedPost,
  Repository,
  WorkflowExecution,
} from '@/types/domain';

export type ActivityCategory =
  | 'repository'
  | 'campaign'
  | 'content'
  | 'agent'
  | 'publishing'
  | 'system';

export type ActivitySeverity = 'info' | 'success' | 'warning' | 'error';

export interface UnifiedActivityEvent {
  id: string;
  category: ActivityCategory;
  severity: ActivitySeverity;
  repositoryId: string | null;
  repositoryName: string | null;
  title: string;
  description: string;
  actor: string;
  timestamp: string;
  statusLabel?: string;
  sourceUrl?: string | null;
}

export function formatRelativeTime(iso: string): string {
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return iso;
  const diffMs = Date.now() - ts;
  const diffMins = Math.floor(diffMs / 60_000);
  if (diffMins < 1) return 'just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 30) return `${diffDays}d ago`;
  return new Date(ts).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });
}

export function formatShortDate(iso: string): string {
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return iso;
  return new Date(ts).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });
}

export interface BuildActivityInput {
  repositories: Repository[];
  repoEvents: ProjectEvent[];
  campaigns?: Campaign[];
  contentItems?: ContentItem[];
  workflowExecutions: WorkflowExecution[];
  agentTasks?: AgentTask[];
  publishedPosts: PublishedPost[];
  integrationLogs: IntegrationLog[];
  notifications: Notification[];
}

/**
 * Merges heterogeneous domain events into a single reverse-chronological activity stream.
 */
export function buildUnifiedActivityStream(
  input: BuildActivityInput,
): UnifiedActivityEvent[] {
  const repoById = new Map(input.repositories.map((r) => [r.id, r]));
  const getRepoName = (id: string | null) =>
    id ? repoById.get(id)?.fullName ?? repoById.get(id)?.name ?? null : null;

  const events: UnifiedActivityEvent[] = [];

  for (const ev of input.repoEvents) {
    events.push({
      id: `repo-${ev.id}`,
      category: 'repository',
      severity: ev.significanceScore >= 80 ? 'success' : 'info',
      repositoryId: ev.repositoryId,
      repositoryName: getRepoName(ev.repositoryId),
      title: ev.title,
      description: ev.summary,
      actor: 'github-watcher',
      timestamp: ev.occurredAt,
      statusLabel: ev.status,
      sourceUrl: ev.sourceUrl,
    });
  }

  for (const wf of input.workflowExecutions) {
    const severity: ActivitySeverity =
      wf.status === 'failed'
        ? 'error'
        : wf.status === 'completed'
          ? 'success'
          : wf.status === 'paused'
            ? 'warning'
            : 'info';
    events.push({
      id: `wf-${wf.id}`,
      category: 'agent',
      severity,
      repositoryId: wf.repositoryId,
      repositoryName: getRepoName(wf.repositoryId),
      title: wf.name,
      description: `Workflow (${wf.triggerType.replace(/_/g, ' ')}) — step ${Math.min(wf.currentStepIndex + 1, wf.steps.length)} of ${wf.steps.length}`,
      actor: 'central_orchestrator',
      timestamp: wf.completedAt ?? wf.updatedAt ?? wf.startedAt,
      statusLabel: wf.status,
    });
  }

  for (const task of input.agentTasks ?? []) {
    const severity: ActivitySeverity =
      task.status === 'failed'
        ? 'error'
        : task.status === 'completed'
          ? 'success'
          : task.status === 'awaiting_review'
            ? 'warning'
            : 'info';
    events.push({
      id: `task-${task.id}`,
      category: 'agent',
      severity,
      repositoryId: task.repositoryId,
      repositoryName: getRepoName(task.repositoryId),
      title: task.title,
      description: task.outputSummary ?? task.errorMessage ?? task.inputSummary,
      actor: task.agentRole,
      timestamp: task.completedAt ?? task.startedAt ?? task.updatedAt,
      statusLabel: task.status,
    });
  }

  for (const camp of input.campaigns ?? []) {
    events.push({
      id: `camp-${camp.id}`,
      category: 'campaign',
      severity: camp.status === 'active' ? 'success' : camp.status === 'paused' ? 'warning' : 'info',
      repositoryId: camp.repositoryId,
      repositoryName: getRepoName(camp.repositoryId),
      title: `Campaign: ${camp.name}`,
      description: `${camp.category.replace(/_/g, ' ')} • ${camp.publishedPostCount}/${camp.budgetedPostCount} posts published`,
      actor: 'campaign_strategy',
      timestamp: camp.updatedAt,
      statusLabel: camp.status,
    });
  }

  for (const item of input.contentItems ?? []) {
    const severity: ActivitySeverity =
      item.status === 'failed'
        ? 'error'
        : item.status === 'published'
          ? 'success'
          : item.requiresApproval && !item.approvedAt
            ? 'warning'
            : 'info';
    events.push({
      id: `content-${item.id}`,
      category: 'content',
      severity,
      repositoryId: item.repositoryId,
      repositoryName: getRepoName(item.repositoryId),
      title: item.title,
      description: `${item.format.replace(/_/g, ' ')} • ${item.targetPlatforms.join(', ')}`,
      actor: 'content_pipeline',
      timestamp: item.updatedAt,
      statusLabel: item.status,
    });
  }

  for (const post of input.publishedPosts) {
    events.push({
      id: `pub-${post.id}`,
      category: 'publishing',
      severity: post.status === 'live' ? 'success' : 'info',
      repositoryId: post.repositoryId,
      repositoryName: getRepoName(post.repositoryId),
      title: `Published to ${post.platform.toUpperCase()}`,
      description: post.publishedCopy.slice(0, 140) + (post.publishedCopy.length > 140 ? '…' : ''),
      actor: 'publishing_agent',
      timestamp: post.publishedAt,
      statusLabel: post.status,
      sourceUrl: post.externalUrl,
    });
  }

  for (const log of input.integrationLogs) {
    const severity: ActivitySeverity =
      log.level === 'error' ? 'error' : log.level === 'warn' ? 'warning' : 'info';
    events.push({
      id: `log-${log.id}`,
      category: 'system',
      severity,
      repositoryId: null,
      repositoryName: null,
      title: `Integration log (${log.provider})`,
      description: log.message,
      actor: log.provider,
      timestamp: log.timestamp,
      statusLabel: log.level,
    });
  }

  for (const notif of input.notifications) {
    const catMap: Record<Notification['category'], ActivityCategory> = {
      approval: 'content',
      publishing: 'publishing',
      github: 'repository',
      agent: 'agent',
      system: 'system',
    };
    events.push({
      id: `notif-${notif.id}`,
      category: catMap[notif.category] ?? 'system',
      severity: notif.severity,
      repositoryId: null,
      repositoryName: null,
      title: notif.title,
      description: notif.message,
      actor: 'system_notifier',
      timestamp: notif.createdAt,
      statusLabel: notif.status,
    });
  }

  return events.sort(
    (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime(),
  );
}
