import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  DollarSign,
  FileSpreadsheet,
  Landmark,
  Layers,
  Plus,
  Printer,
  TrendingDown,
  TrendingUp,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ExpenseEntry } from '../types/chitfund';
import { exportGenericSheetToExcel } from '../utils/exporters';
import { formatDate, formatINR, formatINRCompact } from '../utils/formatters';
import { FormField, INPUT_CLASS, SELECT_CLASS } from '../components/ui/FormField';
import { PageHeader } from '../components/ui/PageHeader';
import { StatCard } from '../components/ui/StatCard';
import { StatusBadge } from '../components/ui/StatusBadge';

type AccountingTab =
  | 'income-expense'
  | 'chart-of-accounts'
  | 'general-ledger'
  | 'journal'
  | 'trial-balance'
  | 'pnl'
  | 'balance-sheet'
  | 'cash-flow';

const EXPENSE_CATEGORIES: ExpenseEntry['category'][] = [
  'Branch Rent & Utilities',
  'Staff Salaries',
  'Agent Commission',
  'Legal & Stamp Duty',
  'Operations',
];

export const AccountingPage: React.FC = () => {
  const {
    transactions,
    auctions,
    expenses,
    branches,
    memberships,
    customers,
    groups,
    recordExpense,
    can,
    logExportAudit,
  } = useApp();

  const [tab, setTab] = useState<AccountingTab>('income-expense');
  const [showVoucherForm, setShowVoucherForm] = useState(false);

  const [voucherBranchId, setVoucherBranchId] = useState(branches[0]?.id ?? 'br_chn');
  const [voucherCategory, setVoucherCategory] = useState<ExpenseEntry['category']>('Operations');
  const [voucherDate, setVoucherDate] = useState(new Date().toISOString().slice(0, 10));
  const [voucherAmount, setVoucherAmount] = useState('');
  const [voucherDesc, setVoucherDesc] = useState('');

  const accountingMetrics = useMemo(() => {
    const settledCollections = transactions
      .filter((t) => t.status === 'Settled' && t.type === 'Collection')
      .reduce((acc, t) => acc + t.netAmount, 0);

    const lateFeeIncome = transactions
      .filter((t) => t.status === 'Settled' && t.type === 'Collection')
      .reduce((acc, t) => acc + t.lateFee, 0);

    const auctionPayouts = transactions
      .filter((t) => t.status === 'Settled' && t.type === 'Payout')
      .reduce((acc, t) => acc + t.netAmount, 0);

    const completedAuctions = auctions.filter((a) => a.status === 'Completed');
    const foremanCommissionIncome = completedAuctions.reduce(
      (acc, a) => acc + a.foremanCommission,
      0
    );
    const totalDividendsDeclared = completedAuctions.reduce(
      (acc, a) => acc + a.distributableDividend,
      0
    );

    const totalOperatingExpenses = expenses.reduce((acc, e) => acc + e.amount, 0);
    const totalReceivables = memberships.reduce((acc, m) => acc + m.overdueAmount, 0);

    const totalRevenue = foremanCommissionIncome + lateFeeIncome;
    const netProfit = totalRevenue - totalOperatingExpenses;
    const cashAtBank = Math.max(0, settledCollections - auctionPayouts - totalOperatingExpenses);
    const subscriberPoolLiability = Math.max(0, settledCollections - auctionPayouts);

    return {
      settledCollections,
      lateFeeIncome,
      auctionPayouts,
      foremanCommissionIncome,
      totalDividendsDeclared,
      totalOperatingExpenses,
      totalReceivables,
      totalRevenue,
      netProfit,
      cashAtBank,
      subscriberPoolLiability,
    };
  }, [transactions, auctions, expenses, memberships]);

  const ledgerEntries = useMemo(() => {
    const rows: Array<{
      id: string;
      date: string;
      ref: string;
      account: string;
      particulars: string;
      debit: number;
      credit: number;
    }> = [];

    transactions
      .filter((t) => t.status === 'Settled')
      .forEach((t) => {
        const cust = customers.find((c) => c.id === t.customerId);
        const grp = groups.find((g) => g.id === t.groupId);
        if (t.type === 'Collection') {
          rows.push({
            id: `${t.id}_dr`,
            date: t.date,
            ref: t.receiptNumber,
            account: 'Bank / Cash Clearing A/c',
            particulars: `Installment from ${cust?.fullName ?? t.customerId} (${grp?.groupCode ?? ''})`,
            debit: t.netAmount,
            credit: 0,
          });
          rows.push({
            id: `${t.id}_cr`,
            date: t.date,
            ref: t.receiptNumber,
            account: 'Chit Subscriber Pool Liability',
            particulars: `Ticket installment #${t.installmentNumber} credited`,
            debit: 0,
            credit: t.netAmount,
          });
        } else if (t.type === 'Payout') {
          rows.push({
            id: `${t.id}_dr`,
            date: t.date,
            ref: t.receiptNumber,
            account: 'Chit Subscriber Pool Liability',
            particulars: `Prized chit disbursement to ${cust?.fullName ?? t.customerId}`,
            debit: t.netAmount,
            credit: 0,
          });
          rows.push({
            id: `${t.id}_cr`,
            date: t.date,
            ref: t.receiptNumber,
            account: 'Bank / Cash Clearing A/c',
            particulars: `NEFT/RTGS payout settlement (${grp?.groupCode ?? ''})`,
            debit: 0,
            credit: t.netAmount,
          });
        }
      });

    auctions
      .filter((a) => a.status === 'Completed')
      .forEach((a) => {
        const d = a.conductedAt ?? a.scheduledDate;
        rows.push({
          id: `${a.id}_comm`,
          date: d,
          ref: a.auctionCode,
          account: 'Foreman Commission Income A/c',
          particulars: `Statutory 5% foreman commission on ${a.auctionCode}`,
          debit: 0,
          credit: a.foremanCommission,
        });
      });

    expenses.forEach((ex) => {
      rows.push({
        id: ex.id,
        date: ex.date,
        ref: ex.voucherNo,
        account: ex.category,
        particulars: ex.description,
        debit: ex.amount,
        credit: 0,
      });
    });

    return rows.sort((a, b) => b.date.localeCompare(a.date));
  }, [transactions, auctions, expenses, customers, groups]);

  const ledgerTotals = useMemo(() => {
    return ledgerEntries.reduce(
      (acc, r) => ({
        debit: Math.round(acc.debit + r.debit),
        credit: Math.round(acc.credit + r.credit),
      }),
      { debit: 0, credit: 0 }
    );
  }, [ledgerEntries]);

  const trialBalanceRows = useMemo(() => {
    return [
      {
        code: '1010',
        account: 'Cash & Scheduled Bank Balances',
        group: 'Asset',
        debit: accountingMetrics.cashAtBank,
        credit: 0,
      },
      {
        code: '1120',
        account: 'Subscriber Overdue Receivables',
        group: 'Asset',
        debit: accountingMetrics.totalReceivables,
        credit: 0,
      },
      {
        code: '2010',
        account: 'Chit Subscriber Pool Liability',
        group: 'Liability',
        debit: 0,
        credit: accountingMetrics.subscriberPoolLiability,
      },
      {
        code: '4010',
        account: 'Foreman Commission Income',
        group: 'Revenue',
        debit: 0,
        credit: accountingMetrics.foremanCommissionIncome,
      },
      {
        code: '4020',
        account: 'Late Fee & Penalty Income',
        group: 'Revenue',
        debit: 0,
        credit: accountingMetrics.lateFeeIncome,
      },
      {
        code: '5010',
        account: 'Branch Operating & Staff Expenses',
        group: 'Expense',
        debit: accountingMetrics.totalOperatingExpenses,
        credit: 0,
      },
    ];
  }, [accountingMetrics]);

  const trialBalanceTotals = useMemo(() => {
    return trialBalanceRows.reduce(
      (acc, r) => ({
        debit: Math.round(acc.debit + r.debit),
        credit: Math.round(acc.credit + r.credit),
      }),
      { debit: 0, credit: 0 }
    );
  }, [trialBalanceRows]);

  const chartOfAccounts = useMemo(() => {
    const expenseByCat = (cat: ExpenseEntry['category']) =>
      Math.round(expenses.filter((e) => e.category === cat).reduce((s, e) => s + e.amount, 0));

    return [
      {
        code: '1010',
        name: 'Cash & Scheduled Bank Clearing A/c',
        category: 'Asset',
        normalBalance: 'Debit',
        balance: Math.round(accountingMetrics.cashAtBank),
        status: 'Active',
      },
      {
        code: '1120',
        name: 'Subscriber Installment Receivables',
        category: 'Asset',
        normalBalance: 'Debit',
        balance: Math.round(accountingMetrics.totalReceivables),
        status: 'Active',
      },
      {
        code: '2010',
        name: 'Chit Subscriber Pool Liability',
        category: 'Liability',
        normalBalance: 'Credit',
        balance: Math.round(accountingMetrics.subscriberPoolLiability),
        status: 'Active',
      },
      {
        code: '2040',
        name: 'Auction Dividend Distributable Reserve',
        category: 'Liability',
        normalBalance: 'Credit',
        balance: Math.round(accountingMetrics.totalDividendsDeclared),
        status: 'Active',
      },
      {
        code: '4010',
        name: 'Foreman Commission Income (Statutory 5%)',
        category: 'Income',
        normalBalance: 'Credit',
        balance: Math.round(accountingMetrics.foremanCommissionIncome),
        status: 'Active',
      },
      {
        code: '4020',
        name: 'Late Fee & Cheque Return Penalty Income',
        category: 'Income',
        normalBalance: 'Credit',
        balance: Math.round(accountingMetrics.lateFeeIncome),
        status: 'Active',
      },
      {
        code: '5010',
        name: 'Branch Rent & Utilities Expense',
        category: 'Expense',
        normalBalance: 'Debit',
        balance: expenseByCat('Branch Rent & Utilities'),
        status: 'Active',
      },
      {
        code: '5020',
        name: 'Staff Salaries & Payroll Expense',
        category: 'Expense',
        normalBalance: 'Debit',
        balance: expenseByCat('Staff Salaries'),
        status: 'Active',
      },
      {
        code: '5030',
        name: 'Field Agent Commission Expense',
        category: 'Expense',
        normalBalance: 'Debit',
        balance: expenseByCat('Agent Commission'),
        status: 'Active',
      },
      {
        code: '5040',
        name: 'Legal, Registrar & Stamp Duty',
        category: 'Expense',
        normalBalance: 'Debit',
        balance: expenseByCat('Legal & Stamp Duty'),
        status: 'Active',
      },
      {
        code: '5050',
        name: 'General Branch Operations',
        category: 'Expense',
        normalBalance: 'Debit',
        balance: expenseByCat('Operations'),
        status: 'Active',
      },
    ];
  }, [accountingMetrics, expenses]);

  const handleSaveVoucher = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Math.round(Number(voucherAmount));
    if (!amt || amt <= 0 || !voucherDesc.trim()) return;
    const created = recordExpense({
      branchId: voucherBranchId,
      category: voucherCategory,
      date: voucherDate,
      amount: amt,
      description: voucherDesc.trim(),
    });
    if (created) {
      setShowVoucherForm(false);
      setVoucherAmount('');
      setVoucherDesc('');
    }
  };

  const handleExportWorkbook = () => {
    exportGenericSheetToExcel(
      'GeneralLedger',
      ledgerEntries.map((r) => ({
        Date: formatDate(r.date),
        Reference: r.ref,
        Account: r.account,
        Particulars: r.particulars,
        'Debit (INR)': r.debit,
        'Credit (INR)': r.credit,
      })),
      'ArthaChit_Accounting_Ledger.xlsx'
    );
    logExportAudit('Exported General Ledger & Accounting Statements to Excel.', 'Report');
  };

  const handlePrintStatement = () => {
    window.print();
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Accounting & Financial Statements"
        subtitle="Double-entry general ledger, chart of accounts, expense vouchers, trial balance, P&L, balance sheet, and cash flow."
        actions={
          <>
            <button
              type="button"
              onClick={handlePrintStatement}
              className="inline-flex h-[38px] items-center gap-1.5 whitespace-nowrap rounded-[7px] border border-[var(--border-default)] bg-[var(--bg-card)] px-3.5 text-[13px] font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)] print:hidden"
            >
              <Printer className="h-4 w-4 text-[var(--text-secondary)]" strokeWidth={1.75} />
              <span>Print Statement</span>
            </button>
            {can('report:export') && (
              <button
                type="button"
                onClick={handleExportWorkbook}
                className="inline-flex h-[38px] items-center gap-1.5 whitespace-nowrap rounded-[7px] border border-[var(--border-default)] bg-[var(--bg-card)] px-3.5 text-[13px] font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)] print:hidden"
              >
                <FileSpreadsheet className="h-4 w-4 text-[var(--text-secondary)]" strokeWidth={1.75} />
                <span>Export Ledger (.xlsx)</span>
              </button>
            )}
            {can('accounting:manage') && (
              <button
                type="button"
                onClick={() => setShowVoucherForm((s) => !s)}
                className="inline-flex h-[38px] items-center gap-2 whitespace-nowrap rounded-[7px] bg-[var(--color-primary)] px-4 text-[13px] font-medium text-white transition-colors hover:bg-[var(--color-primary-hover)] print:hidden"
              >
                <Plus className="h-4 w-4" strokeWidth={1.75} />
                <span>Record Expense Voucher</span>
              </button>
            )}
          </>
        }
      />

      {/* KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Foreman & Fee Revenue"
          value={formatINRCompact(accountingMetrics.totalRevenue)}
          icon={TrendingUp}
          tone="blue"
          helper={formatINR(accountingMetrics.totalRevenue)}
        />
        <StatCard
          label="Operating Expenses"
          value={formatINRCompact(accountingMetrics.totalOperatingExpenses)}
          icon={TrendingDown}
          tone="danger"
          helper={formatINR(accountingMetrics.totalOperatingExpenses)}
        />
        <StatCard
          label="Net Operating Margin"
          value={formatINRCompact(accountingMetrics.netProfit)}
          icon={DollarSign}
          tone={accountingMetrics.netProfit >= 0 ? 'success' : 'danger'}
          helper={formatINR(accountingMetrics.netProfit)}
        />
        <StatCard
          label="Cash & Bank Ledger"
          value={formatINRCompact(accountingMetrics.cashAtBank)}
          icon={Landmark}
          tone="neutral"
          helper={formatINR(accountingMetrics.cashAtBank)}
        />
      </div>

      {showVoucherForm && (
        <form
          onSubmit={handleSaveVoucher}
          className="rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-card)] p-5 shadow-[var(--shadow-card)]"
        >
          <div className="flex items-center justify-between border-b border-[var(--border-divider)] pb-3">
            <h2 className="text-[15px] font-semibold text-[var(--text-heading)]">
              Post Branch Operating Expense Voucher
            </h2>
            <button
              type="button"
              onClick={() => setShowVoucherForm(false)}
              className="rounded-[7px] p-1 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-4">
            <FormField label="Branch" required>
              <select
                value={voucherBranchId}
                onChange={(e) => setVoucherBranchId(e.target.value)}
                className={SELECT_CLASS}
              >
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </FormField>
            <FormField label="Expense Head" required>
              <select
                value={voucherCategory}
                onChange={(e) => setVoucherCategory(e.target.value as ExpenseEntry['category'])}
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
                value={voucherDate}
                onChange={(e) => setVoucherDate(e.target.value)}
                className={INPUT_CLASS}
              />
            </FormField>
            <FormField label="Amount (INR)" required>
              <input
                type="number"
                min={1}
                required
                value={voucherAmount}
                onChange={(e) => setVoucherAmount(e.target.value)}
                placeholder="15000"
                className={`${INPUT_CLASS} font-mono tabular-nums`}
              />
            </FormField>
            <FormField label="Narration / Description" required className="sm:col-span-4">
              <input
                type="text"
                required
                value={voucherDesc}
                onChange={(e) => setVoucherDesc(e.target.value)}
                placeholder="e.g. Monthly office lease settlement or registrar filing fee"
                className={INPUT_CLASS}
              />
            </FormField>
          </div>
          <div className="mt-4 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowVoucherForm(false)}
              className="h-[38px] rounded-[7px] border border-[var(--border-default)] bg-[var(--bg-card)] px-4 text-[13px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="h-[38px] rounded-[7px] bg-[var(--color-primary)] px-4 text-[13px] font-medium text-white hover:bg-[var(--color-primary-hover)]"
            >
              Post Expense Voucher
            </button>
          </div>
        </form>
      )}

      {/* Accounting Sub-Tabs */}
      <div className="flex flex-wrap items-center gap-1 border-b border-[var(--border-default)] print:hidden">
        {(
          [
            { id: 'income-expense', label: 'Income & Expenses' },
            { id: 'chart-of-accounts', label: 'Chart of Accounts' },
            { id: 'general-ledger', label: 'General Ledger' },
            { id: 'journal', label: 'Journal Entries' },
            { id: 'trial-balance', label: 'Trial Balance' },
            { id: 'pnl', label: 'Profit & Loss' },
            { id: 'balance-sheet', label: 'Balance Sheet' },
            { id: 'cash-flow', label: 'Cash Flow' },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`border-b-2 px-4 py-2.5 text-[13px] font-medium whitespace-nowrap transition-colors ${
              tab === t.id
                ? 'border-[var(--color-primary)] text-[var(--color-primary)]'
                : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {tab === 'income-expense' && (
        <section className="overflow-hidden rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-card)] shadow-[var(--shadow-card)]">
          <div className="flex items-center justify-between border-b border-[var(--border-divider)] px-5 py-4">
            <h2 className="text-[15px] font-semibold text-[var(--text-heading)]">
              Operating Expense Vouchers
            </h2>
            <span className="font-mono text-[13px] font-semibold tabular-nums text-[var(--color-danger)]">
              Total: {formatINR(accountingMetrics.totalOperatingExpenses)}
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13.5px]">
              <thead>
                <tr className="border-b border-[var(--border-default)] bg-[var(--bg-table-head)] text-[12px] font-medium text-[var(--text-secondary)]">
                  <th className="px-5 py-3">Voucher #</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Branch</th>
                  <th className="px-4 py-3">Expense Head</th>
                  <th className="px-4 py-3">Description</th>
                  <th className="px-4 py-3">Recorded By</th>
                  <th className="px-5 py-3 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-divider)]">
                {expenses.map((ex) => {
                  const br = branches.find((b) => b.id === ex.branchId);
                  return (
                    <tr key={ex.id} className="h-[52px] hover:bg-[var(--bg-subtle)]">
                      <td className="px-5 py-3 font-mono text-[12.5px] font-medium text-[var(--text-heading)]">
                        {ex.voucherNo}
                      </td>
                      <td className="px-4 py-3 text-[12.5px] text-[var(--text-secondary)] tabular-nums">
                        {formatDate(ex.date)}
                      </td>
                      <td className="px-4 py-3 text-[13px]">{br?.name ?? ex.branchId}</td>
                      <td className="px-4 py-3 text-[13px] font-medium">{ex.category}</td>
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
                    Total Branch Expenditure ({expenses.length} vouchers)
                  </td>
                  <td className="px-5 py-3 text-right font-mono text-[13.5px] tabular-nums text-[var(--color-danger)]">
                    {formatINR(accountingMetrics.totalOperatingExpenses)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </section>
      )}

      {tab === 'chart-of-accounts' && (
        <section className="overflow-hidden rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-card)] shadow-[var(--shadow-card)]">
          <div className="flex items-center justify-between border-b border-[var(--border-divider)] px-5 py-4">
            <div className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-[var(--color-primary)]" strokeWidth={1.75} />
              <h2 className="text-[15px] font-semibold text-[var(--text-heading)]">
                Statutory Chit Fund Chart of Accounts
              </h2>
            </div>
            <span className="text-[12px] text-[var(--text-secondary)]">
              {chartOfAccounts.length} GL heads
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13.5px]">
              <thead>
                <tr className="border-b border-[var(--border-default)] bg-[var(--bg-table-head)] text-[12px] font-medium text-[var(--text-secondary)]">
                  <th className="px-5 py-3">GL Code</th>
                  <th className="px-4 py-3">Account Name</th>
                  <th className="px-4 py-3">Classification</th>
                  <th className="px-4 py-3">Normal Balance</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Current Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-divider)]">
                {chartOfAccounts.map((acct) => (
                  <tr key={acct.code} className="h-[52px] hover:bg-[var(--bg-subtle)]">
                    <td className="px-5 py-3 font-mono text-[12.5px] font-semibold text-[var(--color-primary)]">
                      {acct.code}
                    </td>
                    <td className="px-4 py-3 font-medium text-[var(--text-heading)]">
                      {acct.name}
                    </td>
                    <td className="px-4 py-3 text-[12.5px] text-[var(--text-secondary)]">
                      {acct.category}
                    </td>
                    <td className="px-4 py-3 text-[12.5px] text-[var(--text-secondary)]">
                      {acct.normalBalance}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={acct.status} />
                    </td>
                    <td className="px-5 py-3 text-right font-mono font-semibold tabular-nums text-[var(--text-heading)]">
                      {formatINR(acct.balance)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {(tab === 'general-ledger' || tab === 'journal') && (
        <section className="overflow-hidden rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-card)] shadow-[var(--shadow-card)]">
          <div className="flex items-center justify-between border-b border-[var(--border-divider)] px-5 py-4">
            <div className="flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-[var(--color-primary)]" strokeWidth={1.75} />
              <h2 className="text-[15px] font-semibold text-[var(--text-heading)]">
                {tab === 'general-ledger'
                  ? 'Chronological General Ledger'
                  : 'Double-Entry Journal Postings'}
              </h2>
            </div>
            <span className="text-[12px] text-[var(--text-secondary)] tabular-nums">
              {ledgerEntries.length} postings
            </span>
          </div>
          <div className="max-h-[540px] overflow-auto">
            <table className="w-full text-left text-[13.5px]">
              <thead className="sticky top-0 bg-[var(--bg-table-head)] text-[12px] font-medium text-[var(--text-secondary)]">
                <tr className="border-b border-[var(--border-default)]">
                  <th className="px-5 py-3">Date</th>
                  <th className="px-4 py-3">Ref #</th>
                  <th className="px-4 py-3">Ledger Account</th>
                  <th className="px-4 py-3">Particulars</th>
                  <th className="px-4 py-3 text-right">Debit</th>
                  <th className="px-5 py-3 text-right">Credit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-divider)]">
                {ledgerEntries.map((row) => (
                  <tr key={row.id} className="h-11 hover:bg-[var(--bg-subtle)]">
                    <td className="px-5 py-2.5 text-[12.5px] text-[var(--text-secondary)] tabular-nums">
                      {formatDate(row.date)}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-[12px]">{row.ref}</td>
                    <td className="px-4 py-2.5 font-medium text-[var(--text-heading)]">
                      {row.account}
                    </td>
                    <td className="px-4 py-2.5 text-[12.5px] text-[var(--text-secondary)]">
                      {row.particulars}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                      {row.debit > 0 ? formatINR(row.debit) : '—'}
                    </td>
                    <td className="px-5 py-2.5 text-right font-mono tabular-nums">
                      {row.credit > 0 ? formatINR(row.credit) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="sticky bottom-0 border-t border-[var(--border-default)] bg-[var(--bg-table-head)] font-semibold">
                <tr>
                  <td colSpan={4} className="px-5 py-3 text-[12.5px] text-[var(--text-secondary)]">
                    Cumulative Ledger Totals ({ledgerEntries.length} postings)
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-[13.5px] tabular-nums text-[var(--text-heading)]">
                    {formatINR(ledgerTotals.debit)}
                  </td>
                  <td className="px-5 py-3 text-right font-mono text-[13.5px] tabular-nums text-[var(--text-heading)]">
                    {formatINR(ledgerTotals.credit)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </section>
      )}

      {tab === 'trial-balance' && (
        <section className="overflow-hidden rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-card)] shadow-[var(--shadow-card)]">
          <div className="border-b border-[var(--border-divider)] px-5 py-4">
            <h2 className="text-[15px] font-semibold text-[var(--text-heading)]">
              Trial Balance Summary
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13.5px]">
              <thead>
                <tr className="border-b border-[var(--border-default)] bg-[var(--bg-table-head)] text-[12px] font-medium text-[var(--text-secondary)]">
                  <th className="px-5 py-3">GL Code</th>
                  <th className="px-4 py-3">Account Head</th>
                  <th className="px-4 py-3">Classification</th>
                  <th className="px-4 py-3 text-right">Debit Balance</th>
                  <th className="px-5 py-3 text-right">Credit Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-divider)]">
                {trialBalanceRows.map((r) => (
                  <tr key={r.code} className="h-[52px] hover:bg-[var(--bg-subtle)]">
                    <td className="px-5 py-3 font-mono text-[12.5px] text-[var(--text-secondary)]">
                      {r.code}
                    </td>
                    <td className="px-4 py-3 font-medium text-[var(--text-heading)]">{r.account}</td>
                    <td className="px-4 py-3 text-[12.5px] text-[var(--text-secondary)]">
                      {r.group}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">
                      {r.debit > 0 ? formatINR(r.debit) : '—'}
                    </td>
                    <td className="px-5 py-3 text-right font-mono tabular-nums">
                      {r.credit > 0 ? formatINR(r.credit) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t border-[var(--border-default)] bg-[var(--bg-table-head)] font-semibold">
                  <td colSpan={3} className="px-5 py-3 text-[12.5px] text-[var(--text-secondary)]">
                    Trial Balance Totals
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-[13.5px] tabular-nums text-[var(--text-heading)]">
                    {formatINR(trialBalanceTotals.debit)}
                  </td>
                  <td className="px-5 py-3 text-right font-mono text-[13.5px] tabular-nums text-[var(--text-heading)]">
                    {formatINR(trialBalanceTotals.credit)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </section>
      )}

      {tab === 'pnl' && (
        <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-card)] p-5 shadow-[var(--shadow-card)]">
            <h2 className="border-b border-[var(--border-divider)] pb-3 text-[15px] font-semibold text-[var(--text-heading)]">
              Operating Revenue
            </h2>
            <dl className="mt-4 space-y-3 text-[13.5px]">
              <div className="flex items-center justify-between">
                <dt className="text-[var(--text-secondary)]">Foreman Statutory Commission (5%)</dt>
                <dd className="font-mono font-semibold tabular-nums">
                  {formatINR(accountingMetrics.foremanCommissionIncome)}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-[var(--text-secondary)]">Late Payment Penalties</dt>
                <dd className="font-mono font-semibold tabular-nums">
                  {formatINR(accountingMetrics.lateFeeIncome)}
                </dd>
              </div>
              <div className="flex items-center justify-between border-t border-[var(--border-divider)] pt-3 font-semibold">
                <dt>Total Foreman Revenue</dt>
                <dd className="font-mono tabular-nums text-[var(--color-primary)]">
                  {formatINR(accountingMetrics.totalRevenue)}
                </dd>
              </div>
            </dl>
          </div>

          <div className="rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-card)] p-5 shadow-[var(--shadow-card)]">
            <h2 className="border-b border-[var(--border-divider)] pb-3 text-[15px] font-semibold text-[var(--text-heading)]">
              Operating Expenditure & Net Surplus
            </h2>
            <dl className="mt-4 space-y-3 text-[13.5px]">
              {EXPENSE_CATEGORIES.map((cat) => {
                const sum = expenses
                  .filter((e) => e.category === cat)
                  .reduce((acc, e) => acc + e.amount, 0);
                return (
                  <div key={cat} className="flex items-center justify-between">
                    <dt className="text-[var(--text-secondary)]">{cat}</dt>
                    <dd className="font-mono tabular-nums">{formatINR(sum)}</dd>
                  </div>
                );
              })}
              <div className="flex items-center justify-between border-t border-[var(--border-divider)] pt-3 font-semibold">
                <dt>Net Operating Profit / (Loss)</dt>
                <dd
                  className={`font-mono tabular-nums ${
                    accountingMetrics.netProfit >= 0
                      ? 'text-[var(--color-success)]'
                      : 'text-[var(--color-danger)]'
                  }`}
                >
                  {formatINR(accountingMetrics.netProfit)}
                </dd>
              </div>
            </dl>
          </div>
        </section>
      )}

      {tab === 'balance-sheet' && (
        <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-card)] p-5 shadow-[var(--shadow-card)]">
            <h2 className="border-b border-[var(--border-divider)] pb-3 text-[15px] font-semibold text-[var(--text-heading)]">
              Assets
            </h2>
            <dl className="mt-4 space-y-3 text-[13.5px]">
              <div className="flex items-center justify-between">
                <dt className="text-[var(--text-secondary)]">Cash & Scheduled Bank Ledger</dt>
                <dd className="font-mono font-semibold tabular-nums">
                  {formatINR(accountingMetrics.cashAtBank)}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-[var(--text-secondary)]">Installment Receivables (Overdue)</dt>
                <dd className="font-mono font-semibold tabular-nums">
                  {formatINR(accountingMetrics.totalReceivables)}
                </dd>
              </div>
              <div className="flex items-center justify-between border-t border-[var(--border-divider)] pt-3 font-semibold">
                <dt>Total Current Assets</dt>
                <dd className="font-mono tabular-nums text-[var(--text-heading)]">
                  {formatINR(accountingMetrics.cashAtBank + accountingMetrics.totalReceivables)}
                </dd>
              </div>
            </dl>
          </div>

          <div className="rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-card)] p-5 shadow-[var(--shadow-card)]">
            <h2 className="border-b border-[var(--border-divider)] pb-3 text-[15px] font-semibold text-[var(--text-heading)]">
              Liabilities & Foreman Equity
            </h2>
            <dl className="mt-4 space-y-3 text-[13.5px]">
              <div className="flex items-center justify-between">
                <dt className="text-[var(--text-secondary)]">Subscriber Chit Pool Liability</dt>
                <dd className="font-mono font-semibold tabular-nums">
                  {formatINR(accountingMetrics.subscriberPoolLiability)}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-[var(--text-secondary)]">Cumulative Auction Dividends Declared</dt>
                <dd className="font-mono font-semibold tabular-nums">
                  {formatINR(accountingMetrics.totalDividendsDeclared)}
                </dd>
              </div>
              <div className="flex items-center justify-between border-t border-[var(--border-divider)] pt-3 font-semibold">
                <dt>Retained Operating Surplus</dt>
                <dd className="font-mono tabular-nums text-[var(--color-primary)]">
                  {formatINR(accountingMetrics.netProfit)}
                </dd>
              </div>
            </dl>
          </div>
        </section>
      )}

      {tab === 'cash-flow' && (
        <section className="rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-card)] p-5 shadow-[var(--shadow-card)]">
          <h2 className="border-b border-[var(--border-divider)] pb-3 text-[15px] font-semibold text-[var(--text-heading)]">
            Direct Cash Flow Summary
          </h2>
          <dl className="mt-4 space-y-3 text-[13.5px]">
            <div className="flex items-center justify-between">
              <dt className="text-[var(--text-secondary)]">
                (+) Cash Inflow from Subscriber Installment Collections
              </dt>
              <dd className="font-mono font-semibold tabular-nums text-[var(--color-success)]">
                {formatINR(accountingMetrics.settledCollections)}
              </dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-[var(--text-secondary)]">
                (-) Cash Outflow for Prized Auction Disbursements
              </dt>
              <dd className="font-mono font-semibold tabular-nums text-[var(--color-danger)]">
                - {formatINR(accountingMetrics.auctionPayouts)}
              </dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-[var(--text-secondary)]">
                (-) Cash Outflow for Branch Operating Expenses
              </dt>
              <dd className="font-mono font-semibold tabular-nums text-[var(--color-danger)]">
                - {formatINR(accountingMetrics.totalOperatingExpenses)}
              </dd>
            </div>
            <div className="flex items-center justify-between border-t border-[var(--border-divider)] pt-3 text-[14.5px] font-semibold">
              <dt>Net Closing Cash & Bank Balance</dt>
              <dd className="font-mono tabular-nums text-[var(--color-primary)]">
                {formatINR(accountingMetrics.cashAtBank)}
              </dd>
            </div>
          </dl>
        </section>
      )}
    </div>
  );
};
