import React, { useMemo, useState } from 'react';
import { Calendar, CalendarPlus, Gavel, Users } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatDate, formatINR } from '../utils/formatters';
import { EmptyState } from '../components/ui/EmptyState';
import { FormField, INPUT_CLASS, SELECT_CLASS } from '../components/ui/FormField';
import { PageHeader } from '../components/ui/PageHeader';
import { StatusBadge } from '../components/ui/StatusBadge';

interface AuctionsPageProps {
  onConductAuction: (auctionId: string) => void;
}

export const AuctionsPage: React.FC<AuctionsPageProps> = ({ onConductAuction }) => {
  const { auctions, groups, branches, customers, memberships, scheduleAuction, can } = useApp();

  const [view, setView] = useState<'Scheduled' | 'Calendar' | 'Completed'>('Scheduled');
  const [showScheduleForm, setShowScheduleForm] = useState(false);
  const [expandedAuctionId, setExpandedAuctionId] = useState<string | null>(null);
  const [groupId, setGroupId] = useState(groups[0]?.id ?? '');
  const [installmentNumber, setInstallmentNumber] = useState(
    String(groups[0]?.currentInstallment ?? 1)
  );
  const [scheduledDate, setScheduledDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 7);
    return d.toISOString().slice(0, 10);
  });

  const filtered = useMemo(() => {
    if (view === 'Calendar') {
      return [...auctions].sort((a, b) => a.scheduledDate.localeCompare(b.scheduledDate));
    }
    return auctions
      .filter((a) => a.status === view)
      .sort((a, b) =>
        view === 'Scheduled'
          ? a.scheduledDate.localeCompare(b.scheduledDate)
          : (b.conductedAt ?? b.scheduledDate).localeCompare(a.conductedAt ?? a.scheduledDate)
      );
  }, [auctions, view]);

  const handleSchedule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!groupId) return;
    const created = scheduleAuction({
      groupId,
      installmentNumber: Math.max(1, Number(installmentNumber) || 1),
      scheduledDate,
    });
    if (created) setShowScheduleForm(false);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Auctions & Bidding Floor"
        subtitle="Schedule monthly auctions, view eligible non-prized tickets, log bids, and authorize prize payouts."
        actions={
          can('auction:schedule') ? (
            <button
              type="button"
              onClick={() => setShowScheduleForm((s) => !s)}
              className="inline-flex h-[38px] items-center gap-2 whitespace-nowrap rounded-[7px] bg-[var(--color-primary)] px-4 text-[13px] font-medium text-white hover:bg-[var(--color-primary-hover)]"
            >
              <CalendarPlus className="h-4 w-4" strokeWidth={1.75} />
              <span>Schedule Auction</span>
            </button>
          ) : undefined
        }
      />

      {showScheduleForm && (
        <form
          onSubmit={handleSchedule}
          className="grid grid-cols-1 gap-4 rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-card)] p-5 shadow-[var(--shadow-card)] sm:grid-cols-4"
        >
          <FormField label="Chit Group" required>
            <select
              value={groupId}
              onChange={(e) => {
                setGroupId(e.target.value);
                const g = groups.find((item) => item.id === e.target.value);
                if (g) setInstallmentNumber(String(g.currentInstallment));
              }}
              className={SELECT_CLASS}
            >
              {groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.groupCode} — {g.name}
                </option>
              ))}
            </select>
          </FormField>

          <FormField label="Installment #" required>
            <input
              type="number"
              min={1}
              value={installmentNumber}
              onChange={(e) => setInstallmentNumber(e.target.value)}
              className={`${INPUT_CLASS} font-mono`}
            />
          </FormField>

          <FormField label="Auction Date" required>
            <input
              type="date"
              value={scheduledDate}
              onChange={(e) => setScheduledDate(e.target.value)}
              className={INPUT_CLASS}
            />
          </FormField>

          <div className="flex items-end gap-2">
            <button
              type="submit"
              className="h-[38px] w-full rounded-[7px] bg-[var(--color-primary)] px-4 text-[13px] font-medium text-white hover:bg-[var(--color-primary-hover)]"
            >
              Save Schedule
            </button>
            <button
              type="button"
              onClick={() => setShowScheduleForm(false)}
              className="h-[38px] rounded-[7px] border border-[var(--border-default)] px-3 text-[13px] font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Segmented View Tabs */}
      <div className="inline-flex rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-card)] p-1 shadow-[var(--shadow-card)]">
        {(
          [
            {
              id: 'Scheduled',
              label: `Upcoming Auctions (${auctions.filter((a) => a.status === 'Scheduled').length})`,
            },
            { id: 'Calendar', label: 'Auction Calendar' },
            {
              id: 'Completed',
              label: `Auction Results (${auctions.filter((a) => a.status === 'Completed').length})`,
            },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setView(tab.id)}
            className={`whitespace-nowrap rounded-[6px] px-4 py-1.5 text-[12.5px] font-medium transition-colors ${
              view === tab.id
                ? 'bg-[var(--color-primary)] text-white'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-heading)]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Calendar View */}
      {view === 'Calendar' ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((auc) => {
            const grp = groups.find((g) => g.id === auc.groupId);
            const br = branches.find((b) => b.id === auc.branchId);
            const eligibleCount = memberships.filter(
              (m) => m.groupId === auc.groupId && !m.isPrized && m.status === 'Active'
            ).length;
            return (
              <div
                key={auc.id}
                className="flex flex-col justify-between rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-card)] p-5 shadow-[var(--shadow-card)]"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 text-[12px] font-semibold text-[var(--color-primary)]">
                      <Calendar className="h-4 w-4" strokeWidth={1.75} />
                      <span>{formatDate(auc.conductedAt ?? auc.scheduledDate)}</span>
                    </div>
                    <StatusBadge status={auc.status} />
                  </div>
                  <h3 className="mt-2 text-[15px] font-semibold text-[var(--text-heading)]">
                    {grp?.name ?? auc.groupId}
                  </h3>
                  <p className="mt-0.5 text-[12px] text-[var(--text-secondary)]">
                    {auc.auctionCode} · {grp?.groupCode} · {br?.name}
                  </p>
                  <div className="mt-3 grid grid-cols-2 gap-2 rounded-[8px] bg-[var(--bg-subtle)] p-3 text-[12px]">
                    <div>
                      <span className="text-[var(--text-secondary)]">Pool Value</span>
                      <p className="font-mono font-semibold tabular-nums text-[var(--text-heading)]">
                        {formatINR(auc.chitValue)}
                      </p>
                    </div>
                    <div>
                      <span className="text-[var(--text-secondary)]">Eligible Bidders</span>
                      <p className="font-mono font-semibold tabular-nums text-[var(--text-heading)]">
                        {eligibleCount} tickets
                      </p>
                    </div>
                  </div>
                </div>
                {auc.status === 'Scheduled' && can('auction:conduct') && (
                  <button
                    type="button"
                    onClick={() => onConductAuction(auc.id)}
                    className="mt-4 h-[38px] w-full rounded-[7px] bg-[var(--color-primary)] text-[12.5px] font-medium text-white hover:bg-[var(--color-primary-hover)]"
                  >
                    Open Auction Floor
                  </button>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        /* Table View */
        <div className="overflow-hidden rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-card)] shadow-[var(--shadow-card)]">
          {filtered.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={Gavel}
                title={`No ${view} Auctions`}
                description="Schedule a new auction round or switch tabs to inspect completed auctions."
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[13px]">
                <thead>
                  <tr className="border-b border-[var(--border-default)] bg-[var(--bg-table-head)] text-[12px] font-semibold text-[var(--text-secondary)]">
                    <th className="px-5 py-3">Auction Code</th>
                    <th className="px-4 py-3">Chit Group & Branch</th>
                    <th className="px-4 py-3 text-right">Inst #</th>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3 text-right">Pool Value</th>
                    {view === 'Scheduled' && <th className="px-4 py-3 text-right">Eligible</th>}
                    {view === 'Completed' && (
                      <>
                        <th className="px-4 py-3">Winner</th>
                        <th className="px-4 py-3 text-right">Bid Discount</th>
                        <th className="px-4 py-3 text-right">Commission</th>
                        <th className="px-4 py-3 text-right">Dividend / Ticket</th>
                        <th className="px-4 py-3 text-right">Prize Payable</th>
                      </>
                    )}
                    <th className="px-4 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-divider)]">
                  {filtered.map((auc) => {
                    const grp = groups.find((g) => g.id === auc.groupId);
                    const br = branches.find((b) => b.id === auc.branchId);
                    const winner = customers.find((c) => c.id === auc.winnerCustomerId);
                    const eligibleMembers = memberships.filter(
                      (m) => m.groupId === auc.groupId && !m.isPrized && m.status === 'Active'
                    );
                    const isExpanded = expandedAuctionId === auc.id;

                    return (
                      <React.Fragment key={auc.id}>
                        <tr className="h-12 hover:bg-[var(--bg-subtle)]">
                          <td className="px-5 py-3 font-mono text-[12.5px] font-medium text-[var(--text-heading)]">
                            {auc.auctionCode}
                          </td>
                          <td className="px-4 py-3">
                            <p className="font-semibold text-[var(--text-heading)]">
                              {grp?.name ?? auc.groupId}
                            </p>
                            <p className="text-[12px] text-[var(--text-secondary)]">
                              {grp?.groupCode} · {br?.name}
                            </p>
                          </td>
                          <td className="px-4 py-3 text-right font-mono tabular-nums">
                            #{auc.installmentNumber}
                          </td>
                          <td className="px-4 py-3 text-[12.5px] text-[var(--text-secondary)]">
                            {formatDate(auc.conductedAt ?? auc.scheduledDate)}
                          </td>
                          <td className="px-4 py-3 text-right font-mono tabular-nums">
                            {formatINR(auc.chitValue)}
                          </td>
                          {view === 'Scheduled' && (
                            <td className="px-4 py-3 text-right font-mono tabular-nums text-[var(--text-secondary)]">
                              {eligibleMembers.length}
                            </td>
                          )}
                          {view === 'Completed' && (
                            <>
                              <td className="px-4 py-3 text-[13px] font-medium text-[var(--text-heading)]">
                                {winner?.fullName ?? '—'}
                              </td>
                              <td className="px-4 py-3 text-right font-mono tabular-nums">
                                {formatINR(auc.bidDiscountAmount)}
                              </td>
                              <td className="px-4 py-3 text-right font-mono tabular-nums text-[var(--text-secondary)]">
                                {formatINR(auc.foremanCommission)}
                              </td>
                              <td className="px-4 py-3 text-right font-mono tabular-nums text-[var(--color-success)]">
                                {formatINR(auc.dividendPerMember)}
                              </td>
                              <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums">
                                {formatINR(auc.prizePayable)}
                              </td>
                            </>
                          )}
                          <td className="px-4 py-3">
                            <StatusBadge status={auc.status} />
                          </td>
                          <td className="px-5 py-3 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedAuctionId(isExpanded ? null : auc.id)
                                }
                                className="h-8 rounded-[7px] border border-[var(--border-default)] px-2.5 text-[12px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                              >
                                {isExpanded ? 'Hide Details' : 'Details'}
                              </button>
                              {view === 'Scheduled' && can('auction:conduct') && (
                                <button
                                  type="button"
                                  onClick={() => onConductAuction(auc.id)}
                                  className="h-8 rounded-[7px] bg-[var(--color-primary)] px-3 text-[12px] font-medium text-white hover:bg-[var(--color-primary-hover)]"
                                >
                                  Open Floor
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                        {isExpanded && (
                          <tr className="bg-[var(--bg-subtle)]">
                            <td colSpan={12} className="px-6 py-4">
                              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                                <div>
                                  <p className="flex items-center gap-1.5 text-[12px] font-semibold text-[var(--text-heading)]">
                                    <Users className="h-3.5 w-3.5" strokeWidth={1.75} />
                                    Eligible Non-Prized Members ({eligibleMembers.length})
                                  </p>
                                  <div className="mt-2 flex flex-wrap gap-1.5">
                                    {eligibleMembers.map((m) => {
                                      const c = customers.find((cu) => cu.id === m.customerId);
                                      return (
                                        <span
                                          key={m.id}
                                          className="rounded-md border border-[var(--border-default)] bg-[var(--bg-card)] px-2 py-1 text-[11.5px] text-[var(--text-primary)]"
                                        >
                                          #{m.ticketNumber} {c?.fullName ?? m.customerId}
                                        </span>
                                      );
                                    })}
                                  </div>
                                </div>
                                <div>
                                  <p className="text-[12px] font-semibold text-[var(--text-heading)]">
                                    Bid History ({auc.bids?.length ?? 0} bids)
                                  </p>
                                  {(auc.bids?.length ?? 0) === 0 ? (
                                    <p className="mt-1 text-[12px] text-[var(--text-secondary)]">
                                      No floor bids recorded yet.
                                    </p>
                                  ) : (
                                    <ul className="mt-2 space-y-1 text-[12px]">
                                      {(auc.bids ?? []).map((b) => {
                                        const c = customers.find((cu) => cu.id === b.customerId);
                                        return (
                                          <li
                                            key={b.id}
                                            className="flex justify-between rounded bg-[var(--bg-card)] px-2.5 py-1"
                                          >
                                            <span>{c?.fullName ?? b.customerId}</span>
                                            <span className="font-mono font-semibold">
                                              {formatINR(b.bidDiscountAmount)}
                                            </span>
                                          </li>
                                        );
                                      })}
                                    </ul>
                                  )}
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
