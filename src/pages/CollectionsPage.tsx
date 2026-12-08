import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Clock,
  CreditCard,
  Download,
  FileSpreadsheet,
  FileText,
  Plus,
  ReceiptIndianRupee,
  RotateCcw,
  UserCheck,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { PaymentMode, Transaction } from '../types/chitfund';
import { formatDate, formatINR, formatINRCompact } from '../utils/formatters';
import { exportTransactionsToExcel, exportTransactionsToPDF } from '../utils/exporters';
import { EmptyState } from '../components/ui/EmptyState';
import { FilterBar } from '../components/ui/FilterBar';
import { PageHeader } from '../components/ui/PageHeader';
import { Pagination } from '../components/ui/Pagination';
import { StatCard } from '../components/ui/StatCard';
import { StatusBadge } from '../components/ui/StatusBadge';

interface CollectionsPageProps {
  onRecordPayment: (customerId?: string, membershipId?: string) => void;
  onPreviewReceipt: (tx: Transaction) => void;
  onRequestCorrection: (tx: Transaction) => void;
}

export const CollectionsPage: React.FC<CollectionsPageProps> = ({
  onRecordPayment,
  onPreviewReceipt,
  onRequestCorrection,
}) => {
  const {
    transactions,
    customers,
    groups,
    branches,
    agents,
    memberships,
    can,
    navigate,
    logExportAudit,
  } = useApp();

  const [search, setSearch] = useState('');
  const [branchFilter, setBranchFilter] = useState('ALL');
  const [agentFilter, setAgentFilter] = useState('ALL');
  const [modeFilter, setModeFilter] = useState<'ALL' | PaymentMode>('ALL');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [activeTab, setActiveTab] = useState<'queue' | 'ledger'>('queue');
  const [page, setPage] = useState(1);
  const pageSize = 8;

  const hasActiveFilters =
    Boolean(search.trim()) ||
    branchFilter !== 'ALL' ||
    agentFilter !== 'ALL' ||
    modeFilter !== 'ALL' ||
    Boolean(dateFrom) ||
    Boolean(dateTo);

  const clearFilters = () => {
    setSearch('');
    setBranchFilter('ALL');
    setAgentFilter('ALL');
    setModeFilter('ALL');
    setDateFrom('');
    setDateTo('');
    setPage(1);
  };

  const overdueQueue = useMemo(() => {
    return memberships
      .filter((m) => m.overdueAmount > 0 && m.status === 'Active')
      .map((m) => {
        const cust = customers.find((c) => c.id === m.customerId);
        const grp = groups.find((g) => g.id === m.groupId);
        const br = grp ? branches.find((b) => b.id === grp.branchId) : undefined;
        const ag = cust?.assignedAgentId
          ? agents.find((a) => a.id === cust.assignedAgentId)
          : undefined;
        return { membership: m, customer: cust, group: grp, branch: br, agent: ag };
      })
      .filter((row) => {
        if (branchFilter !== 'ALL' && row.group?.branchId !== branchFilter) return false;
        if (agentFilter !== 'ALL' && row.agent?.id !== agentFilter) return false;
        if (search.trim()) {
          const q = search.trim().toLowerCase();
          const hit =
            row.customer?.fullName.toLowerCase().includes(q) ||
            row.customer?.customerCode.toLowerCase().includes(q) ||
            row.group?.groupCode.toLowerCase().includes(q);
          if (!hit) return false;
        }
        return true;
      })
      .sort((a, b) => b.membership.overdueAmount - a.membership.overdueAmount);
  }, [memberships, customers, groups, branches, agents, branchFilter, agentFilter, search]);

  const collectionTransactions = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions.filter((t) => {
      if (t.type !== 'Collection') return false;
      if (branchFilter !== 'ALL' && t.branchId !== branchFilter) return false;
      if (agentFilter !== 'ALL' && t.collectorAgentId !== agentFilter) return false;
      if (modeFilter !== 'ALL' && t.paymentMode !== modeFilter) return false;
      if (dateFrom && t.date < dateFrom) return false;
      if (dateTo && t.date > dateTo) return false;
      if (q) {
        const cust = customers.find((c) => c.id === t.customerId);
        const grp = groups.find((g) => g.id === t.groupId);
        const hit =
          t.receiptNumber.toLowerCase().includes(q) ||
          t.referenceNo.toLowerCase().includes(q) ||
          cust?.fullName.toLowerCase().includes(q) ||
          grp?.groupCode.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [
    transactions,
    customers,
    groups,
    branchFilter,
    agentFilter,
    modeFilter,
    dateFrom,
    dateTo,
    search,
  ]);

  const activeTotal = activeTab === 'queue' ? overdueQueue.length : collectionTransactions.length;
  const safePage = Math.min(page, Math.max(1, Math.ceil(activeTotal / pageSize)));
  const pagedQueue = useMemo(
    () => overdueQueue.slice((safePage - 1) * pageSize, safePage * pageSize),
    [overdueQueue, safePage]
  );
  const pagedLedger = useMemo(
    () => collectionTransactions.slice((safePage - 1) * pageSize, safePage * pageSize),
    [collectionTransactions, safePage]
  );

  const stats = useMemo(() => {
    const allCollections = transactions.filter((t) => t.type === 'Collection');
    const totalCollected = allCollections
      .filter((t) => t.status === 'Settled')
      .reduce((acc, t) => acc + t.netAmount, 0);
    const pendingClearing = allCollections
      .filter((t) => t.status === 'Pending Verification')
      .reduce((acc, t) => acc + t.netAmount, 0);
    const totalOverdue = memberships.reduce((acc, m) => acc + m.overdueAmount, 0);
    const activeAgentsCount = agents.filter((a) => a.status === 'Active').length;
    return { totalCollected, pendingClearing, totalOverdue, activeAgentsCount };
  }, [transactions, memberships, agents]);

  const selectCls =
    'h-[38px] rounded-[7px] border border-[var(--border-default)] bg-[var(--bg-input)] px-3 text-[13px] font-medium text-[var(--text-primary)] focus:border-[var(--color-primary)] focus:outline-none';

  return (
    <div className="space-y-6">
      <PageHeader
        title="Collections & Overdue Recovery"
        subtitle="Track installment recoveries, agent collection receipts, cheque clearing, and overdue queues."
        actions={
          <>
            {can('report:export') && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    exportTransactionsToExcel(
                      collectionTransactions,
                      customers,
                      groups,
                      branches,
                      'ChitFundPro_Collections.xlsx'
                    );
                    logExportAudit(
                      `Exported ${collectionTransactions.length} collection entries to Excel.`,
                      'Report'
                    );
                  }}
                  className="inline-flex h-[38px] items-center gap-1.5 whitespace-nowrap rounded-[7px] border border-[var(--border-default)] bg-[var(--bg-card)] px-3.5 text-[13px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                >
                  <FileSpreadsheet className="h-4 w-4 text-[var(--text-secondary)]" strokeWidth={1.75} />
                  <span>Excel</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    exportTransactionsToPDF(
                      collectionTransactions,
                      customers,
                      groups,
                      branches,
                      'Installment Collection Ledger'
                    );
                    logExportAudit(
                      `Exported ${collectionTransactions.length} collection entries to PDF.`,
                      'Report'
                    );
                  }}
                  className="inline-flex h-[38px] items-center gap-1.5 whitespace-nowrap rounded-[7px] border border-[var(--border-default)] bg-[var(--bg-card)] px-3.5 text-[13px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                >
                  <Download className="h-4 w-4 text-[var(--text-secondary)]" strokeWidth={1.75} />
                  <span>PDF</span>
                </button>
              </>
            )}

            {can('payment:record') && (
              <button
                type="button"
                onClick={() => onRecordPayment()}
                className="inline-flex h-[38px] items-center gap-2 whitespace-nowrap rounded-[7px] bg-[var(--color-primary)] px-4 text-[13px] font-medium text-white hover:bg-[var(--color-primary-hover)]"
              >
                <Plus className="h-4 w-4" strokeWidth={2} />
                <span>Record Collection</span>
              </button>
            )}
          </>
        }
      />

      {/* KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Settled Collections"
          value={formatINRCompact(stats.totalCollected)}
          icon={CreditCard}
          tone="success"
          helper="Cleared installment inflows"
        />
        <StatCard
          label="Pending Clearing"
          value={formatINRCompact(stats.pendingClearing)}
          icon={Clock}
          tone="warning"
          helper="Cheques & threshold holds"
        />
        <StatCard
          label="Overdue Receivables"
          value={formatINRCompact(stats.totalOverdue)}
          icon={AlertCircle}
          tone="danger"
          helper={`${overdueQueue.length} active arrears ticket(s)`}
        />
        <StatCard
          label="Field Collection Desk"
          value={`${stats.activeAgentsCount} Agents`}
          icon={UserCheck}
          tone="blue"
          helper={`Assigned across ${branches.length} branches`}
          onClick={() => navigate('agents')}
        />
      </div>

      {/* Tabs + FilterBar */}
      <div className="space-y-3">
        <div className="inline-flex rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-card)] p-1 shadow-[var(--shadow-card)]">
          <button
            type="button"
            onClick={() => {
              setActiveTab('queue');
              setPage(1);
            }}
            className={`whitespace-nowrap rounded-[6px] px-3.5 py-1.5 text-[12.5px] font-medium transition-colors ${
              activeTab === 'queue'
                ? 'bg-[var(--color-primary)] text-white'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-heading)]'
            }`}
          >
            Overdue Collection Queue ({overdueQueue.length})
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('ledger');
              setPage(1);
            }}
            className={`whitespace-nowrap rounded-[6px] px-3.5 py-1.5 text-[12.5px] font-medium transition-colors ${
              activeTab === 'ledger'
                ? 'bg-[var(--color-primary)] text-white'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-heading)]'
            }`}
          >
            Collection Receipts ({collectionTransactions.length})
          </button>
        </div>

        <FilterBar
          searchValue={search}
          onSearchChange={(val) => {
            setSearch(val);
            setPage(1);
          }}
          searchPlaceholder="Search receipt #, subscriber, or group..."
          hasActiveFilters={hasActiveFilters}
          onClearFilters={clearFilters}
        >
          <select
            aria-label="Filter by branch"
            value={branchFilter}
            onChange={(e) => {
              setBranchFilter(e.target.value);
              setPage(1);
            }}
            className={selectCls}
          >
            <option value="ALL">All Branches</option>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by agent"
            value={agentFilter}
            onChange={(e) => {
              setAgentFilter(e.target.value);
              setPage(1);
            }}
            className={selectCls}
          >
            <option value="ALL">All Agents</option>
            {agents.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name} ({a.agentCode})
              </option>
            ))}
          </select>

          {activeTab === 'ledger' && (
            <>
              <select
                aria-label="Filter by payment mode"
                value={modeFilter}
                onChange={(e) => {
                  setModeFilter(e.target.value as 'ALL' | PaymentMode);
                  setPage(1);
                }}
                className={selectCls}
              >
                <option value="ALL">All Modes</option>
                <option value="UPI">UPI</option>
                <option value="NEFT/RTGS">NEFT/RTGS</option>
                <option value="Cash">Cash</option>
                <option value="Cheque">Cheque</option>
              </select>

              <input
                type="date"
                aria-label="From date"
                value={dateFrom}
                onChange={(e) => {
                  setDateFrom(e.target.value);
                  setPage(1);
                }}
                className="h-[38px] rounded-[7px] border border-[var(--border-default)] bg-[var(--bg-input)] px-2.5 text-[12.5px] text-[var(--text-primary)]"
              />
              <input
                type="date"
                aria-label="To date"
                value={dateTo}
                onChange={(e) => {
                  setDateTo(e.target.value);
                  setPage(1);
                }}
                className="h-[38px] rounded-[7px] border border-[var(--border-default)] bg-[var(--bg-input)] px-2.5 text-[12.5px] text-[var(--text-primary)]"
              />
            </>
          )}
        </FilterBar>
      </div>

      {/* Content */}
      {activeTab === 'queue' ? (
        <section className="overflow-hidden rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-card)] shadow-[var(--shadow-card)]">
          {overdueQueue.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={AlertCircle}
                title="No Overdue Installments"
                description="All active subscriber tickets matching your filters are current on installments."
              />
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-[13px]">
                  <thead>
                    <tr className="border-b border-[var(--border-default)] bg-[var(--bg-table-head)] text-[12px] font-semibold text-[var(--text-secondary)]">
                      <th className="px-5 py-3">Subscriber</th>
                      <th className="px-4 py-3">Chit Group / Ticket</th>
                      <th className="px-4 py-3">Branch</th>
                      <th className="px-4 py-3">Assigned Agent</th>
                      <th className="px-4 py-3 text-right">Due Months</th>
                      <th className="px-4 py-3 text-right">Overdue Amount</th>
                      <th className="px-5 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-divider)]">
                    {pagedQueue.map(({ membership, customer, group, branch, agent }) => (
                      <tr key={membership.id} className="h-14 hover:bg-[var(--bg-subtle)]">
                        <td className="px-5 py-3">
                          <button
                            type="button"
                            onClick={() =>
                              customer && navigate('customer-360', { customerId: customer.id })
                            }
                            className="font-semibold text-[var(--text-heading)] hover:text-[var(--color-primary)] hover:underline"
                          >
                            {customer?.fullName ?? membership.customerId}
                          </button>
                          <p className="text-[12px] text-[var(--text-secondary)]">
                            {customer?.phone} · {customer?.customerCode}
                          </p>
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-mono text-[12.5px] font-medium text-[var(--text-heading)]">
                            {group?.groupCode} · #{membership.ticketNumber}
                          </p>
                          <p className="text-[12px] text-[var(--text-secondary)]">{group?.name}</p>
                        </td>
                        <td className="px-4 py-3 text-[13px] text-[var(--text-secondary)]">
                          {branch?.name ?? '—'}
                        </td>
                        <td className="px-4 py-3 text-[13px] text-[var(--text-secondary)]">
                          {agent ? `${agent.name} (${agent.agentCode})` : 'Unassigned'}
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums text-[var(--color-warning)]">
                          {membership.overdueMonths} mo
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-[var(--color-danger)]">
                          {formatINR(membership.overdueAmount)}
                        </td>
                        <td className="px-5 py-3 text-right">
                          {can('payment:record') ? (
                            <button
                              type="button"
                              onClick={() => onRecordPayment(membership.customerId, membership.id)}
                              className="h-8 rounded-[7px] bg-[var(--color-primary)] px-3 text-[12px] font-medium text-white hover:bg-[var(--color-primary-hover)]"
                            >
                              Collect Due
                            </button>
                          ) : (
                            <span className="text-[12px] text-[var(--text-muted)]">Read-only</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Pagination
                currentPage={safePage}
                totalItems={overdueQueue.length}
                pageSize={pageSize}
                onPageChange={setPage}
                itemLabel="overdue tickets"
              />
            </>
          )}
        </section>
      ) : (
        <section className="overflow-hidden rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-card)] shadow-[var(--shadow-card)]">
          {collectionTransactions.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={ReceiptIndianRupee}
                title="No Collection Receipts Found"
                description="No installment collection receipts match your selected filters."
              />
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-[13px]">
                  <thead>
                    <tr className="border-b border-[var(--border-default)] bg-[var(--bg-table-head)] text-[12px] font-semibold text-[var(--text-secondary)]">
                      <th className="px-5 py-3">Receipt #</th>
                      <th className="px-4 py-3">Date</th>
                      <th className="px-4 py-3">Customer & Group</th>
                      <th className="px-4 py-3">Collector Agent</th>
                      <th className="px-4 py-3">Mode & Ref</th>
                      <th className="px-4 py-3 text-right">Net Amount</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-5 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-divider)]">
                    {pagedLedger.map((tx) => {
                      const cust = customers.find((c) => c.id === tx.customerId);
                      const grp = groups.find((g) => g.id === tx.groupId);
                      const agent = tx.collectorAgentId
                        ? agents.find((a) => a.id === tx.collectorAgentId)
                        : undefined;
                      return (
                        <tr key={tx.id} className="h-14 hover:bg-[var(--bg-subtle)]">
                          <td className="px-5 py-3 font-mono text-[12.5px] font-medium text-[var(--text-heading)]">
                            {tx.receiptNumber}
                          </td>
                          <td className="px-4 py-3 text-[12.5px] text-[var(--text-secondary)]">
                            {formatDate(tx.date)}
                          </td>
                          <td className="px-4 py-3">
                            <button
                              type="button"
                              onClick={() =>
                                cust && navigate('customer-360', { customerId: cust.id })
                              }
                              className="font-semibold text-[var(--text-heading)] hover:text-[var(--color-primary)] hover:underline"
                            >
                              {cust?.fullName ?? tx.customerId}
                            </button>
                            <p className="text-[12px] text-[var(--text-secondary)]">
                              {grp?.groupCode} · Inst #{tx.installmentNumber}
                            </p>
                          </td>
                          <td className="px-4 py-3 text-[13px] text-[var(--text-secondary)]">
                            {agent ? agent.name : tx.recordedBy}
                          </td>
                          <td className="px-4 py-3">
                            <p className="text-[13px] font-medium text-[var(--text-heading)]">
                              {tx.paymentMode}
                            </p>
                            <p className="font-mono text-[11px] text-[var(--text-secondary)]">
                              {tx.referenceNo}
                            </p>
                          </td>
                          <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-[var(--text-heading)]">
                            {formatINR(tx.netAmount)}
                          </td>
                          <td className="px-4 py-3">
                            <StatusBadge status={tx.status} />
                          </td>
                          <td className="px-5 py-3 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => onPreviewReceipt(tx)}
                                title="Preview & Print Receipt"
                                className="inline-flex h-8 items-center gap-1 rounded-[7px] border border-[var(--border-default)] px-2.5 text-[12px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                              >
                                <FileText className="h-3.5 w-3.5" strokeWidth={1.75} />
                                <span>Receipt</span>
                              </button>
                              {can('payment:request_correction') &&
                                tx.status !== 'Reversed' && (
                                  <button
                                    type="button"
                                    onClick={() => onRequestCorrection(tx)}
                                    title="Request Reversal or Adjustment"
                                    className="inline-flex h-8 w-8 items-center justify-center rounded-[7px] border border-[var(--border-default)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--color-warning)]"
                                  >
                                    <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.75} />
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
                totalItems={collectionTransactions.length}
                pageSize={pageSize}
                onPageChange={setPage}
                itemLabel="collection receipts"
              />
            </>
          )}
        </section>
      )}
    </div>
  );
};
