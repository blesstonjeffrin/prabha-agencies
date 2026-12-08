import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  CheckSquare,
  Clock,
  CreditCard,
  Download,
  FileSpreadsheet,
  FileText,
  Plus,
  RotateCcw,
  TrendingUp,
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

interface PaymentsPageProps {
  onRecordPayment: () => void;
  onPreviewReceipt: (tx: Transaction) => void;
  onRequestCorrection: (tx: Transaction) => void;
}

type PaymentTab = 'All' | 'Successful' | 'Pending' | 'Failed' | 'Refunds' | 'Reversals';

export const PaymentsPage: React.FC<PaymentsPageProps> = ({
  onRecordPayment,
  onPreviewReceipt,
  onRequestCorrection,
}) => {
  const { transactions, customers, groups, branches, approvals, can, navigate, logExportAudit } =
    useApp();

  const [tab, setTab] = useState<PaymentTab>('All');
  const [search, setSearch] = useState('');
  const [branchFilter, setBranchFilter] = useState('ALL');
  const [modeFilter, setModeFilter] = useState<'ALL' | PaymentMode>('ALL');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [page, setPage] = useState(1);
  const pageSize = 10;

  const hasActiveFilters =
    Boolean(search.trim()) ||
    branchFilter !== 'ALL' ||
    modeFilter !== 'ALL' ||
    Boolean(dateFrom) ||
    Boolean(dateTo);

  const clearFilters = () => {
    setSearch('');
    setBranchFilter('ALL');
    setModeFilter('ALL');
    setDateFrom('');
    setDateTo('');
    setPage(1);
  };

  const pendingApprovalsCount = useMemo(
    () => approvals.filter((a) => a.status === 'Pending').length,
    [approvals]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions.filter((t) => {
      if (tab === 'Pending' && t.status !== 'Pending Verification') return false;
      if (tab === 'Successful' && t.status !== 'Settled') return false;
      if (tab === 'Failed' && t.status !== 'Failed') return false;
      if (tab === 'Refunds' && t.status !== 'Adjustment' && t.type !== 'Adjustment') return false;
      if (tab === 'Reversals' && t.status !== 'Reversed' && t.type !== 'Reversal') return false;

      if (branchFilter !== 'ALL' && t.branchId !== branchFilter) return false;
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
  }, [transactions, customers, groups, tab, branchFilter, modeFilter, dateFrom, dateTo, search]);

  const safePage = Math.min(page, Math.max(1, Math.ceil(filtered.length / pageSize)));
  const paginated = useMemo(
    () => filtered.slice((safePage - 1) * pageSize, safePage * pageSize),
    [filtered, safePage]
  );

  const summary = useMemo(() => {
    const settledInflows = transactions
      .filter((t) => t.status === 'Settled' && t.type === 'Collection')
      .reduce((acc, t) => acc + t.netAmount, 0);
    const payouts = transactions
      .filter((t) => t.status === 'Settled' && t.type === 'Payout')
      .reduce((acc, t) => acc + t.netAmount, 0);
    const pending = transactions.filter((t) => t.status === 'Pending Verification').length;
    const reversals = transactions.filter(
      (t) => t.status === 'Reversed' || t.type === 'Reversal' || t.type === 'Adjustment'
    ).length;
    return { settledInflows, payouts, pending, reversals };
  }, [transactions]);

  const selectCls =
    'h-[38px] rounded-[7px] border border-[var(--border-default)] bg-[var(--bg-input)] px-3 text-[13px] text-[var(--text-primary)] focus:border-[var(--color-primary)] focus:outline-none';

  return (
    <div className="space-y-6">
      <PageHeader
        title="Payments & Ledger Transactions"
        subtitle="Immutable receipt register, prize payouts, pending cheque verifications, and reversal controls."
        actions={
          <>
            <button
              type="button"
              onClick={() => navigate('approvals')}
              className="inline-flex h-[38px] items-center gap-2 whitespace-nowrap rounded-[7px] border border-[var(--border-default)] bg-[var(--bg-card)] px-3.5 text-[13px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
            >
              <CheckSquare className="h-4 w-4 text-[var(--color-primary)]" strokeWidth={1.75} />
              <span>Approvals Queue</span>
              {pendingApprovalsCount > 0 && (
                <span className="rounded-md bg-[var(--color-warning-bg)] px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[var(--color-warning)]">
                  {pendingApprovalsCount}
                </span>
              )}
            </button>

            {can('report:export') && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    exportTransactionsToExcel(filtered, customers, groups, branches);
                    logExportAudit(`Exported ${filtered.length} payment records to Excel.`, 'Report');
                  }}
                  className="inline-flex h-[38px] items-center gap-1.5 whitespace-nowrap rounded-[7px] border border-[var(--border-default)] bg-[var(--bg-card)] px-3.5 text-[13px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                >
                  <FileSpreadsheet className="h-4 w-4 text-[var(--text-secondary)]" strokeWidth={1.75} />
                  <span>Excel</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    exportTransactionsToPDF(filtered, customers, groups, branches);
                    logExportAudit(`Exported ${filtered.length} payment records to PDF.`, 'Report');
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
                onClick={onRecordPayment}
                className="inline-flex h-[38px] items-center gap-2 whitespace-nowrap rounded-[7px] bg-[var(--color-primary)] px-4 text-[13px] font-medium text-white hover:bg-[var(--color-primary-hover)]"
              >
                <Plus className="h-4 w-4" strokeWidth={2} />
                <span>Record Payment</span>
              </button>
            )}
          </>
        }
      />

      {/* KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Settled Receipts"
          value={formatINRCompact(summary.settledInflows)}
          icon={CheckCircle2}
          tone="success"
          helper="Confirmed collections"
        />
        <StatCard
          label="Auction Prize Payouts"
          value={formatINRCompact(summary.payouts)}
          icon={TrendingUp}
          tone="blue"
          helper="Disbursed to prized winners"
        />
        <StatCard
          label="Pending Verification"
          value={summary.pending}
          icon={Clock}
          tone="warning"
          helper="Awaiting cheque / threshold signoff"
        />
        <StatCard
          label="Reversals & Adjustments"
          value={summary.reversals}
          icon={RotateCcw}
          tone="neutral"
          helper="Audited compensating entries"
        />
      </div>

      {/* Tabs + Filters */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-1 rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-card)] p-2 shadow-[var(--shadow-card)]">
          {(
            [
              { id: 'All', label: 'All' },
              { id: 'Successful', label: 'Successful' },
              { id: 'Pending', label: 'Pending' },
              { id: 'Failed', label: 'Failed' },
              { id: 'Refunds', label: 'Refunds' },
              { id: 'Reversals', label: 'Reversals' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setTab(t.id);
                setPage(1);
              }}
              className={`whitespace-nowrap rounded-[7px] px-3.5 py-1.5 text-[12.5px] font-medium transition-colors ${
                tab === t.id
                  ? 'bg-[var(--color-soft-blue)] text-[var(--color-primary)]'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-heading)]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <FilterBar
          searchValue={search}
          onSearchChange={(val) => {
            setSearch(val);
            setPage(1);
          }}
          searchPlaceholder="Search transaction ID, reference, customer, group..."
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
            aria-label="Filter by payment mode"
            value={modeFilter}
            onChange={(e) => {
              setModeFilter(e.target.value as 'ALL' | PaymentMode);
              setPage(1);
            }}
            className={selectCls}
          >
            <option value="ALL">All Methods</option>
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
        </FilterBar>
      </div>

      {/* Part 11 Ledger Table */}
      <section className="overflow-hidden rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-card)] shadow-[var(--shadow-card)]">
        {filtered.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={CreditCard}
              title="No Transactions Found"
              description="No ledger entries match your active payment filter criteria."
            />
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[13px]">
                <thead>
                  <tr className="border-b border-[var(--border-default)] bg-[var(--bg-table-head)] text-[12px] font-semibold text-[var(--text-secondary)]">
                    <th className="px-5 py-3">Transaction ID</th>
                    <th className="px-4 py-3">Customer</th>
                    <th className="px-4 py-3">Group</th>
                    <th className="px-4 py-3 text-right">Amount</th>
                    <th className="px-4 py-3">Method</th>
                    <th className="px-4 py-3">Transaction Date</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Reference</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-divider)]">
                  {paginated.map((tx) => {
                    const cust = customers.find((c) => c.id === tx.customerId);
                    const grp = groups.find((g) => g.id === tx.groupId);
                    return (
                      <tr key={tx.id} className="h-14 hover:bg-[var(--bg-subtle)]">
                        <td className="px-5 py-3">
                          <p className="font-mono text-[12.5px] font-medium text-[var(--text-heading)]">
                            {tx.receiptNumber}
                          </p>
                          <p className="font-mono text-[10.5px] text-[var(--text-muted)]">
                            {tx.type} · {tx.checksum}
                          </p>
                        </td>
                        <td className="px-4 py-3">
                          <button
                            type="button"
                            onClick={() => cust && navigate('customer-360', { customerId: cust.id })}
                            className="font-semibold text-[var(--text-heading)] hover:text-[var(--color-primary)] hover:underline"
                          >
                            {cust?.fullName ?? tx.customerId}
                          </button>
                          <p className="font-mono text-[11px] text-[var(--text-secondary)]">
                            {cust?.customerCode}
                          </p>
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-mono text-[12.5px] font-medium text-[var(--text-primary)]">
                            {grp?.groupCode ?? tx.groupId}
                          </p>
                          <p className="text-[11.5px] text-[var(--text-secondary)]">
                            Inst #{tx.installmentNumber}
                          </p>
                        </td>
                        <td
                          className={`px-4 py-3 text-right font-mono font-semibold tabular-nums ${
                            tx.netAmount < 0
                              ? 'text-[var(--color-danger)]'
                              : tx.type === 'Payout'
                              ? 'text-[var(--color-primary)]'
                              : 'text-[var(--text-heading)]'
                          }`}
                        >
                          {formatINR(tx.netAmount)}
                        </td>
                        <td className="px-4 py-3 text-[13px] text-[var(--text-primary)]">
                          {tx.paymentMode}
                        </td>
                        <td className="px-4 py-3 text-[12.5px] text-[var(--text-secondary)]">
                          {formatDate(tx.date)}
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge status={tx.status} />
                        </td>
                        <td className="px-4 py-3 font-mono text-[11.5px] text-[var(--text-secondary)]">
                          {tx.referenceNo}
                        </td>
                        <td className="px-5 py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => onPreviewReceipt(tx)}
                              className="inline-flex h-8 items-center gap-1 rounded-[7px] border border-[var(--border-default)] px-2.5 text-[12px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                            >
                              <FileText className="h-3.5 w-3.5" strokeWidth={1.75} />
                              <span>Receipt</span>
                            </button>
                            {can('payment:request_correction') &&
                              tx.status !== 'Reversed' &&
                              tx.type === 'Collection' && (
                                <button
                                  type="button"
                                  onClick={() => onRequestCorrection(tx)}
                                  title="Controlled Reversal or Adjustment"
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
              totalItems={filtered.length}
              pageSize={pageSize}
              onPageChange={setPage}
              itemLabel="transactions"
            />
          </>
        )}
      </section>
    </div>
  );
};
