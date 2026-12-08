import React, { useMemo, useState } from 'react';
import { formatINR, formatINRCompact } from '../../utils/formatters';

export interface MonthlySeriesPoint {
  monthKey: string;
  label: string;
  collections: number;
  payouts: number;
  target: number;
  txCount: number;
}

interface CollectionsChartProps {
  data: MonthlySeriesPoint[];
}

export const CollectionsChart: React.FC<CollectionsChartProps> = ({ data }) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const maxVal = useMemo(() => {
    const peak = Math.max(
      100000,
      ...data.flatMap((d) => [d.collections, d.payouts, d.target])
    );
    return peak * 1.15;
  }, [data]);

  const width = 680;
  const height = 256;
  const padLeft = 64;
  const padRight = 18;
  const padTop = 18;
  const padBottom = 34;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const yTicks = [0, 0.25, 0.5, 0.75, 1];
  const getY = (val: number) => padTop + plotH - (val / maxVal) * plotH;

  const colWidth = plotW / Math.max(1, data.length);
  const barW = Math.min(24, Math.max(12, colWidth * 0.25));

  const targetPoints = data
    .map((d, i) => {
      const cx = padLeft + i * colWidth + colWidth / 2;
      const cy = getY(d.target);
      return `${cx},${cy}`;
    })
    .join(' ');

  const hovered = hoveredIdx !== null ? data[hoveredIdx] : null;

  return (
    <div className="relative">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-5 text-[12px] font-medium text-[var(--text-secondary)]">
          <span className="flex items-center gap-2">
            <span className="inline-block h-2.5 w-2.5 rounded-[3px] bg-[var(--color-primary)]" />
            Settled Collections
          </span>
          <span className="flex items-center gap-2">
            <span className="inline-block h-2.5 w-2.5 rounded-[3px] bg-[#94A3B8] dark:bg-slate-600" />
            Auction Payouts
          </span>
          <span className="flex items-center gap-2">
            <span className="inline-block h-0.5 w-4 bg-[var(--color-warning)]" />
            Monthly Target
          </span>
        </div>

        {hovered && (
          <div className="text-[12px] font-medium tabular-nums text-[var(--text-primary)]">
            {hovered.label}: Coll {formatINR(hovered.collections)} · Payouts{' '}
            {formatINR(hovered.payouts)}
          </div>
        )}
      </div>

      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-[256px] w-full min-w-[480px] select-none"
          role="img"
          aria-label="Monthly collections and payouts chart"
        >
          {yTicks.map((t) => {
            const val = maxVal * t;
            const y = getY(val);
            return (
              <g key={t}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke="var(--border-divider)"
                  strokeDasharray={t === 0 ? undefined : '3 3'}
                />
                <text
                  x={padLeft - 10}
                  y={y + 3}
                  textAnchor="end"
                  fill="var(--text-muted)"
                  className="font-mono text-[10px] tabular-nums"
                >
                  {val === 0 ? '₹0' : formatINRCompact(val).replace(' ', '')}
                </text>
              </g>
            );
          })}

          {data.map((d, i) => {
            const cx = padLeft + i * colWidth + colWidth / 2;
            const collH = (d.collections / maxVal) * plotH;
            const payH = (d.payouts / maxVal) * plotH;
            const isHovered = hoveredIdx === i;

            return (
              <g
                key={d.monthKey}
                onMouseEnter={() => setHoveredIdx(i)}
                onMouseLeave={() => setHoveredIdx(null)}
                className="cursor-pointer"
              >
                <rect
                  x={padLeft + i * colWidth}
                  y={padTop}
                  width={colWidth}
                  height={plotH}
                  fill={isHovered ? 'var(--bg-subtle)' : 'transparent'}
                  rx={6}
                />
                <rect
                  x={cx - barW - 2}
                  y={padTop + plotH - collH}
                  width={barW}
                  height={Math.max(2, collH)}
                  rx={4}
                  fill="var(--color-primary)"
                  className="transition-opacity duration-150"
                  opacity={hoveredIdx !== null && !isHovered ? 0.5 : 1}
                />
                <rect
                  x={cx + 2}
                  y={padTop + plotH - payH}
                  width={barW}
                  height={Math.max(2, payH)}
                  rx={4}
                  className="fill-[#94A3B8] transition-opacity duration-150 dark:fill-slate-600"
                  opacity={hoveredIdx !== null && !isHovered ? 0.5 : 1}
                />
                <text
                  x={cx}
                  y={height - 10}
                  textAnchor="middle"
                  fill={isHovered ? 'var(--text-primary)' : 'var(--text-secondary)'}
                  className="text-[11px] font-medium"
                >
                  {d.label}
                </text>
              </g>
            );
          })}

          {data.length > 1 && (
            <polyline
              fill="none"
              points={targetPoints}
              stroke="var(--color-warning)"
              strokeWidth={1.75}
              strokeDasharray="4 3"
            />
          )}

          {data.map((d, i) => {
            const cx = padLeft + i * colWidth + colWidth / 2;
            const cy = getY(d.target);
            return (
              <circle
                key={`pt_${d.monthKey}`}
                cx={cx}
                cy={cy}
                r={hoveredIdx === i ? 4.5 : 3}
                fill="var(--color-warning)"
                stroke="var(--bg-card)"
                strokeWidth={1.5}
              />
            );
          })}
        </svg>
      </div>

      {hovered && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-[12px]">
          <span className="font-medium text-[var(--text-primary)]">
            {hovered.label} ({hovered.txCount} ledger entries)
          </span>
          <div className="flex flex-wrap items-center gap-4 tabular-nums text-[var(--text-secondary)]">
            <span>
              Collections:{' '}
              <strong className="font-semibold text-[var(--text-primary)]">
                {formatINR(hovered.collections)}
              </strong>
            </span>
            <span>
              Payouts:{' '}
              <strong className="font-semibold text-[var(--text-primary)]">
                {formatINR(hovered.payouts)}
              </strong>
            </span>
            <span>
              Target:{' '}
              <strong className="font-semibold text-[var(--text-primary)]">
                {formatINR(hovered.target)}
              </strong>
            </span>
          </div>
        </div>
      )}
    </div>
  );
};
