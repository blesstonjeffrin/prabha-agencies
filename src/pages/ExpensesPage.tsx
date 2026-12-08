import React, { useMemo, useState } from 'react';
import { Building2, FileSpreadsheet, Layers, Plus, Receipt, TrendingDown } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ExpenseEntry } from '../types/chitfund';
import { exportGenericSheetToExcel } from '../utils/exporters';
import { formatDate, formatINR, formatINRCompact } from '../utils/formatters';
import { EmptyState } from '../components/ui/EmptyState';
import { FilterBar } from '../components/ui/FilterBar';
import { FormField, INPUT_CLASS, SELECT_CLASS } from '../components/ui/FormField';
import { Modal } from '../components/ui/Modal';
import { PageHeader } from '../components/ui/PageHeader';
import { Pagination } from '../components/ui/Pagination';
import { StatCard } from '../components/ui/StatCard';

const EXPENSE_CATEGORIES: ExpenseEntry['category'][] = [
  'Branch Rent & Utilities',
  'Staff Salaries',
  'Agent Commission',
  'Legal & Stamp Duty',
  'Operations',
];

const PAGE_SIZE = 10;

export const ExpensesPage: React.FC = () => {
  const { expenses, branches, recordExpense, can, logExportAudit, navigate } = useApp();

  const [search, setSearch] = useState('');
  const [branchFilter, setBranchFilter] = useState<'ALL' | string>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | ExpenseEntry['category']>('ALL');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [branchId, setBranchId] = useState(branches[0]?.id ?? 'br_chn');
  const [category, setCategory] = useState<ExpenseEntry['category']>('Operations');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');

  const canManage = can('accounting:manage');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...expenses]
      .sort((a, b) => b.date.localeCompare(a.date))
      .filter((ex) => {
        if (branchFilter !== 'ALL' && ex.branchId !== branchFilter) return false;
        if (categoryFilter !== 'ALL' && ex.category !== categoryFilter) return false;
        if (dateFrom && ex.date < dateFrom) return false;
        if (dateTo && ex.date > dateTo) return false;
        if (q) {
          const hit =
            ex.voucherNo.toLowerCase().includes(q) ||
            ex.description.toLowerCase().includes(q) ||
            ex.category.toLowerCase().includes(q) ||
            ex.recordedBy.toLowerCase().includes(q);
          if (!hit) return false;
        }
        return true;
      });
  }, [expenses, search, branchFilter, categoryFilter, dateFrom, dateTo]);

  const metrics = useMemo(() => {
    const totalAmount = filtered.reduce((acc, e) => acc + e.amount, 0);
    const byCategory = EXPENSE_CATEGORIES.map((cat) => ({
      category: cat,
      amount: filtered.filter((e) => e.category === cat).reduce((acc, e) => acc + e.amount, 0),
    })).sort((a, b) => b.amount - a.amount);

    const topCategory = byCategory[0] && byCategory[0].amount > 0 ? byCategory[0].category : '—';
    const avgPerBranch = branches.length > 0 ? Math.round(totalAmount / branches.length) : totalAmount;

    return {
      totalAmount,
      voucherCount: filtered.length,
      topCategory,
      avgPerBranch,
      byCategory,
    };
  }, [filtered, branches.length]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginated = useMemo(
    () => filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [filtered, safePage]
  );

  const hasActiveFilters =
    search.trim() !== '' ||
    branchFilter !== 'ALL' ||
    categoryFilter !== 'ALL' ||
    dateFrom !== '' ||
    dateTo !== '';

  const clearFilters = () => {
    setSearch('');
    setBranchFilter('ALL');
    setCategoryFilter('ALL');
    setDateFrom('');
    setDateTo('');
    setPage(1);
  };

  const handleRecordExpense = (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = Math.round(Number(amount));
    if (!numericAmount || numericAmount <= 0 || !description.trim()) return;
    const created = recordExpense({
      branchId,
      category,
      date,
      amount: numericAmount,
      description: description.trim(),
    });
    if (created) {
      setModalOpen(false);
      setAmount('');
      setDescription('');
    }
  };

  const handleExport = () => {
    exportGenericSheetToExcel(
      'Expenses',
      filtered.map((ex) => ({
        'Voucher #': ex.voucherNo,
        Date: formatDate(ex.date),
        Branch: branches.find((b) => b.id === ex.branchId)?.name ?? ex.branchId,
        Category: ex.category,
        Description: ex.description,
        'Recorded By': ex.recordedBy,
        'Amount (INR)': ex.amount,
      })),
      'ArthaChit_Expense_Register.xlsx'
    );
    logExportAudit(`Exported ${filtered.length} branch expense vouchers to Excel.`, 'Expense');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Branch Expenses & Vouchers"
        subtitle="Track branch rent, staff payroll, agent commissions, stamp duties, and operating expenditure."
        actions={
          <>
            {can('report:export') && (
              <button
                type="button"
                onClick={handleExport}
                className="inline-flex h-[38px] items-center gap-1.5 whitespace-nowrap rounded-[7px] border border-[var(--border-default)] bg-[var(--bg-card)] px-3.5 text-[13px] font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
              >
                <FileSpreadsheet className="h-4 w-4 text-[var(--text-secondary)]" strokeWidth={1.75} />
                <span>Export (.xlsx)</span>
              </button>
            )}
            {canManage && (
              <button
                type="button"
                onClick={() => setModalOpen(true)}
                className="inline-flex h-[38px] items-center gap-2 whitespace-nowrap rounded-[7px] bg-[var(--color-primary)] px-4 text-[13px] font-medium text-white transition-colors hover:bg-[var(--color-primary-hover)]"
              >
                <Plus className="h-4 w-4" strokeWidth={1.75} />
                <span>Record Expense</span>
              </button>
            )}
          </>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Total Operating Expenses"
          value={formatINRCompact(metrics.totalAmount)}
          icon={TrendingDown}
          tone="danger"
          helper={formatINR(metrics.totalAmount)}
        />
        <StatCard
          label="Expense Vouchers"
          value={metrics.voucherCount}
          icon={Receipt}
          tone="blue"
          helper={hasActiveFilters ? 'Matching current filters' : 'Recorded ledger vouchers'}
        />
        <StatCard
          label="Highest Spend Head"
          value={metrics.topCategory === '—' ? '—' : metrics.topCategory.split(' ')[0]}
          icon={Layers}
          tone="warning"
          helper={metrics.topCategory}
        />
        <StatCard
          label="Branch Overhead Avg"
          value={formatINRCompact(metrics.avgPerBranch)}
          icon={Building2}
          tone="neutral"
          helper={`Across ${branches.length} active branches`}
        />
      </div>

      <FilterBar
        searchValue={search}
        onSearchChange={(val) => {
          setSearch(val);
          setPage(1);
        }}
        searchPlaceholder="Search voucher #, narration, or operator..."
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
          className="h-[38px] rounded-[7px] border border-[var(--border-default)] bg-[var(--bg-input)] px-3 text-[13px] text-[var(--text-primary)] focus:border-[var(--color-primary)] focus:outline-none"
        >
          <option value="ALL">All Branches</option>
          {branches.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by expense category"
          value={categoryFilter}
          onChange={(e) => {
            setCategoryFilter(e.target.value as 'ALL' | ExpenseEntry['category']);
            setPage(1);
          }}
          className="h-[38px] rounded-[7px] border border-[var(--border-default)] bg-[var(--bg-input)] px-3 text-[13px] text-[var(--text-primary)] focus:border-[var(--color-primary)] focus:outline-none"
        >
          <option value="ALL">All Categories</option>
          {EXPENSE_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <input
          type="date"
          aria-label="Filter from date"
          value={dateFrom}
          onChange={(e) => {
            setDateFrom(e.target.value);
            setPage(1);
          }}
          className="h-[38px] rounded-[7px] border border-[var(--border-default)] bg-[var(--bg-input)] px-2.5 text-[12.5px] text-[var(--text-primary)] focus:border-[var(--color-primary)] focus:outline-none"
        />

        <input
          type="date"
          aria-label="Filter to date"
          value={dateTo}
          onChange={(e) => {
            setDateTo(e.target.value);
            setPage(1);
          }}
          className="h-[38px] rounded-[7px] border border-[var(--border-default)] bg-[var(--bg-input)] px-2.5 text-[12.5px] text-[var(--text-primary)] focus:border-[var(--color-primary)] focus:outline-none"
        />
      </FilterBar>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-4">
        <section className="overflow-hidden rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-card)] shadow-[var(--shadow-card)] lg:col-span-3">
          {filtered.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={Receipt}
                title="No Expense Vouchers Match Filters"
                description="Adjust your branch, category, or date range filters, or record a new voucher."
                actionLabel={hasActiveFilters ? 'Clear Filters' : undefined}
                onAction={hasActiveFilters ? clearFilters : undefined}
              />
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-[13.5px]">
                  <thead>
                    <tr className="border-b border-[var(--border-default)] bg-[var(--bg-table-head)] text-[12px] font-medium text-[var(--text-secondary)]">
                      <th className="px-5 py-3">Voucher #</th>
                      <th className="px-4 py-3">Date</th>
                      <th className="px-4 py-3">Branch</th>
                      <th className="px-4 py-3">Category</th>
                      <th className="px-4 py-3">Description</th>
                      <th className="px-4 py-3">Recorded By</th>
                      <th className="px-5 py-3 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-divider)]">
                    {paginated.map((ex) => {
                      const br = branches.find((b) => b.id === ex.branchId);
                      return (
                        <tr key={ex.id} className="h-[52px] hover:bg-[var(--bg-subtle)]">
                          <td className="px-5 py-3 font-mono text-[12.5px] font-medium text-[var(--text-heading)]">
                            {ex.voucherNo}
                          </td>
                          <td className="px-4 py-3 text-[12.5px] text-[var(--text-secondary)] tabular-nums">
                            {formatDate(ex.date)}
                          </td>
                          <td className="px-4 py-3 text-[13px]">
                            {br ? (
                              <button
                                type="button"
                                onClick={() => navigate('branches', { branchId: br.id })}
                                className="font-medium text-[var(--color-primary)] hover:underline"
                              >
                                {br.name}
                              </button>
                            ) : (
                              ex.branchId
                            )}
                          </td>
                          <td className="px-4 py-3 font-medium text-[var(--text-primary)]">
                            {ex.category}
                          </td>
                          <td className="px-4 py-3 text-[13px] text-[var(--text-secondary)]">
                            {ex.description}
                          </td>
                          <td className="px-4 py-3 text-[12.5px] text-[var(--text-secondary)]">
                            {ex.recordedBy}
                          </td>
                          <td className="px-5 py-3 text-right font-mono font-semibold tabular-nums text-[var(--color-danger)]">
                            {formatINR(ex.amount)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot>
                    <tr className="border-t border-[var(--border-default)] bg-[var(--bg-table-head)] font-semibold">
                      <td colSpan={6} className="px-5 py-3 text-[12.5px] text-[var(--text-secondary)]">
                        Filtered Register Total ({filtered.length} vouchers)
                      </td>
                      <td className="px-5 py-3 text-right font-mono text-[13.5px] tabular-nums text-[var(--color-danger)]">
                        {formatINR(metrics.totalAmount)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>

              <Pagination
                currentPage={safePage}
                totalItems={filtered.length}
                pageSize={PAGE_SIZE}
                onPageChange={setPage}
                itemLabel="vouchers"
              />
            </>
          )}
        </section>

        {/* Category Breakdown Summary */}
        <aside className="h-fit rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-card)] p-5 shadow-[var(--shadow-card)]">
          <h2 className="border-b border-[var(--border-divider)] pb-3 text-[15px] font-semibold text-[var(--text-heading)]">
            Expense Breakdown
          </h2>
          <div className="mt-4 space-y-4">
            {metrics.byCategory.map((item) => {
              const pct =
                metrics.totalAmount > 0 ? Math.round((item.amount / metrics.totalAmount) * 100) : 0;
              return (
                <div key={item.category}>
                  <div className="flex items-center justify-between text-[12.5px]">
                    <span className="font-medium text-[var(--text-primary)]">{item.category}</span>
                    <span className="font-mono font-semibold tabular-nums text-[var(--text-heading)]">
                      {formatINR(item.amount)}
                    </span>
                  </div>
                  <div className="mt-1.5 flex items-center gap-2">
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                      <div
                        className="h-full rounded-full bg-[var(--color-primary)]"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="w-9 text-right font-mono text-[11px] tabular-nums text-[var(--text-muted)]">
                      {pct}%
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </aside>
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Record Operating Expense Voucher"
        subtitle="Post a branch expenditure directly into the double-entry operating expense ledger."
        footer={
          <>
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="h-[38px] rounded-[7px] border border-[var(--border-default)] bg-[var(--bg-card)] px-4 text-[13px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="record-expense-form"
              className="h-[38px] rounded-[7px] bg-[var(--color-primary)] px-4 text-[13px] font-medium text-white hover:bg-[var(--color-primary-hover)]"
            >
              Post Expense Voucher
            </button>
          </>
        }
      >
        <form id="record-expense-form" onSubmit={handleRecordExpense} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField label="Branch" required>
            <select
              value={branchId}
              onChange={(e) => setBranchId(e.target.value)}
              className={SELECT_CLASS}
            >
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name} ({b.code})
                </option>
              ))}
            </select>
          </FormField>

          <FormField label="Expense Category" required>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as ExpenseEntry['category'])}
              className={SELECT_CLASS}
            >
              {EXPENSE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </FormField>

          <FormField label="Voucher Date" required>
            <input
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className={INPUT_CLASS}
            />
          </FormField>

          <FormField label="Amount (INR)" required>
            <input
              type="number"
              min={1}
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="15000"
              className={`${INPUT_CLASS} font-mono tabular-nums`}
            />
          </FormField>

          <FormField label="Narration / Description" required className="sm:col-span-2">
            <input
              type="text"
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g. Monthly office lease settlement or registrar filing fee"
              className={INPUT_CLASS}
            />
          </FormField>
        </form>
      </Modal>
    </div>
  );
};
