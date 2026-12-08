import React, { useState } from 'react';
import { formatINR, formatINRCompact } from '../../utils/formatters';

export interface BreakdownSlice {
  label: string;
  value: number;
  count: number;
  colorVar: string;
}

interface PortfolioBreakdownChartProps {
  slices: BreakdownSlice[];
  centerTitle: string;
  centerValue: string;
}

export const PortfolioBreakdownChart: React.FC<PortfolioBreakdownChartProps> = ({
  slices,
  centerTitle,
  centerValue,
}) => {
  const [hoveredLabel, setHoveredLabel] = useState<string | null>(null);
  const total = Math.max(
    1,
    slices.reduce((sum, s) => sum + s.value, 0)
  );

  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  let cumulative = 0;

  return (
    <div className="flex flex-col items-center gap-5">
      <div className="relative flex items-center justify-center">
        <svg width="160" height="160" viewBox="0 0 160 160" className="-rotate-90">
          <circle
            cx="80"
            cy="80"
            r={radius}
            fill="none"
            strokeWidth="14"
            stroke="var(--bg-subtle)"
          />
          {slices.map((slice) => {
            const ratio = slice.value / total;
            const dash = ratio * circumference;
            const offset = -cumulative * circumference;
            cumulative += ratio;
            const isActive = hoveredLabel === null || hoveredLabel === slice.label;

            return (
              <circle
                key={slice.label}
                cx="80"
                cy="80"
                r={radius}
                fill="none"
                strokeWidth={hoveredLabel === slice.label ? 17 : 14}
                stroke={slice.colorVar}
                strokeDasharray={`${dash} ${circumference - dash}`}
                strokeDashoffset={offset}
                opacity={isActive ? 1 : 0.35}
                onMouseEnter={() => setHoveredLabel(slice.label)}
                onMouseLeave={() => setHoveredLabel(null)}
                className="cursor-pointer transition-all duration-150"
              />
            );
          })}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-[11px] font-medium text-[var(--text-secondary)]">
            {centerTitle}
          </span>
          <span className="mt-0.5 text-[15px] font-semibold tabular-nums text-[var(--text-primary)]">
            {centerValue || formatINRCompact(total)}
          </span>
        </div>
      </div>

      <div className="w-full space-y-1.5">
        {slices.map((slice) => {
          const pct = ((slice.value / total) * 100).toFixed(1);
          return (
            <div
              key={slice.label}
              onMouseEnter={() => setHoveredLabel(slice.label)}
              onMouseLeave={() => setHoveredLabel(null)}
              className="flex cursor-pointer items-center justify-between rounded-[8px] px-2.5 py-2 text-[12px] transition-colors duration-150 hover:bg-[var(--bg-subtle)]"
            >
              <div className="flex min-w-0 items-center gap-2">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-[3px]"
                  style={{ backgroundColor: slice.colorVar }}
                />
                <span className="truncate font-medium text-[var(--text-primary)]">
                  {slice.label}
                </span>
                <span className="text-[var(--text-muted)]">({slice.count})</span>
              </div>
              <div className="flex shrink-0 items-center gap-2.5 tabular-nums">
                <span className="font-medium text-[var(--text-primary)]">
                  {formatINR(slice.value)}
                </span>
                <span className="w-11 text-right text-[var(--text-secondary)]">{pct}%</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
