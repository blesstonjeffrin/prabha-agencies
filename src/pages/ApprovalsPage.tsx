import React, { useMemo, useState } from 'react';
import { Check, CheckCircle2, CheckSquare, Clock, ShieldAlert, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ApprovalRequest } from '../types/chitfund';
import { formatDate, formatINR, formatINRCompact } from '../utils/formatters';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EmptyState } from '../components/ui/EmptyState';
import { FormField, INPUT_CLASS } from '../components/ui/FormField';
import { PageHeader } from '../components/ui/PageHeader';
import { StatCard } from '../components/ui/StatCard';
import { StatusBadge } from '../components/ui/StatusBadge';

export const ApprovalsPage: React.FC = () => {
  const { approvals, customers, groups, branches, processApproval, can } = useApp();
  const [tab, setTab] = useState<'Pending' | 'Resolved'>('Pending');
  const [actionTarget, setActionTarget] = useState<{
    item: ApprovalRequest;
    decision: 'Approved' | 'Rejected';
  } | null>(null);
  const [notes, setNotes] = useState('');

  const counts = useMemo(() => {
    const pending = approvals.filter((a) => a.status === 'Pending');
    const approved = approvals.filter((a) => a.status === 'Approved');
    const rejected = approvals.filter((a) => a.status === 'Rejected');
    const pendingVolume = pending.reduce((sum, a) => sum + a.amount, 0);
    return {
      pendingCount: pending.length,
      approvedCount: approved.length,
      rejectedCount: rejected.length,
      pendingVolume,
    };
  }, [approvals]);

  const list = useMemo(
    () =>
      approvals.filter((a) =>
        tab === 'Pending' ? a.status === 'Pending' : a.status !== 'Pending'
      ),
    [approvals, tab]
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Approvals Queue"
        subtitle="Dual-control authorization for auction payouts, high-value cheques, and ledger adjustments."
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Pending Authorization"
          value={counts.pendingCount}
          icon={Clock}
          tone="warning"
          helper="Awaiting reviewer sign-off"
        />
        <StatCard
          label="Pending Queue Value"
          value={formatINRCompact(counts.pendingVolume)}
          icon={ShieldAlert}
          tone="blue"
          helper={formatINR(counts.pendingVolume)}
        />
        <StatCard
          label="Approved Requests"
          value={counts.approvedCount}
          icon={CheckCircle2}
          tone="success"
          helper="Posted to financial ledger"
        />
        <StatCard
          label="Rejected Requests"
          value={counts.rejectedCount}
          icon={X}
          tone="danger"
          helper="Returned with audit note"
        />
      </div>

      <div className="inline-flex rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-card)] p-1 shadow-[var(--shadow-card)]">
        {(['Pending', 'Resolved'] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`rounded-[6px] px-4 py-1.5 text-[12.5px] font-medium transition-colors ${
              tab === t
                ? 'bg-[var(--color-primary)] text-white'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            {t} (
            {
              approvals.filter((a) =>
                t === 'Pending' ? a.status === 'Pending' : a.status !== 'Pending'
              ).length
            }
            )
          </button>
        ))}
      </div>

      {list.length === 0 ? (
        <EmptyState
          icon={CheckSquare}
          title={tab === 'Pending' ? 'No Pending Approvals' : 'No Resolved Approvals Yet'}
          description={
            tab === 'Pending'
              ? 'All payout disbursements, cheque verifications, and corrections have been processed.'
              : 'Approved or rejected requests will be archived here with reviewer notes.'
          }
        />
      ) : (
        <div className="space-y-3">
          {list.map((apr) => {
            const cust = customers.find((c) => c.id === apr.customerId);
            const grp = groups.find((g) => g.id === apr.groupId);
            const br = branches.find((b) => b.id === apr.branchId);
            return (
              <div
                key={apr.id}
                className="flex flex-col justify-between gap-4 rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-card)] p-5 shadow-[var(--shadow-card)] sm:flex-row sm:items-center"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="font-mono text-[12.5px] font-semibold text-[var(--color-primary)]">
                      {apr.requestCode}
                    </span>
                    <StatusBadge status={apr.status} />
                    <span className="text-[12px] text-[var(--text-secondary)]">
                      {apr.type} · {br?.name} · Requested {formatDate(apr.requestedAt)} by{' '}
                      {apr.requestedBy}
                    </span>
                  </div>
                  <p className="mt-2 text-[14.5px] font-semibold text-[var(--text-heading)]">
                    {cust?.fullName ?? 'Subscriber'} {grp ? `· ${grp.groupCode}` : ''}
                  </p>
                  <p className="mt-1 text-[13px] leading-relaxed text-[var(--text-secondary)]">
                    {apr.reason}
                  </p>
                  {apr.reviewedBy && (
                    <p className="mt-2 text-[12px] text-[var(--text-muted)]">
                      Reviewed by {apr.reviewedBy} on {formatDate(apr.reviewedAt ?? '')}
                      {apr.reviewNotes ? ` — "${apr.reviewNotes}"` : ''}
                    </p>
                  )}
                </div>

                <div className="flex shrink-0 flex-col items-start gap-3 sm:items-end">
                  <span className="font-mono text-[18px] font-semibold tabular-nums text-[var(--text-heading)]">
                    {formatINR(apr.amount)}
                  </span>

                  {apr.status === 'Pending' && can('approval:review') && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setNotes('');
                          setActionTarget({ item: apr, decision: 'Approved' });
                        }}
                        className="inline-flex h-[38px] items-center gap-1.5 whitespace-nowrap rounded-[7px] bg-[var(--color-primary)] px-3.5 text-[12.5px] font-medium text-white hover:bg-[var(--color-primary-hover)]"
                      >
                        <Check className="h-3.5 w-3.5" strokeWidth={2} />
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setNotes('');
                          setActionTarget({ item: apr, decision: 'Rejected' });
                        }}
                        className="inline-flex h-[38px] items-center gap-1.5 whitespace-nowrap rounded-[7px] border border-[var(--border-default)] bg-[var(--bg-card)] px-3.5 text-[12.5px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                      >
                        <X className="h-3.5 w-3.5" strokeWidth={1.75} />
                        Reject
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(actionTarget)}
        title={
          actionTarget?.decision === 'Approved'
            ? `Authorize ${actionTarget.item.requestCode}?`
            : `Reject ${actionTarget?.item.requestCode}?`
        }
        description={
          actionTarget
            ? `${actionTarget.item.type} · Amount: ${formatINR(actionTarget.item.amount)}. This authorization decision is permanently appended to the immutable financial audit ledger.`
            : ''
        }
        confirmLabel={actionTarget?.decision === 'Approved' ? 'Authorize & Post' : 'Confirm Rejection'}
        tone={actionTarget?.decision === 'Rejected' ? 'danger' : 'navy'}
        onCancel={() => setActionTarget(null)}
        onConfirm={() => {
          if (actionTarget) {
            processApproval(actionTarget.item.id, actionTarget.decision, notes);
            setActionTarget(null);
          }
        }}
      >
        <FormField label="Authorization Remarks">
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Enter clearing reference or audit note..."
            className={INPUT_CLASS}
          />
        </FormField>
      </ConfirmDialog>
    </div>
  );
};
