import { useId, useState } from 'react';
import { cn } from './utils';

export interface BarChartDatum {
  label: string;
  value: number;
  secondaryValue?: number;
  color?: string;
}

export interface BarChartProps {
  data: BarChartDatum[];
  height?: number;
  className?: string;
}

function formatCompact(n: number): string {
  if (Math.abs(n) >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (Math.abs(n) >= 1_000) return `${(n / 1_000).toFixed(1)}k`;
  return String(Math.round(n));
}

/**
 * Clean, responsive SVG bar chart supporting optional secondary comparison bars.
 */
export function BarChart({ data, height = 220, className }: BarChartProps) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  if (data.length === 0) {
    return (
      <div
        style={{ height }}
        className={cn(
          'flex items-center justify-center rounded-md border border-dashed border-[var(--border-subtle)] text-xs text-[var(--text-muted)]',
          className,
        )}
      >
        No chart data available
      </div>
    );
  }

  const maxVal = Math.max(
    1,
    ...data.flatMap((d) => [d.value, d.secondaryValue ?? 0]),
  );

  const svgWidth = 640;
  const padLeft = 44;
  const padRight = 16;
  const padTop = 16;
  const padBottom = 32;
  const plotW = svgWidth - padLeft - padRight;
  const plotH = height - padTop - padBottom;
  const groupW = plotW / data.length;
  const hasSecondary = data.some((d) => d.secondaryValue !== undefined);
  const barW = hasSecondary
    ? Math.max(6, Math.min(22, groupW * 0.34))
    : Math.max(8, Math.min(36, groupW * 0.56));

  const ticks = [0, 0.5, 1];

  return (
    <div className={cn('relative w-full', className)}>
      <svg
        viewBox={`0 0 ${svgWidth} ${height}`}
        className="w-full overflow-visible"
        role="img"
        aria-label="Bar chart"
      >
        {ticks.map((t) => {
          const y = padTop + plotH * (1 - t);
          return (
            <g key={t}>
              <line
                x1={padLeft}
                x2={svgWidth - padRight}
                y1={y}
                y2={y}
                stroke="var(--border-subtle)"
                strokeDasharray={t === 0 ? undefined : '3 3'}
              />
              <text
                x={padLeft - 8}
                y={y + 3}
                textAnchor="end"
                className="fill-[var(--text-muted)] font-mono text-[10px]"
              >
                {formatCompact(maxVal * t)}
              </text>
            </g>
          );
        })}

        {data.map((datum, idx) => {
          const centerX = padLeft + groupW * idx + groupW / 2;
          const h1 = (datum.value / maxVal) * plotH;
          const y1 = padTop + plotH - h1;
          const x1 = hasSecondary ? centerX - barW - 1.5 : centerX - barW / 2;
          const primaryColor = datum.color ?? 'var(--accent-primary)';

          const h2 =
            datum.secondaryValue !== undefined
              ? (datum.secondaryValue / maxVal) * plotH
              : 0;
          const y2 = padTop + plotH - h2;
          const x2 = centerX + 1.5;

          const isHovered = hoveredIndex === idx;

          return (
            <g
              key={datum.label}
              onMouseEnter={() => setHoveredIndex(idx)}
              onMouseLeave={() => setHoveredIndex(null)}
              className="cursor-default"
            >
              <rect
                x={padLeft + groupW * idx}
                y={padTop}
                width={groupW}
                height={plotH}
                fill={isHovered ? 'var(--bg-elevated)' : 'transparent'}
                opacity={0.45}
                rx={4}
              />
              <rect
                x={x1}
                y={y1}
                width={barW}
                height={Math.max(1, h1)}
                rx={3}
                fill={primaryColor}
                opacity={isHovered ? 1 : 0.88}
              />
              {datum.secondaryValue !== undefined && (
                <rect
                  x={x2}
                  y={y2}
                  width={barW}
                  height={Math.max(1, h2)}
                  rx={3}
                  fill="var(--text-muted)"
                  opacity={isHovered ? 0.85 : 0.55}
                />
              )}
              <text
                x={centerX}
                y={height - 10}
                textAnchor="middle"
                className="fill-[var(--text-secondary)] text-[10px]"
              >
                {datum.label}
              </text>
            </g>
          );
        })}
      </svg>

      {hoveredIndex !== null && data[hoveredIndex] && (
        <div className="mt-1 flex items-center justify-end gap-3 text-[11px] font-mono tabular-nums text-[var(--text-secondary)]">
          <span className="font-sans font-medium text-[var(--text-primary)]">
            {data[hoveredIndex].label}:
          </span>
          <span>{data[hoveredIndex].value.toLocaleString()}</span>
          {data[hoveredIndex].secondaryValue !== undefined && (
            <span className="text-[var(--text-muted)]">
              / {data[hoveredIndex].secondaryValue.toLocaleString()}
            </span>
          )}
        </div>
      )}
    </div>
  );
}

export interface LineChartPoint {
  label: string;
  value: number;
}

export interface LineChartSeries {
  name: string;
  color: string;
  points: LineChartPoint[];
}

export interface LineChartProps {
  series: LineChartSeries[];
  height?: number;
  className?: string;
}

/**
 * Clean, responsive multi-series SVG line chart with legend and tabular axis labels.
 */
export function LineChart({ series, height = 220, className }: LineChartProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const allPoints = series.flatMap((s) => s.points);
  if (series.length === 0 || allPoints.length === 0) {
    return (
      <div
        style={{ height }}
        className={cn(
          'flex items-center justify-center rounded-md border border-dashed border-[var(--border-subtle)] text-xs text-[var(--text-muted)]',
          className,
        )}
      >
        No time-series data available
      </div>
    );
  }

  const labels = series[0].points.map((p) => p.label);
  const maxVal = Math.max(1, ...allPoints.map((p) => p.value));
  const minVal = Math.min(0, ...allPoints.map((p) => p.value));
  const range = Math.max(1, maxVal - minVal);

  const svgWidth = 640;
  const padLeft = 44;
  const padRight = 16;
  const padTop = 16;
  const padBottom = 30;
  const plotW = svgWidth - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const getX = (idx: number, total: number) =>
    total <= 1 ? padLeft + plotW / 2 : padLeft + (idx / (total - 1)) * plotW;
  const getY = (val: number) => padTop + plotH - ((val - minVal) / range) * plotH;

  const ticks = [0, 0.5, 1];
  const labelStep = Math.max(1, Math.ceil(labels.length / 6));

  return (
    <div className={cn('w-full space-y-2', className)}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-3">
          {series.map((s) => (
            <div key={s.name} className="flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
              <span
                className="h-2 w-2 rounded-full shrink-0"
                style={{ backgroundColor: s.color }}
                aria-hidden="true"
              />
              <span>{s.name}</span>
            </div>
          ))}
        </div>
        {hoveredIdx !== null && labels[hoveredIdx] && (
          <div className="flex items-center gap-3 font-mono text-[11px] tabular-nums text-[var(--text-secondary)]">
            <span className="font-sans font-medium text-[var(--text-primary)]">
              {labels[hoveredIdx]}
            </span>
            {series.map((s) => (
              <span key={s.name} style={{ color: s.color }}>
                {s.points[hoveredIdx]?.value.toLocaleString() ?? '—'}
              </span>
            ))}
          </div>
        )}
      </div>

      <svg
        viewBox={`0 0 ${svgWidth} ${height}`}
        className="w-full overflow-visible"
        role="img"
        aria-label="Line chart"
      >
        {ticks.map((t) => {
          const y = padTop + plotH * (1 - t);
          const val = minVal + range * t;
          return (
            <g key={t}>
              <line
                x1={padLeft}
                x2={svgWidth - padRight}
                y1={y}
                y2={y}
                stroke="var(--border-subtle)"
                strokeDasharray={t === 0 ? undefined : '3 3'}
              />
              <text
                x={padLeft - 8}
                y={y + 3}
                textAnchor="end"
                className="fill-[var(--text-muted)] font-mono text-[10px]"
              >
                {formatCompact(val)}
              </text>
            </g>
          );
        })}

        {series.map((s) => {
          const d = s.points
            .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${getX(idx, s.points.length)} ${getY(p.value)}`)
            .join(' ');
          return (
            <g key={s.name}>
              <path
                d={d}
                fill="none"
                stroke={s.color}
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {s.points.map((p, idx) => (
                <circle
                  key={idx}
                  cx={getX(idx, s.points.length)}
                  cy={getY(p.value)}
                  r={hoveredIdx === idx ? 4 : 2.2}
                  fill={s.color}
                />
              ))}
            </g>
          );
        })}

        {labels.map((label, idx) => {
          const x = getX(idx, labels.length);
          const colW = labels.length > 1 ? plotW / (labels.length - 1) : plotW;
          return (
            <g
              key={`${label}-${idx}`}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
            >
              <rect
                x={x - colW / 2}
                y={padTop}
                width={colW}
                height={plotH}
                fill="transparent"
              />
              {idx % labelStep === 0 && (
                <text
                  x={x}
                  y={height - 8}
                  textAnchor="middle"
                  className="fill-[var(--text-muted)] font-mono text-[10px]"
                >
                  {label}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export interface SparklineProps {
  values: number[];
  color?: string;
  height?: number;
  width?: number;
  className?: string;
}

/**
 * Minimal inline SVG sparkline for compact trend visualization.
 */
export function Sparkline({
  values,
  color = 'var(--accent-primary)',
  height = 28,
  width = 96,
  className,
}: SparklineProps) {
  const gradId = useId();

  if (values.length < 2) {
    return (
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        className={cn('shrink-0', className)}
        aria-hidden="true"
      >
        <line
          x1={2}
          x2={width - 2}
          y1={height / 2}
          y2={height / 2}
          stroke="var(--border-strong)"
          strokeWidth={1.5}
          strokeDasharray="2 2"
        />
      </svg>
    );
  }

  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = Math.max(1e-6, max - min);
  const pad = 2;

  const coords = values.map((v, idx) => {
    const x = pad + (idx / (values.length - 1)) * (width - pad * 2);
    const y = pad + (1 - (v - min) / range) * (height - pad * 2);
    return { x, y };
  });

  const linePath = coords
    .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
    .join(' ');
  const areaPath = `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${height} L ${coords[0].x.toFixed(1)} ${height} Z`;

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className={cn('shrink-0 overflow-visible', className)}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.22" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={areaPath} fill={`url(#${gradId})`} />
      <path
        d={linePath}
        fill="none"
        stroke={color}
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
