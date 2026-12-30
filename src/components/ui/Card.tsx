import React from 'react';
import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react';
import type { MetricProvenance } from '@/types/domain';
import { ProvenanceBadge } from './Badge';
import { cn } from './utils';

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {}

export function Card({ className, children, ...props }: CardProps) {
  return (
    <div
      className={cn(
        'rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)]',
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export interface CardHeaderProps extends React.HTMLAttributes<HTMLDivElement> {}

export function CardHeader({ className, children, ...props }: CardHeaderProps) {
  return (
    <div
      className={cn(
        'flex flex-col gap-1 border-b border-[var(--border-subtle)] px-4 py-3',
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export interface CardTitleProps extends React.HTMLAttributes<HTMLHeadingElement> {}

export function CardTitle({ className, children, ...props }: CardTitleProps) {
  return (
    <h3
      className={cn(
        'text-sm font-semibold tracking-tight text-[var(--text-primary)]',
        className,
      )}
      {...props}
    >
      {children}
    </h3>
  );
}

export interface CardDescriptionProps extends React.HTMLAttributes<HTMLParagraphElement> {}

export function CardDescription({ className, children, ...props }: CardDescriptionProps) {
  return (
    <p
      className={cn('text-xs text-[var(--text-secondary)] leading-relaxed', className)}
      {...props}
    >
      {children}
    </p>
  );
}

export interface CardContentProps extends React.HTMLAttributes<HTMLDivElement> {}

export function CardContent({ className, children, ...props }: CardContentProps) {
  return (
    <div className={cn('p-4', className)} {...props}>
      {children}
    </div>
  );
}

export interface MetricCardChange {
  value: number;
  label?: string;
}

export interface MetricCardProps {
  label: string;
  value: string | number;
  change?: number | MetricCardChange;
  provenance?: MetricProvenance;
  icon?: React.ReactNode;
  subtitle?: string;
  className?: string;
}

/**
 * Dense, tabular-number KPI card with optional delta and explicit data provenance.
 */
export function MetricCard({
  label,
  value,
  change,
  provenance,
  icon,
  subtitle,
  className,
}: MetricCardProps) {
  const changeValue = typeof change === 'number' ? change : change?.value;
  const changeLabel = typeof change === 'object' ? change?.label : undefined;

  const isPositive = changeValue !== undefined && changeValue > 0;
  const isNegative = changeValue !== undefined && changeValue < 0;

  return (
    <Card className={cn('p-4', className)}>
      <div className="flex items-start justify-between gap-2">
        <span className="text-xs font-medium text-[var(--text-secondary)] truncate">
          {label}
        </span>
        <div className="flex items-center gap-1.5 shrink-0">
          {provenance && <ProvenanceBadge provenance={provenance} />}
          {icon && (
            <span className="text-[var(--text-muted)]" aria-hidden="true">
              {icon}
            </span>
          )}
        </div>
      </div>

      <div className="mt-2 flex items-baseline justify-between gap-2">
        <span className="text-2xl font-semibold tracking-tight text-[var(--text-primary)] tabular-nums">
          {value}
        </span>

        {changeValue !== undefined && (
          <span
            className={cn(
              'inline-flex items-center gap-0.5 text-xs font-medium tabular-nums',
              isPositive && 'text-[var(--status-success)]',
              isNegative && 'text-[var(--status-danger)]',
              !isPositive && !isNegative && 'text-[var(--text-muted)]',
            )}
          >
            {isPositive ? (
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            ) : isNegative ? (
              <ArrowDownRight className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Minus className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>
              {isPositive ? '+' : ''}
              {changeValue}%
            </span>
            {changeLabel && (
              <span className="ml-0.5 text-[var(--text-muted)] font-normal">
                {changeLabel}
              </span>
            )}
          </span>
        )}
      </div>

      {subtitle && (
        <p className="mt-1 text-[11px] text-[var(--text-muted)] truncate">{subtitle}</p>
      )}
    </Card>
  );
}
