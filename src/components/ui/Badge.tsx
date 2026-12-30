import React from 'react';
import { Radio, FlaskConical, Gauge, HelpCircle } from 'lucide-react';
import type { MetricProvenance } from '@/types/domain';
import { cn } from './utils';

export type BadgeVariant = 'default' | 'success' | 'warning' | 'danger' | 'info' | 'neutral';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
  dot?: boolean;
}

const BADGE_VARIANT_CLASSES: Record<BadgeVariant, string> = {
  default:
    'bg-[var(--accent-subtle)] text-[var(--accent-primary)] border-[var(--accent-primary)]/20',
  success:
    'bg-[var(--status-success)]/10 text-[var(--status-success)] border-[var(--status-success)]/25',
  warning:
    'bg-[var(--status-warning)]/10 text-[var(--status-warning)] border-[var(--status-warning)]/25',
  danger:
    'bg-[var(--status-danger)]/10 text-[var(--status-danger)] border-[var(--status-danger)]/25',
  info:
    'bg-[var(--status-info)]/10 text-[var(--status-info)] border-[var(--status-info)]/25',
  neutral:
    'bg-[var(--bg-elevated)] text-[var(--text-secondary)] border-[var(--border-subtle)]',
};

const DOT_COLOR_CLASSES: Record<BadgeVariant, string> = {
  default: 'bg-[var(--accent-primary)]',
  success: 'bg-[var(--status-success)]',
  warning: 'bg-[var(--status-warning)]',
  danger: 'bg-[var(--status-danger)]',
  info: 'bg-[var(--status-info)]',
  neutral: 'bg-[var(--text-muted)]',
};

/**
 * Compact, bordered pill badge for metadata, counts, and labels.
 */
export function Badge({
  variant = 'neutral',
  dot = false,
  className,
  children,
  ...props
}: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-md border px-1.5 py-0.5 text-[11px] font-medium leading-4 tracking-tight whitespace-nowrap',
        BADGE_VARIANT_CLASSES[variant],
        className,
      )}
      {...props}
    >
      {dot && (
        <span
          className={cn('h-1.5 w-1.5 rounded-full shrink-0', DOT_COLOR_CLASSES[variant])}
          aria-hidden="true"
        />
      )}
      {children}
    </span>
  );
}

export interface ProvenanceBadgeProps {
  provenance: MetricProvenance;
  className?: string;
}

const PROVENANCE_CONFIG: Record<
  MetricProvenance,
  {
    label: string;
    variant: BadgeVariant;
    title: string;
    Icon: React.ComponentType<{ className?: string }>;
  }
> = {
  live: {
    label: 'Live',
    variant: 'success',
    title: 'Measured directly from a connected live source',
    Icon: Radio,
  },
  demo: {
    label: 'Demo',
    variant: 'info',
    title: 'Simulated or seeded demonstration data',
    Icon: FlaskConical,
  },
  estimated: {
    label: 'Estimated',
    variant: 'warning',
    title: 'Inferred or modeled estimate; not directly measured',
    Icon: Gauge,
  },
  unavailable: {
    label: 'Unavailable',
    variant: 'neutral',
    title: 'Source data unavailable or not yet collected',
    Icon: HelpCircle,
  },
};

/**
 * Explicit truthfulness indicator distinguishing Live, Demo, Estimated, and Unavailable data.
 */
export function ProvenanceBadge({ provenance, className }: ProvenanceBadgeProps) {
  const config = PROVENANCE_CONFIG[provenance] ?? PROVENANCE_CONFIG.unavailable;
  const { Icon } = config;

  return (
    <Badge
      variant={config.variant}
      title={config.title}
      className={cn('font-mono text-[10px] uppercase tracking-wider', className)}
    >
      <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>{config.label}</span>
    </Badge>
  );
}

export interface StatusPillProps {
  status: string;
  className?: string;
}

const STATUS_VARIANT_MAP: Record<string, BadgeVariant> = {
  // Positive / Live / Active / Done
  published: 'success',
  active: 'success',
  connected: 'success',
  ready: 'success',
  verified: 'success',
  approved: 'success',
  completed: 'success',
  concluded: 'success',
  live: 'success',
  validated: 'success',
  applied: 'success',
  tracked: 'success',

  // In-flight / Info / Scheduled
  scheduled: 'info',
  publishing: 'info',
  generating: 'info',
  researching: 'info',
  running: 'info',
  working: 'info',
  in_progress: 'info',
  evaluating: 'info',
  demo_mode: 'info',
  simulated: 'info',
  inferred: 'info',

  // Attention / Review / Warning
  revising: 'warning',
  quality_evaluation: 'warning',
  awaiting_approval: 'warning',
  awaiting_review: 'warning',
  pending_review: 'warning',
  ready_for_review: 'warning',
  in_review: 'warning',
  token_expired: 'warning',
  rate_limited: 'warning',
  degraded: 'warning',
  flagged: 'warning',
  partial_failure: 'warning',
  stale: 'warning',
  waiting: 'warning',
  paused: 'warning',

  // Negative / Error
  failed: 'danger',
  error: 'danger',
  rejected: 'danger',
  disconnected: 'danger',
  blocked: 'danger',
  excluded: 'danger',

  // Neutral / Draft / Idle
  idea: 'neutral',
  draft: 'neutral',
  idle: 'neutral',
  queued: 'neutral',
  pending: 'neutral',
  archived: 'neutral',
  cancelled: 'neutral',
  dismissed: 'neutral',
  unavailable: 'neutral',
  unknown: 'neutral',
};

function formatStatusLabel(status: string): string {
  return status
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

/**
 * Semantic status pill for post, campaign, agent, workflow, and integration statuses.
 */
export function StatusPill({ status, className }: StatusPillProps) {
  const normalized = status.trim().toLowerCase();
  const variant = STATUS_VARIANT_MAP[normalized] ?? 'neutral';

  return (
    <Badge variant={variant} dot className={className}>
      {formatStatusLabel(normalized)}
    </Badge>
  );
}
