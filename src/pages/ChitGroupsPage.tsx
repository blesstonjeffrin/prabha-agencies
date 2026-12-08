import React, { useMemo, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  CalendarDays,
  CreditCard,
  Edit3,
  Eye,
  Gavel,
  Layers,
  LayoutGrid,
  List,
  Plus,
  Trash2,
  TrendingUp,
  UserPlus,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ChitGroup } from '../types/chitfund';
import { formatDate, formatDateTime, formatINR, formatINRCompact } from '../utils/formatters';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EmptyState } from '../components/ui/EmptyState';
import { FilterBar } from '../components/ui/FilterBar';
import { PageHeader } from '../components/ui/PageHeader';
import { Pagination } from '../components/ui/Pagination';
import { StatCard } from '../components/ui/StatCard';
import { StatusBadge } from '../components/ui/StatusBadge';

interface ChitGroupsPageProps {
  onCreateGroup: () => void;
  onEditGroup: (group: ChitGroup) => void;
  onEnrollMember: (groupId: string) => void;
  onRecordPayment: (customerId: string, membershipId: string) => void;
}

type DetailTab =
  | 'overview'
  | 'members'
  | 'schedule'
  | 'auctions'
  | 'collections'
  | 'dividends'
  | 'financial'
  | 'activity';

export const ChitGroupsPage: React.FC<ChitGroupsPageProps> = ({
  onCreateGroup,
  onEditGroup,
  onEnrollMember,
  onRecordPayment,
}) => {
  const {
    groups,
    branches,
    memberships,
    customers,
    auctions,
    transactions,
    auditLogs,
    selectedGroupId,
    navigate,
    can,
    removeMemberFromGroup,
  } = useApp();

  const [search, setSearch] = useState('');
  const [branchFilter, setBranchFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [startFrom, setStartFrom] = useState('');
  const [endTo, setEndTo] = useState('');
  const [viewMode, setViewMode] = useState<'table' | 'cards'>('table');
  const [page, setPage] = useState(1);
  const pageSize = 8;

  const [detailTab, setDetailTab] = useState<DetailTab>('overview');
  const [removeTarget, setRemoveTarget] = useState<{ id: string; label: string } | null>(null);

  const activeGroup = useMemo(
    () => (selectedGroupId ? groups.find((g) => g.id === selectedGroupId) : null),
    [selectedGroupId, groups]
  );

  const hasActiveFilters =
    Boolean(search.trim()) ||
    branchFilter !== 'ALL' ||
    statusFilter !== 'ALL' ||
    Boolean(startFrom) ||
    Boolean(endTo);

  const clearFilters = () => {
    setSearch('');
    setBranchFilter('ALL');
    setStatusFilter('ALL');
    setStartFrom('');
    setEndTo('');
    setPage(1);
  };

  const filteredGroups = useMemo(() => {
    const q = search.trim().toLowerCase();
    return groups.filter((g) => {
      if (branchFilter !== 'ALL' && g.branchId !== branchFilter) return false;
      if (statusFilter !== 'ALL' && g.status !== statusFilter) return false;
      if (startFrom && g.startDate < startFrom) return false;
      if (endTo && g.endDate > endTo) return false;
      if (q && !g.name.toLowerCase().includes(q) && !g.groupCode.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [groups, search, branchFilter, statusFilter, startFrom, endTo]);

  const totalPages = Math.max(1, Math.ceil(filteredGroups.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedGroups = useMemo(
    () => filteredGroups.slice((safePage - 1) * pageSize, safePage * pageSize),
    [filteredGroups, safePage]
  );

  // =========================
  // GROUP DETAIL VIEW (8 TABS)
  // =========================
  if (activeGroup) {
    const branch = branches.find((b) => b.id === activeGroup.branchId);
    const groupMembers = memberships
      .filter((m) => m.groupId === activeGroup.id)
      .sort((a, b) => a.ticketNumber - b.ticketNumber);
    const groupAuctions = auctions
      .filter((a) => a.groupId === activeGroup.id)
      .sort((a, b) => b.installmentNumber - a.installmentNumber);
    const groupTransactions = transactions
      .filter((t) => t.groupId === activeGroup.id)
      .sort((a, b) => b.date.localeCompare(a.date));

    const totalCollected = groupTransactions
      .filter((t) => t.type === 'Collection' && t.status === 'Settled')
      .reduce((acc, t) => acc + t.netAmount, 0);
    const totalPayouts = groupTransactions
      .filter((t) => t.type === 'Payout' && t.status === 'Settled')
      .reduce((acc, t) => acc + t.netAmount, 0);
    const totalCommission = groupAuctions
      .filter((a) => a.status === 'Completed')
      .reduce((acc, a) => acc + a.foremanCommission, 0);
    const totalDividendsDistributed = groupAuctions
      .filter((a) => a.status === 'Completed')
      .reduce((acc, a) => acc + a.distributableDividend, 0);
    const totalOverdue = groupMembers.reduce((acc, m) => acc + m.overdueAmount, 0);

    const groupAuditLogs = auditLogs
      .filter(
        (l) =>
          l.entityId === activeGroup.id ||
          l.summary.includes(activeGroup.groupCode) ||
          l.summary.toLowerCase().includes(activeGroup.name.toLowerCase())
      )
      .slice()
      .reverse();

    const scheduleRows = Array.from({ length: activeGroup.durationMonths }).map((_, idx) => {
      const instNo = idx + 1;
      const due = new Date(activeGroup.startDate);
      due.setMonth(due.getMonth() + idx);
      const auc = auctions.find(
        (a) => a.groupId === activeGroup.id && a.installmentNumber === instNo
      );
      const dividend = auc?.dividendPerMember ?? 0;
      const netDue = Math.max(0, activeGroup.monthlyInstallment - dividend);
      const status =
        instNo < activeGroup.currentInstallment
          ? 'Completed'
          : instNo === activeGroup.currentInstallment
          ? 'Active'
          : 'Scheduled';
      return {
        instNo,
        dueDate: due.toISOString().slice(0, 10),
        baseAmount: activeGroup.monthlyInstallment,
        dividend,
        netDue,
        status,
      };
    });

    const tabs: Array<{ id: DetailTab; label: string; count?: number }> = [
      { id: 'overview', label: 'Overview' },
      { id: 'members', label: 'Member List', count: groupMembers.length },
      { id: 'schedule', label: 'Installment Schedule', count: activeGroup.durationMonths },
      { id: 'auctions', label: 'Auction History', count: groupAuctions.length },
      { id: 'collections', label: 'Collection History', count: groupTransactions.length },
      { id: 'dividends', label: 'Dividend Details', count: groupAuctions.filter((a) => a.status === 'Completed').length },
      { id: 'financial', label: 'Financial Summary' },
      { id: 'activity', label: 'Activity Log', count: groupAuditLogs.length },
    ];

    return (
      <div className="space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <button
              type="button"
              onClick={() => navigate('chit-groups', { groupId: undefined })}
              aria-label="Back to all chit groups"
              className="mt-0.5 rounded-[7px] border border-[var(--border-default)] bg-[var(--bg-card)] p-2 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-heading)]"
            >
              <ArrowLeft className="h-4 w-4" strokeWidth={1.75} />
            </button>
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-[24px] leading-tight font-semibold tracking-[-0.02em] text-[var(--text-heading)] sm:text-[26px]">
                  {activeGroup.name}
                </h1>
                <StatusBadge status={activeGroup.status} />
              </div>
              <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
                {activeGroup.groupCode} · {branch?.name} · {formatDate(activeGroup.startDate)} to{' '}
                {formatDate(activeGroup.endDate)}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {can('group:edit') && (
              <button
                type="button"
                onClick={() => onEditGroup(activeGroup)}
                className="inline-flex h-[38px] items-center gap-1.5 rounded-[7px] border border-[var(--border-default)] bg-[var(--bg-card)] px-3.5 text-[13px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
              >
                <Edit3 className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>Edit Group</span>
              </button>
            )}
            {can('group:enroll') && (
              <button
                type="button"
                onClick={() => onEnrollMember(activeGroup.id)}
                className="inline-flex h-[38px] items-center gap-1.5 rounded-[7px] bg-[var(--color-primary)] px-4 text-[13px] font-medium text-white hover:bg-[var(--color-primary-hover)]"
              >
                <UserPlus className="h-4 w-4" strokeWidth={1.75} />
                <span>Add Member</span>
              </button>
            )}
          </div>
        </div>

        {/* Summary KPIs */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            label="Chit Pool Value"
            value={formatINR(activeGroup.chitValue)}
            icon={Layers}
            tone="blue"
            helper={`${activeGroup.durationMonths} monthly installments`}
          />
          <StatCard
            label="Monthly Installment"
            value={formatINR(activeGroup.monthlyInstallment)}
            icon={CreditCard}
            tone="blue"
            helper={`Base per ticket`}
          />
          <StatCard
            label="Cycle Progress"
            value={`${activeGroup.currentInstallment} / ${activeGroup.durationMonths}`}
            icon={CalendarDays}
            tone="success"
            helper={`Next auction ${formatDate(activeGroup.nextAuctionDate)}`}
          />
          <StatCard
            label="Enrolled Tickets"
            value={`${groupMembers.length} / ${activeGroup.memberCapacity}`}
            icon={UserPlus}
            tone="neutral"
            helper={`Overdue ${formatINR(totalOverdue)}`}
          />
        </div>

        {/* 8 Detail Tabs */}
        <div className="flex items-center gap-1 overflow-x-auto border-b border-[var(--border-default)]">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setDetailTab(t.id)}
              className={`shrink-0 whitespace-nowrap border-b-2 px-3.5 py-2.5 text-[13px] font-medium transition-colors ${
                detailTab === t.id
                  ? 'border-[var(--color-primary)] text-[var(--color-primary)]'
                  : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-heading)]'
              }`}
            >
              {t.label}
              {t.count !== undefined && (
                <span className="ml-1.5 font-mono text-[11px] text-[var(--text-muted)]">
                  ({t.count})
                </span>
              )}
            </button>
          ))}
        </div>

        {/* Tab 1: Overview */}
        {detailTab === 'overview' && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <section className="rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-card)] p-5 shadow-[var(--shadow-card)] lg:col-span-2">
              <h2 className="text-[16px] font-semibold text-[var(--text-heading)]">
                Pool Parameters & Statutory Rules
              </h2>
              <dl className="mt-4 grid grid-cols-1 gap-4 text-[13px] sm:grid-cols-2">
                <div className="rounded-[8px] border border-[var(--border-divider)] bg-[var(--bg-subtle)] p-3.5">
                  <dt className="text-[12px] text-[var(--text-secondary)]">Group Code</dt>
                  <dd className="mt-1 font-mono font-semibold text-[var(--text-heading)]">{activeGroup.groupCode}</dd>
                </div>
                <div className="rounded-[8px] border border-[var(--border-divider)] bg-[var(--bg-subtle)] p-3.5">
                  <dt className="text-[12px] text-[var(--text-secondary)]">Operating Branch</dt>
                  <dd className="mt-1 font-semibold text-[var(--text-heading)]">{branch?.name} ({branch?.code})</dd>
                </div>
                <div className="rounded-[8px] border border-[var(--border-divider)] bg-[var(--bg-subtle)] p-3.5">
                  <dt className="text-[12px] text-[var(--text-secondary)]">Foreman Commission Rate</dt>
                  <dd className="mt-1 font-mono font-semibold text-[var(--text-heading)]">{activeGroup.foremanCommissionPct}%</dd>
                </div>
                <div className="rounded-[8px] border border-[var(--border-divider)] bg-[var(--bg-subtle)] p-3.5">
                  <dt className="text-[12px] text-[var(--text-secondary)]">Maximum Bid Discount Cap</dt>
                  <dd className="mt-1 font-mono font-semibold text-[var(--text-heading)]">{activeGroup.maxDiscountPct}%</dd>
                </div>
                <div className="rounded-[8px] border border-[var(--border-divider)] bg-[var(--bg-subtle)] p-3.5">
                  <dt className="text-[12px] text-[var(--text-secondary)]">Term Start / Maturity Date</dt>
                  <dd className="mt-1 font-medium text-[var(--text-heading)]">
                    {formatDate(activeGroup.startDate)} → {formatDate(activeGroup.endDate)}
                  </dd>
                </div>
                <div className="rounded-[8px] border border-[var(--border-divider)] bg-[var(--bg-subtle)] p-3.5">
                  <dt className="text-[12px] text-[var(--text-secondary)]">Next Scheduled Auction</dt>
                  <dd className="mt-1 font-medium text-[var(--color-primary)]">
                    {formatDate(activeGroup.nextAuctionDate)}
                  </dd>
                </div>
              </dl>
            </section>

            <section className="rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-card)] p-5 shadow-[var(--shadow-card)]">
              <h2 className="text-[16px] font-semibold text-[var(--text-heading)]">
                Quick Ledger Snapshot
              </h2>
              <dl className="mt-4 space-y-3 text-[13px]">
                <div className="flex justify-between">
                  <dt className="text-[var(--text-secondary)]">Settled Collections</dt>
                  <dd className="font-mono font-semibold tabular-nums text-[var(--text-heading)]">
                    {formatINR(totalCollected)}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[var(--text-secondary)]">Prize Payouts Released</dt>
                  <dd className="font-mono font-semibold tabular-nums text-[var(--text-heading)]">
                    {formatINR(totalPayouts)}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[var(--text-secondary)]">Dividends Distributed</dt>
                  <dd className="font-mono font-semibold tabular-nums text-[var(--color-success)]">
                    {formatINR(totalDividendsDistributed)}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[var(--text-secondary)]">Foreman Commission</dt>
                  <dd className="font-mono font-semibold tabular-nums text-[var(--color-primary)]">
                    {formatINR(totalCommission)}
                  </dd>
                </div>
                <div className="flex justify-between border-t border-[var(--border-divider)] pt-3">
                  <dt className="text-[var(--text-secondary)]">Overdue Receivables</dt>
                  <dd className="font-mono font-semibold tabular-nums text-[var(--color-danger)]">
                    {formatINR(totalOverdue)}
                  </dd>
                </div>
              </dl>
            </section>
          </div>
        )}

        {/* Tab 2: Member List */}
        {detailTab === 'members' && (
          <section className="overflow-hidden rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-card)] shadow-[var(--shadow-card)]">
            {groupMembers.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  icon={UserPlus}
                  title="No Tickets Assigned"
                  description="Enroll subscribers into this chit group to start monthly collections."
                  actionLabel={can('group:enroll') ? 'Add Member' : undefined}
                  onAction={can('group:enroll') ? () => onEnrollMember(activeGroup.id) : undefined}
                />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-[13px]">
                  <thead>
                    <tr className="border-b border-[var(--border-default)] bg-[var(--bg-table-head)] text-[12px] font-semibold text-[var(--text-secondary)]">
                      <th className="px-5 py-3">Ticket #</th>
                      <th className="px-4 py-3">Subscriber</th>
                      <th className="px-4 py-3">Prize Status</th>
                      <th className="px-4 py-3 text-right">Paid Inst</th>
                      <th className="px-4 py-3 text-right">Total Paid</th>
                      <th className="px-4 py-3 text-right">Overdue</th>
                      <th className="px-5 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-divider)]">
                    {groupMembers.map((m) => {
                      const cust = customers.find((c) => c.id === m.customerId);
                      return (
                        <tr key={m.id} className="h-12 hover:bg-[var(--bg-subtle)]">
                          <td className="px-5 py-3 font-mono font-medium">#{m.ticketNumber}</td>
                          <td className="px-4 py-3">
                            <button
                              type="button"
                              onClick={() => cust && navigate('customer-360', { customerId: cust.id })}
                              className="font-semibold text-[var(--text-heading)] hover:text-[var(--color-primary)] hover:underline"
                            >
                              {cust?.fullName ?? m.customerId}
                            </button>
                            <p className="text-[12px] text-[var(--text-secondary)]">
                              {cust?.customerCode}
                            </p>
                          </td>
                          <td className="px-4 py-3">
                            {m.isPrized ? (
                              <span className="text-[12px] font-medium text-[var(--color-success)]">
                                Prized (Inst #{m.prizedInstallment})
                              </span>
                            ) : (
                              <span className="text-[12px] text-[var(--text-secondary)]">
                                Non-Prized (Eligible)
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-right font-mono tabular-nums">
                            {m.paidInstallments} / {activeGroup.durationMonths}
                          </td>
                          <td className="px-4 py-3 text-right font-mono tabular-nums">
                            {formatINR(m.totalPaid)}
                          </td>
                          <td className="px-4 py-3 text-right font-mono tabular-nums">
                            <span
                              className={
                                m.overdueAmount > 0
                                  ? 'font-semibold text-[var(--color-danger)]'
                                  : 'text-[var(--text-muted)]'
                              }
                            >
                              {formatINR(m.overdueAmount)}
                            </span>
                          </td>
                          <td className="px-5 py-3 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              {can('payment:record') && (
                                <button
                                  type="button"
                                  onClick={() => onRecordPayment(m.customerId, m.id)}
                                  className="h-8 rounded-[7px] bg-[var(--color-primary)] px-3 text-[12px] font-medium text-white hover:bg-[var(--color-primary-hover)]"
                                >
                                  Collect
                                </button>
                              )}
                              {can('group:remove_member') && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setRemoveTarget({
                                      id: m.id,
                                      label: `Ticket #${m.ticketNumber} (${cust?.fullName ?? m.customerId})`,
                                    })
                                  }
                                  title="Remove member ticket (enforces zero-balance & non-prized check)"
                                  className="inline-flex h-8 w-8 items-center justify-center rounded-[7px] border border-[var(--border-default)] text-[var(--text-secondary)] hover:bg-[var(--color-danger-bg)] hover:text-[var(--color-danger)]"
                                >
                                  <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {/* Tab 3: Installment Schedule */}
        {detailTab === 'schedule' && (
          <section className="overflow-hidden rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-card)] shadow-[var(--shadow-card)]">
            <div className="flex items-center justify-between border-b border-[var(--border-divider)] px-5 py-4">
              <div className="flex items-center gap-2">
                <CalendarDays className="h-4 w-4 text-[var(--color-primary)]" strokeWidth={1.75} />
                <h2 className="text-[15px] font-semibold text-[var(--text-heading)]">
                  {activeGroup.durationMonths}-Month Installment Schedule
                </h2>
              </div>
              <span className="text-[12px] text-[var(--text-secondary)]">
                Base Installment: {formatINR(activeGroup.monthlyInstallment)} / ticket
              </span>
            </div>
            <div className="max-h-[480px] overflow-auto">
              <table className="w-full text-left text-[13px]">
                <thead className="sticky top-0 bg-[var(--bg-table-head)] text-[12px] font-semibold text-[var(--text-secondary)]">
                  <tr className="border-b border-[var(--border-default)]">
                    <th className="px-5 py-3">Installment #</th>
                    <th className="px-4 py-3">Due Month</th>
                    <th className="px-4 py-3 text-right">Base Installment</th>
                    <th className="px-4 py-3 text-right">Dividend Credited</th>
                    <th className="px-4 py-3 text-right">Net Ticket Payable</th>
                    <th className="px-5 py-3">Cycle Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-divider)]">
                  {scheduleRows.map((row) => (
                    <tr key={row.instNo} className="h-11 hover:bg-[var(--bg-subtle)]">
                      <td className="px-5 py-2.5 font-mono font-medium">#{row.instNo}</td>
                      <td className="px-4 py-2.5 text-[var(--text-secondary)]">
                        {formatDate(row.dueDate)}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                        {formatINR(row.baseAmount)}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[var(--color-success)]">
                        {row.dividend > 0 ? `- ${formatINR(row.dividend)}` : '—'}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono font-semibold tabular-nums text-[var(--text-heading)]">
                        {formatINR(row.netDue)}
                      </td>
                      <td className="px-5 py-2.5">
                        <StatusBadge status={row.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* Tab 4: Auction History */}
        {detailTab === 'auctions' && (
          <section className="overflow-hidden rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-card)] shadow-[var(--shadow-card)]">
            {groupAuctions.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  icon={Gavel}
                  title="No Auctions Recorded"
                  description="Schedule or conduct monthly auctions for this group in the Auctions workspace."
                  actionLabel="Open Auctions"
                  onAction={() => navigate('auctions')}
                />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-[13px]">
                  <thead>
                    <tr className="border-b border-[var(--border-default)] bg-[var(--bg-table-head)] text-[12px] font-semibold text-[var(--text-secondary)]">
                      <th className="px-5 py-3">Auction</th>
                      <th className="px-4 py-3">Date</th>
                      <th className="px-4 py-3">Winner</th>
                      <th className="px-4 py-3 text-right">Bid Discount</th>
                      <th className="px-4 py-3 text-right">Dividend / Member</th>
                      <th className="px-4 py-3 text-right">Prize Payable</th>
                      <th className="px-5 py-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-divider)]">
                    {groupAuctions.map((a) => {
                      const winner = customers.find((c) => c.id === a.winnerCustomerId);
                      return (
                        <tr key={a.id} className="h-12 hover:bg-[var(--bg-subtle)]">
                          <td className="px-5 py-3 font-mono text-[12.5px] font-medium">
                            {a.auctionCode} (Inst #{a.installmentNumber})
                          </td>
                          <td className="px-4 py-3 text-[12.5px] text-[var(--text-secondary)]">
                            {formatDate(a.conductedAt ?? a.scheduledDate)}
                          </td>
                          <td className="px-4 py-3 text-[13px] font-medium">
                            {winner?.fullName ?? 'Pending Auction'}
                          </td>
                          <td className="px-4 py-3 text-right font-mono tabular-nums">
                            {a.bidDiscountAmount ? formatINR(a.bidDiscountAmount) : '—'}
                          </td>
                          <td className="px-4 py-3 text-right font-mono tabular-nums text-[var(--color-success)]">
                            {a.dividendPerMember ? formatINR(a.dividendPerMember) : '—'}
                          </td>
                          <td className="px-4 py-3 text-right font-mono tabular-nums">
                            {a.prizePayable ? formatINR(a.prizePayable) : '—'}
                          </td>
                          <td className="px-5 py-3">
                            <StatusBadge status={a.status} />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {/* Tab 5: Collection History */}
        {detailTab === 'collections' && (
          <section className="overflow-hidden rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-card)] shadow-[var(--shadow-card)]">
            {groupTransactions.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  icon={CreditCard}
                  title="No Ledger Transactions"
                  description="No collections or payouts have been posted for this chit group yet."
                />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-[13px]">
                  <thead>
                    <tr className="border-b border-[var(--border-default)] bg-[var(--bg-table-head)] text-[12px] font-semibold text-[var(--text-secondary)]">
                      <th className="px-5 py-3">Receipt #</th>
                      <th className="px-4 py-3">Date</th>
                      <th className="px-4 py-3">Subscriber</th>
                      <th className="px-4 py-3">Type / Inst</th>
                      <th className="px-4 py-3">Method</th>
                      <th className="px-4 py-3 text-right">Net Amount</th>
                      <th className="px-5 py-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-divider)]">
                    {groupTransactions.map((tx) => {
                      const cust = customers.find((c) => c.id === tx.customerId);
                      return (
                        <tr key={tx.id} className="h-12 hover:bg-[var(--bg-subtle)]">
                          <td className="px-5 py-3 font-mono text-[12.5px] font-medium">
                            {tx.receiptNumber}
                          </td>
                          <td className="px-4 py-3 text-[12.5px] text-[var(--text-secondary)]">
                            {formatDate(tx.date)}
                          </td>
                          <td className="px-4 py-3 font-medium text-[var(--text-heading)]">
                            {cust?.fullName ?? tx.customerId}
                          </td>
                          <td className="px-4 py-3 text-[12.5px] text-[var(--text-secondary)]">
                            {tx.type} · Inst #{tx.installmentNumber}
                          </td>
                          <td className="px-4 py-3 text-[12.5px]">{tx.paymentMode}</td>
                          <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums">
                            {formatINR(tx.netAmount)}
                          </td>
                          <td className="px-5 py-3">
                            <StatusBadge status={tx.status} />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {/* Tab 6: Dividend Details */}
        {detailTab === 'dividends' && (
          <section className="overflow-hidden rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-card)] shadow-[var(--shadow-card)]">
            {groupAuctions.filter((a) => a.status === 'Completed').length === 0 ? (
              <div className="p-6">
                <EmptyState
                  icon={TrendingUp}
                  title="No Dividends Declared Yet"
                  description="Dividends are calculated and credited after each monthly auction closes."
                />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-[13px]">
                  <thead>
                    <tr className="border-b border-[var(--border-default)] bg-[var(--bg-table-head)] text-[12px] font-semibold text-[var(--text-secondary)]">
                      <th className="px-5 py-3">Installment</th>
                      <th className="px-4 py-3">Auction Code</th>
                      <th className="px-4 py-3 text-right">Bid Discount</th>
                      <th className="px-4 py-3 text-right">Foreman Commission</th>
                      <th className="px-4 py-3 text-right">Distributable Pool</th>
                      <th className="px-5 py-3 text-right">Dividend / Ticket</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-divider)]">
                    {groupAuctions
                      .filter((a) => a.status === 'Completed')
                      .map((a) => (
                        <tr key={a.id} className="h-12 hover:bg-[var(--bg-subtle)]">
                          <td className="px-5 py-3 font-mono font-medium">#{a.installmentNumber}</td>
                          <td className="px-4 py-3 font-mono text-[12.5px]">{a.auctionCode}</td>
                          <td className="px-4 py-3 text-right font-mono tabular-nums">
                            {formatINR(a.bidDiscountAmount)}
                          </td>
                          <td className="px-4 py-3 text-right font-mono tabular-nums text-[var(--text-secondary)]">
                            {formatINR(a.foremanCommission)}
                          </td>
                          <td className="px-4 py-3 text-right font-mono tabular-nums">
                            {formatINR(a.distributableDividend)}
                          </td>
                          <td className="px-5 py-3 text-right font-mono font-semibold tabular-nums text-[var(--color-success)]">
                            {formatINR(a.dividendPerMember)}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {/* Tab 7: Financial Summary */}
        {detailTab === 'financial' && (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-card)] p-5 shadow-[var(--shadow-card)]">
              <p className="text-[12px] font-medium text-[var(--text-secondary)]">Cumulative Inflows</p>
              <p className="mt-2 font-mono text-[22px] font-semibold tabular-nums text-[var(--text-heading)]">
                {formatINR(totalCollected)}
              </p>
              <p className="mt-1 text-[12px] text-[var(--text-muted)]">Settled installment collections</p>
            </div>
            <div className="rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-card)] p-5 shadow-[var(--shadow-card)]">
              <p className="text-[12px] font-medium text-[var(--text-secondary)]">Prize Disbursements</p>
              <p className="mt-2 font-mono text-[22px] font-semibold tabular-nums text-[var(--text-heading)]">
                {formatINR(totalPayouts)}
              </p>
              <p className="mt-1 text-[12px] text-[var(--text-muted)]">Approved & settled payouts</p>
            </div>
            <div className="rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-card)] p-5 shadow-[var(--shadow-card)]">
              <p className="text-[12px] font-medium text-[var(--text-secondary)]">Foreman Commission</p>
              <p className="mt-2 font-mono text-[22px] font-semibold tabular-nums text-[var(--color-primary)]">
                {formatINR(totalCommission)}
              </p>
              <p className="mt-1 text-[12px] text-[var(--text-muted)]">{activeGroup.foremanCommissionPct}% statutory fee</p>
            </div>
            <div className="rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-card)] p-5 shadow-[var(--shadow-card)]">
              <p className="text-[12px] font-medium text-[var(--text-secondary)]">Overdue Balance</p>
              <p className="mt-2 font-mono text-[22px] font-semibold tabular-nums text-[var(--color-danger)]">
                {formatINR(totalOverdue)}
              </p>
              <p className="mt-1 text-[12px] text-[var(--text-muted)]">Across enrolled tickets</p>
            </div>
          </div>
        )}

        {/* Tab 8: Activity Log */}
        {detailTab === 'activity' && (
          <section className="rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-card)] p-5 shadow-[var(--shadow-card)]">
            <div className="mb-4 flex items-center gap-2">
              <Activity className="h-4 w-4 text-[var(--color-primary)]" strokeWidth={1.75} />
              <h2 className="text-[15px] font-semibold text-[var(--text-heading)]">
                Group Audit & Activity Log
              </h2>
            </div>
            {groupAuditLogs.length === 0 ? (
              <EmptyState
                icon={Activity}
                title="No Group Activity Yet"
                description="Group configuration changes, ticket enrollments, and auction logs appear here."
              />
            ) : (
              <div className="divide-y divide-[var(--border-divider)]">
                {groupAuditLogs.map((log) => (
                  <div key={log.id} className="flex flex-wrap items-start justify-between gap-3 py-3.5">
                    <div>
                      <div className="flex items-center gap-2">
                        <StatusBadge status={log.entityType} />
                        <span className="font-mono text-[12px] font-semibold text-[var(--text-heading)]">
                          {log.action.replace(/_/g, ' ')}
                        </span>
                      </div>
                      <p className="mt-1 text-[13px] text-[var(--text-primary)]">{log.summary}</p>
                      <p className="mt-0.5 text-[11.5px] text-[var(--text-secondary)]">
                        Actor: {log.actorName} ({log.actorRole})
                      </p>
                    </div>
                    <span className="font-mono text-[11.5px] tabular-nums text-[var(--text-muted)]">
                      {formatDateTime(log.timestamp)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        <ConfirmDialog
          open={Boolean(removeTarget)}
          title={`Remove ${removeTarget?.label ?? 'Member'}?`}
          description="Accounting policy allows ticket removal only for non-prized subscribers with zero settled installments. This action is audited."
          confirmLabel="Remove Ticket"
          tone="danger"
          onCancel={() => setRemoveTarget(null)}
          onConfirm={() => {
            if (removeTarget) {
              removeMemberFromGroup(removeTarget.id);
              setRemoveTarget(null);
            }
          }}
        />
      </div>
    );
  }

  // =========================
  // GROUPS LIST VIEW (TABLE + OPTIONAL CARDS)
  // =========================
  return (
    <div className="space-y-5">
      <PageHeader
        title="Chit Groups"
        subtitle="Manage pool denominations, start/end dates, installment schedules, and subscriber allocations."
        actions={
          <>
            <div className="inline-flex h-[38px] items-center rounded-[7px] border border-[var(--border-default)] bg-[var(--bg-card)] p-0.5">
              <button
                type="button"
                onClick={() => setViewMode('table')}
                aria-label="Table view"
                className={`inline-flex h-8 items-center gap-1.5 rounded-[5px] px-2.5 text-[12px] font-medium transition-colors ${
                  viewMode === 'table'
                    ? 'bg-[var(--color-soft-blue)] text-[var(--color-primary)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-heading)]'
                }`}
              >
                <List className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>Table</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('cards')}
                aria-label="Card view"
                className={`inline-flex h-8 items-center gap-1.5 rounded-[5px] px-2.5 text-[12px] font-medium transition-colors ${
                  viewMode === 'cards'
                    ? 'bg-[var(--color-soft-blue)] text-[var(--color-primary)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-heading)]'
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>Cards</span>
              </button>
            </div>

            {can('group:create') && (
              <button
                type="button"
                onClick={onCreateGroup}
                className="inline-flex h-[38px] items-center gap-2 whitespace-nowrap rounded-[7px] bg-[var(--color-primary)] px-4 text-[13px] font-medium text-white hover:bg-[var(--color-primary-hover)]"
              >
                <Plus className="h-4 w-4" strokeWidth={2} />
                <span>Create Chit Group</span>
              </button>
            )}
          </>
        }
      />

      {/* Filter Bar */}
      <FilterBar
        searchValue={search}
        onSearchChange={(val) => {
          setSearch(val);
          setPage(1);
        }}
        searchPlaceholder="Search by Group ID or Name..."
        hasActiveFilters={hasActiveFilters}
        onClearFilters={clearFilters}
      >
        <select
          aria-label="Filter groups by branch"
          value={branchFilter}
          onChange={(e) => {
            setBranchFilter(e.target.value);
            setPage(1);
          }}
          className="h-[38px] rounded-[7px] border border-[var(--border-default)] bg-[var(--bg-input)] px-3 text-[13px] font-medium text-[var(--text-primary)] focus:border-[var(--color-primary)] focus:outline-none"
        >
          <option value="ALL">All Branches</option>
          {branches.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter groups by status"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="h-[38px] rounded-[7px] border border-[var(--border-default)] bg-[var(--bg-input)] px-3 text-[13px] font-medium text-[var(--text-primary)] focus:border-[var(--color-primary)] focus:outline-none"
        >
          <option value="ALL">All Statuses</option>
          <option value="Active">Active</option>
          <option value="Forming">Forming</option>
          <option value="Completed">Completed</option>
        </select>

        <div className="flex items-center gap-1.5">
          <input
            type="date"
            aria-label="Start date from"
            title="Start Date From"
            value={startFrom}
            onChange={(e) => {
              setStartFrom(e.target.value);
              setPage(1);
            }}
            className="h-[38px] rounded-[7px] border border-[var(--border-default)] bg-[var(--bg-input)] px-2.5 text-[12.5px] text-[var(--text-primary)] focus:border-[var(--color-primary)] focus:outline-none"
          />
          <span className="text-[12px] text-[var(--text-muted)]">to</span>
          <input
            type="date"
            aria-label="End date to"
            title="End Date To"
            value={endTo}
            onChange={(e) => {
              setEndTo(e.target.value);
              setPage(1);
            }}
            className="h-[38px] rounded-[7px] border border-[var(--border-default)] bg-[var(--bg-input)] px-2.5 text-[12.5px] text-[var(--text-primary)] focus:border-[var(--color-primary)] focus:outline-none"
          />
        </div>
      </FilterBar>

      {filteredGroups.length === 0 ? (
        <EmptyState
          icon={Layers}
          title="No Chit Groups Found"
          description="No chit groups match the current filters."
          actionLabel={can('group:create') ? 'Create Chit Group' : undefined}
          onAction={can('group:create') ? onCreateGroup : undefined}
        />
      ) : viewMode === 'table' ? (
        <div className="overflow-hidden rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-card)] shadow-[var(--shadow-card)]">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px]">
              <thead>
                <tr className="border-b border-[var(--border-default)] bg-[var(--bg-table-head)] text-[12px] font-semibold text-[var(--text-secondary)]">
                  <th className="px-5 py-3">Group ID</th>
                  <th className="px-4 py-3">Group Name</th>
                  <th className="px-4 py-3 text-right">Chit Value</th>
                  <th className="px-4 py-3 text-right">Monthly Installment</th>
                  <th className="px-4 py-3 text-right">Members</th>
                  <th className="px-4 py-3 text-right">Duration</th>
                  <th className="px-4 py-3">Start Date</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-divider)]">
                {paginatedGroups.map((g) => {
                  const br = branches.find((b) => b.id === g.branchId);
                  const enrolled = memberships.filter((m) => m.groupId === g.id).length;
                  return (
                    <tr key={g.id} className="h-14 transition-colors hover:bg-[var(--bg-subtle)]">
                      <td className="px-5 py-3 font-mono text-[12.5px] font-medium text-[var(--text-heading)]">
                        {g.groupCode}
                      </td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => navigate('chit-groups', { groupId: g.id })}
                          className="text-left font-semibold text-[var(--text-heading)] hover:text-[var(--color-primary)] hover:underline"
                        >
                          {g.name}
                        </button>
                        <p className="text-[12px] text-[var(--text-secondary)]">{br?.name}</p>
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-medium tabular-nums">
                        {formatINR(g.chitValue)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">
                        {formatINR(g.monthlyInstallment)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">
                        {enrolled} / {g.memberCapacity}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-[var(--text-secondary)]">
                        {g.currentInstallment} / {g.durationMonths} mos
                      </td>
                      <td className="px-4 py-3 text-[12.5px] text-[var(--text-secondary)]">
                        {formatDate(g.startDate)}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={g.status} />
                      </td>
                      <td className="px-5 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => navigate('chit-groups', { groupId: g.id })}
                            className="inline-flex h-8 items-center gap-1 rounded-[7px] bg-[var(--color-primary)] px-2.5 text-[12px] font-medium text-white hover:bg-[var(--color-primary-hover)]"
                          >
                            <Eye className="h-3.5 w-3.5" strokeWidth={1.75} />
                            <span>View</span>
                          </button>
                          {can('group:enroll') && (
                            <button
                              type="button"
                              onClick={() => onEnrollMember(g.id)}
                              className="h-8 rounded-[7px] border border-[var(--border-default)] px-2.5 text-[12px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                            >
                              + Member
                            </button>
                          )}
                          {can('group:edit') && (
                            <button
                              type="button"
                              onClick={() => onEditGroup(g)}
                              className="h-8 rounded-[7px] border border-[var(--border-default)] px-2.5 text-[12px] font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-heading)]"
                            >
                              Edit
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <Pagination
            currentPage={safePage}
            totalItems={filteredGroups.length}
            pageSize={pageSize}
            onPageChange={setPage}
            itemLabel="chit groups"
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {filteredGroups.map((g) => {
            const br = branches.find((b) => b.id === g.branchId);
            const enrolled = memberships.filter((m) => m.groupId === g.id).length;
            const progressPct = Math.round((g.currentInstallment / g.durationMonths) * 100);
            return (
              <div
                key={g.id}
                className="flex flex-col justify-between rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-card)] p-5 shadow-[var(--shadow-card)] transition-colors hover:border-[var(--border-strong)]"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-mono text-[12px] text-[var(--text-secondary)]">
                        {g.groupCode} · {br?.name}
                      </p>
                      <h2 className="mt-1 text-[16px] font-semibold text-[var(--text-heading)]">
                        {g.name}
                      </h2>
                      <p className="mt-0.5 text-[12px] text-[var(--text-muted)]">
                        Term: {formatDate(g.startDate)} – {formatDate(g.endDate)}
                      </p>
                    </div>
                    <StatusBadge status={g.status} />
                  </div>

                  <div className="mt-4 grid grid-cols-3 gap-3 border-t border-[var(--border-divider)] pt-4">
                    <div>
                      <p className="text-[11px] text-[var(--text-secondary)]">Pool Value</p>
                      <p className="mt-0.5 font-mono text-[14px] font-semibold tabular-nums text-[var(--text-heading)]">
                        {formatINRCompact(g.chitValue)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-[var(--text-secondary)]">Installment</p>
                      <p className="mt-0.5 font-mono text-[14px] font-semibold tabular-nums text-[var(--text-heading)]">
                        {formatINRCompact(g.monthlyInstallment)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-[var(--text-secondary)]">Members</p>
                      <p className="mt-0.5 font-mono text-[14px] font-semibold tabular-nums text-[var(--text-heading)]">
                        {enrolled} / {g.memberCapacity}
                      </p>
                    </div>
                  </div>

                  <div className="mt-4">
                    <div className="flex items-center justify-between text-[12px] text-[var(--text-secondary)]">
                      <span>
                        Cycle {g.currentInstallment} of {g.durationMonths} months
                      </span>
                      <span className="font-mono tabular-nums">{progressPct}%</span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                      <div
                        className="h-full rounded-full bg-[var(--color-primary)]"
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-divider)] pt-4 text-[12px]">
                  <span className="text-[var(--text-secondary)]">
                    Next Auction: {formatDate(g.nextAuctionDate)}
                  </span>
                  <div className="flex items-center gap-2">
                    {can('group:edit') && (
                      <button
                        type="button"
                        onClick={() => onEditGroup(g)}
                        className="h-8 rounded-[7px] border border-[var(--border-default)] px-2.5 font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                      >
                        Edit
                      </button>
                    )}
                    {can('group:enroll') && (
                      <button
                        type="button"
                        onClick={() => onEnrollMember(g.id)}
                        className="h-8 rounded-[7px] border border-[var(--border-default)] px-2.5 font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                      >
                        + Member
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => navigate('chit-groups', { groupId: g.id })}
                      className="h-8 rounded-[7px] bg-[var(--color-primary)] px-3 font-medium text-white hover:bg-[var(--color-primary-hover)]"
                    >
                      Open Ledger
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
