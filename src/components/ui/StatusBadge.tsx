import React from 'react';
import { AlertCircle, CheckCircle2, Clock, RotateCcw, ShieldAlert, XCircle } from 'lucide-react';

type StatusTone = 'success' | 'warning' | 'danger' | 'neutral' | 'info';

const STATUS_MAP: Record<string, { tone: StatusTone; Icon: React.ComponentType<{ className?: string; strokeWidth?: number }> }> = {
  Settled: { tone: 'success', Icon: CheckCircle2 },
  Verified: { tone: 'success', Icon: CheckCircle2 },
  Regular: { tone: 'success', Icon: CheckCircle2 },
  Active: { tone: 'success', Icon: CheckCircle2 },
  Approved: { tone: 'success', Icon: CheckCircle2 },
  Completed: { tone: 'success', Icon: CheckCircle2 },
  'Pending Verification': { tone: 'warning', Icon: Clock },
  Pending: { tone: 'warning', Icon: Clock },
  'Pending Review': { tone: 'warning', Icon: Clock },
  Watchlist: { tone: 'warning', Icon: AlertCircle },
  Scheduled: { tone: 'info', Icon: Clock },
  Forming: { tone: 'info', Icon: Clock },
  Adjustment: { tone: 'info', Icon: RotateCcw },
  Overdue: { tone: 'danger', Icon: ShieldAlert },
  Failed: { tone: 'danger', Icon: XCircle },
  Reversed: { tone: 'danger', Icon: RotateCcw },
  Rejected: { tone: 'danger', Icon: AlertCircle },
  Suspended: { tone: 'danger', Icon: ShieldAlert },
  Incomplete: { tone: 'danger', Icon: AlertCircle },
  Defaulted: { tone: 'danger', Icon: ShieldAlert },
  Inactive: { tone: 'neutral', Icon: AlertCircle },
  Disabled: { tone: 'neutral', Icon: AlertCircle },
  Cancelled: { tone: 'neutral', Icon: AlertCircle },
  Closed: { tone: 'neutral', Icon: CheckCircle2 },
};

const TONE_CLASSES: Record<StatusTone, string> = {
  success: 'bg-[var(--color-success-bg)] text-[var(--color-success)] border-transparent',
  warning: 'bg-[var(--color-warning-bg)] text-[var(--color-warning)] border-transparent',
  danger: 'bg-[var(--color-danger-bg)] text-[var(--color-danger)] border-transparent',
  info: 'bg-[var(--color-info-bg)] text-[var(--color-info)] border-transparent',
  neutral: 'bg-[var(--bg-subtle)] text-[var(--text-secondary)] border-[var(--border-default)]',
};

export const StatusBadge: React.FC<{ status: string }> = ({ status }) => {
  const cfg = STATUS_MAP[status] ?? { tone: 'neutral' as StatusTone, Icon: AlertCircle };
  const Icon = cfg.Icon;

  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border px-2 py-0.5 text-[12px] font-medium ${TONE_CLASSES[cfg.tone]}`}
    >
      <Icon className="h-3 w-3 shrink-0" strokeWidth={1.75} />
      <span>{status}</span>
    </span>
  );
};
