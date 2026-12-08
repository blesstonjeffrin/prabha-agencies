import React from 'react';
import { LucideIcon } from 'lucide-react';

type StatTone = 'blue' | 'success' | 'warning' | 'danger' | 'neutral';

interface StatCardProps {
  label: string;
  value: string | number;
  icon: LucideIcon;
  tone?: StatTone;
  helper?: string;
  trend?: {
    text: string;
    positive?: boolean;
  };
  onClick?: () => void;
}

const TONE_ICON_STYLES: Record<StatTone, string> = {
  blue: 'bg-[var(--color-soft-blue)] text-[var(--color-primary)]',
  success: 'bg-[var(--color-success-bg)] text-[var(--color-success)]',
  warning: 'bg-[var(--color-warning-bg)] text-[var(--color-warning)]',
  danger: 'bg-[var(--color-danger-bg)] text-[var(--color-danger)]',
  neutral: 'bg-[var(--bg-subtle)] text-[var(--text-secondary)]',
};

export const StatCard: React.FC<StatCardProps> = ({
  label,
  value,
  icon: Icon,
  tone = 'blue',
  helper,
  trend,
  onClick,
}) => {
  const interactive = Boolean(onClick);
  const Wrapper = interactive ? 'button' : 'div';

  return (
    <Wrapper
      {...(interactive ? { type: 'button' as const, onClick } : {})}
      className={`w-full rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-card)] p-5 text-left shadow-[var(--shadow-card)] transition-colors ${
        interactive ? 'hover:border-[var(--border-strong)] hover:bg-[var(--bg-card)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]/20' : ''
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <span className="text-[13px] font-medium text-[var(--text-secondary)]">{label}</span>
        <span
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-[9px] ${TONE_ICON_STYLES[tone]}`}
        >
          <Icon className="h-[18px] w-[18px]" strokeWidth={1.75} />
        </span>
      </div>

      <p className="mt-3 text-[26px] font-semibold leading-none tracking-[-0.02em] text-[var(--text-heading)] tabular-nums">
        {value}
      </p>

      {(trend || helper) && (
        <div className="mt-3 flex items-center gap-2 text-[12px]">
          {trend && (
            <span
              className={`font-medium tabular-nums ${
                trend.positive === false
                  ? 'text-[var(--color-danger)]'
                  : trend.positive === true
                    ? 'text-[var(--color-success)]'
                    : 'text-[var(--text-secondary)]'
              }`}
            >
              {trend.text}
            </span>
          )}
          {helper && <span className="truncate text-[var(--text-muted)]">{helper}</span>}
        </div>
      )}
    </Wrapper>
  );
};
