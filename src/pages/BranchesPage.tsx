import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Building2,
  CreditCard,
  Eye,
  Plus,
  TrendingUp,
  UserCog,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatDate, formatINR, formatINRCompact } from '../utils/formatters';
import { EmptyState } from '../components/ui/EmptyState';
import { FormField, INPUT_CLASS } from '../components/ui/FormField';
import { PageHeader } from '../components/ui/PageHeader';
import { StatCard } from '../components/ui/StatCard';
import { StatusBadge } from '../components/ui/StatusBadge';

type BranchDetailTab = 'employees' | 'customers' | 'collections' | 'expenses' | 'performance';

export const BranchesPage: React.FC = () => {
  const {
    branches,
    groups,
    customers,
    memberships,
    transactions,
    expenses,
    employees,
    agents,
    selectedBranchId,
    navigate,
    addBranch,
    can,
  } = useApp();

  const [showAdd, setShowAdd] = useState(false);
  const [detailTab, setDetailTab] = useState<BranchDetailTab>('employees');

  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('Tamil Nadu');
  const [managerName, setManagerName] = useState('');
  const [phone, setPhone] = useState('');
  const [monthlyTarget, setMonthlyTarget] = useState('1200000');

  const activeBranch = useMemo(
    () => (selectedBranchId ? branches.find((b) => b.id === selectedBranchId) : null),
    [selectedBranchId, branches]
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim() || !name.trim() || !city.trim() || !managerName.trim()) return;
    const created = addBranch({
      code: code.trim().toUpperCase(),
      name: name.trim(),
      city: city.trim(),
      state: state.trim(),
      managerName: managerName.trim(),
      phone: phone.trim() || '+91 98400 00000',
      monthlyTarget: Number(monthlyTarget) || 1000000,
    });
    if (created) {
      setShowAdd(false);
      setCode('');
      setName('');
      setCity('');
      setManagerName('');
      setPhone('');
    }
  };

  // ========================
  // BRANCH DETAIL VIEW (5 TABS)
  // ========================
  if (activeBranch) {
    const brGroups = groups.filter((g) => g.branchId === activeBranch.id);
    const brGroupIds = new Set(brGroups.map((g) => g.id));
    const brMembers = memberships.filter((m) => brGroupIds.has(m.groupId));
    const brCustomers = customers.filter((c) => c.branchId === activeBranch.id);
    const brEmployees = employees.filter(
      (e) => e.branchId === activeBranch.id || e.branchId === 'ALL'
    );
    const brAgents = agents.filter((a) => a.branchId === activeBranch.id);
    const brTransactions = transactions
      .filter((t) => t.branchId === activeBranch.id)
      .sort((a, b) => b.date.localeCompare(a.date));
    const brExpenses = expenses
      .filter((ex) => ex.branchId === activeBranch.id)
      .sort((a, b) => b.date.localeCompare(a.date));

    const brCollectedAll = brTransactions
      .filter((t) => t.type === 'Collection' && t.status === 'Settled')
      .reduce((acc, t) => acc + t.netAmount, 0);
    const brTotalExpenses =
      brExpenses.reduce((acc, ex) => acc + ex.amount, 0) || activeBranch.monthlyExpenses;
    const brPool = brGroups.reduce((acc, g) => acc + g.chitValue, 0);
    const brOverdue = brMembers.reduce((acc, m) => acc + m.overdueAmount, 0);
    const netSurplus = brCollectedAll - brTotalExpenses;
    const targetPct =
      activeBranch.monthlyTarget > 0
        ? Math.min(100, (brCollectedAll / activeBranch.monthlyTarget) * 100)
        : 0;

    return (
      <div className="space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <button
              type="button"
              onClick={() => navigate('branches', { branchId: undefined })}
              aria-label="Back to Branches"
              className="mt-0.5 rounded-[7px] border border-[var(--border-default)] bg-[var(--bg-card)] p-2 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-heading)]"
            >
              <ArrowLeft className="h-4 w-4" strokeWidth={1.75} />
            </button>
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-[24px] leading-tight font-semibold tracking-[-0.02em] text-[var(--text-heading)] sm:text-[26px]">
                  {activeBranch.name}
                </h1>
                <StatusBadge status={activeBranch.status} />
              </div>
              <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
                {activeBranch.code} · {activeBranch.city}, {activeBranch.state} · Manager:{' '}
                {activeBranch.managerName} · Opened {formatDate(activeBranch.openedAt)}
              </p>
            </div>
          </div>
        </div>

        {/* 4 Summary Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            label="Cumulative Collected"
            value={formatINRCompact(brCollectedAll)}
            icon={CreditCard}
            tone="success"
            helper={`Target ${formatINRCompact(activeBranch.monthlyTarget)}`}
          />
          <StatCard
            label="Active Pool Volume"
            value={formatINRCompact(brPool)}
            icon={Building2}
            tone="blue"
            helper={`${brGroups.length} active chit group(s)`}
          />
          <StatCard
            label="Branch Expenses"
            value={formatINR(brTotalExpenses)}
            icon={Wallet}
            tone="warning"
            helper={`${brExpenses.length} expense voucher(s)`}
          />
          <StatCard
            label="Net Surplus"
            value={formatINRCompact(netSurplus)}
            icon={TrendingUp}
            tone="blue"
            helper={`Overdue exposure ${formatINRCompact(brOverdue)}`}
          />
        </div>

        {/* 5 Tabs */}
        <div className="flex flex-wrap items-center gap-1 border-b border-[var(--border-default)]">
          {(
            [
              { id: 'employees', label: `Employees (${brEmployees.length + brAgents.length})` },
              { id: 'customers', label: `Customers (${brCustomers.length})` },
              { id: 'collections', label: `Collections (${brTransactions.length})` },
              { id: 'expenses', label: `Expenses (${brExpenses.length})` },
              { id: 'performance', label: 'Performance' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setDetailTab(t.id)}
              className={`whitespace-nowrap border-b-2 px-4 py-2.5 text-[13px] font-medium transition-colors ${
                detailTab === t.id
                  ? 'border-[var(--color-primary)] text-[var(--color-primary)]'
                  : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-heading)]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Tab 1: Employees */}
        {detailTab === 'employees' && (
          <section className="overflow-hidden rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-card)] shadow-[var(--shadow-card)]">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[13px]">
                <thead>
                  <tr className="border-b border-[var(--border-default)] bg-[var(--bg-table-head)] text-[12px] font-semibold text-[var(--text-secondary)]">
                    <th className="px-5 py-3">Staff Member</th>
                    <th className="px-4 py-3">Role / Designation</th>
                    <th className="px-4 py-3">Contact</th>
                    <th className="px-4 py-3">Scope</th>
                    <th className="px-5 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-divider)]">
                  {brEmployees.map((emp) => (
                    <tr key={emp.id} className="h-12 hover:bg-[var(--bg-subtle)]">
                      <td className="px-5 py-3 font-semibold text-[var(--text-heading)]">
                        {emp.name}
                      </td>
                      <td className="px-4 py-3 text-[var(--text-secondary)]">{emp.role}</td>
                      <td className="px-4 py-3 text-[var(--text-secondary)]">{emp.email}</td>
                      <td className="px-4 py-3 font-mono text-[12px]">
                        {emp.branchId === 'ALL' ? 'All Branches' : activeBranch.code}
                      </td>
                      <td className="px-5 py-3">
                        <StatusBadge status={emp.status} />
                      </td>
                    </tr>
                  ))}
                  {brAgents.map((ag) => (
                    <tr key={ag.id} className="h-12 hover:bg-[var(--bg-subtle)]">
                      <td className="px-5 py-3">
                        <button
                          type="button"
                          onClick={() => navigate('agents', { agentId: ag.id })}
                          className="font-semibold text-[var(--text-heading)] hover:text-[var(--color-primary)] hover:underline"
                        >
                          {ag.name}
                        </button>
                      </td>
                      <td className="px-4 py-3 text-[var(--text-secondary)]">
                        Field Agent ({ag.agentCode})
                      </td>
                      <td className="px-4 py-3 text-[var(--text-secondary)]">{ag.phone}</td>
                      <td className="px-4 py-3 font-mono text-[12px]">{activeBranch.code}</td>
                      <td className="px-5 py-3">
                        <StatusBadge status={ag.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* Tab 2: Customers */}
        {detailTab === 'customers' && (
          <section className="overflow-hidden rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-card)] shadow-[var(--shadow-card)]">
            {brCustomers.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  icon={Users}
                  title="No Branch Customers"
                  description="No subscribers are currently registered under this branch."
                />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-[13px]">
                  <thead>
                    <tr className="border-b border-[var(--border-default)] bg-[var(--bg-table-head)] text-[12px] font-semibold text-[var(--text-secondary)]">
                      <th className="px-5 py-3">Customer</th>
                      <th className="px-4 py-3">Phone</th>
                      <th className="px-4 py-3">KYC</th>
                      <th className="px-4 py-3">Standing</th>
                      <th className="px-5 py-3 text-right">Profile</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-divider)]">
                    {brCustomers.map((c) => (
                      <tr key={c.id} className="h-12 hover:bg-[var(--bg-subtle)]">
                        <td className="px-5 py-3">
                          <p className="font-semibold text-[var(--text-heading)]">{c.fullName}</p>
                          <p className="font-mono text-[11.5px] text-[var(--text-secondary)]">
                            {c.customerCode}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-[var(--text-secondary)]">{c.phone}</td>
                        <td className="px-4 py-3">
                          <StatusBadge status={c.kycStatus} />
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge status={c.standing} />
                        </td>
                        <td className="px-5 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => navigate('customer-360', { customerId: c.id })}
                            className="inline-flex h-8 items-center gap-1 rounded-[7px] border border-[var(--border-default)] px-2.5 text-[12px] font-medium hover:bg-[var(--bg-hover)]"
                          >
                            <Eye className="h-3.5 w-3.5" strokeWidth={1.75} />
                            <span>360°</span>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {/* Tab 3: Collections */}
        {detailTab === 'collections' && (
          <section className="overflow-hidden rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-card)] shadow-[var(--shadow-card)]">
            {brTransactions.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  icon={CreditCard}
                  title="No Branch Transactions"
                  description="No collections or payouts have been posted at this branch yet."
                />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-[13px]">
                  <thead>
                    <tr className="border-b border-[var(--border-default)] bg-[var(--bg-table-head)] text-[12px] font-semibold text-[var(--text-secondary)]">
                      <th className="px-5 py-3">Receipt #</th>
                      <th className="px-4 py-3">Date</th>
                      <th className="px-4 py-3">Customer</th>
                      <th className="px-4 py-3">Method</th>
                      <th className="px-4 py-3 text-right">Amount</th>
                      <th className="px-5 py-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-divider)]">
                    {brTransactions.map((tx) => {
                      const cust = customers.find((c) => c.id === tx.customerId);
                      return (
                        <tr key={tx.id} className="h-12 hover:bg-[var(--bg-subtle)]">
                          <td className="px-5 py-3 font-mono text-[12.5px] font-medium">
                            {tx.receiptNumber}
                          </td>
                          <td className="px-4 py-3 text-[var(--text-secondary)]">
                            {formatDate(tx.date)}
                          </td>
                          <td className="px-4 py-3 font-medium">
                            {cust?.fullName ?? tx.customerId}
                          </td>
                          <td className="px-4 py-3">{tx.paymentMode}</td>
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

        {/* Tab 4: Expenses */}
        {detailTab === 'expenses' && (
          <section className="overflow-hidden rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-card)] shadow-[var(--shadow-card)]">
            {brExpenses.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  icon={Wallet}
                  title="No Expense Vouchers"
                  description="Expense vouchers recorded for this branch appear here."
                  actionLabel="Open Expenses"
                  onAction={() => navigate('expenses')}
                />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-[13px]">
                  <thead>
                    <tr className="border-b border-[var(--border-default)] bg-[var(--bg-table-head)] text-[12px] font-semibold text-[var(--text-secondary)]">
                      <th className="px-5 py-3">Voucher #</th>
                      <th className="px-4 py-3">Date</th>
                      <th className="px-4 py-3">Category</th>
                      <th className="px-4 py-3">Description</th>
                      <th className="px-5 py-3 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-divider)]">
                    {brExpenses.map((ex) => (
                      <tr key={ex.id} className="h-12 hover:bg-[var(--bg-subtle)]">
                        <td className="px-5 py-3 font-mono text-[12.5px] font-medium">
                          {ex.voucherNo}
                        </td>
                        <td className="px-4 py-3 text-[var(--text-secondary)]">
                          {formatDate(ex.date)}
                        </td>
                        <td className="px-4 py-3 font-medium">{ex.category}</td>
                        <td className="px-4 py-3 text-[var(--text-secondary)]">{ex.description}</td>
                        <td className="px-5 py-3 text-right font-mono font-semibold tabular-nums">
                          {formatINR(ex.amount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {/* Tab 5: Performance */}
        {detailTab === 'performance' && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <section className="rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-card)] p-5 shadow-[var(--shadow-card)]">
              <h2 className="text-[16px] font-semibold text-[var(--text-heading)]">
                Target Realization & Cash Flow
              </h2>
              <div className="mt-4 space-y-4">
                <div>
                  <div className="flex justify-between text-[13px]">
                    <span className="text-[var(--text-secondary)]">Collection vs Monthly Target</span>
                    <span className="font-mono font-semibold tabular-nums">
                      {targetPct.toFixed(1)}%
                    </span>
                  </div>
                  <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                    <div
                      className="h-full rounded-full bg-[var(--color-primary)]"
                      style={{ width: `${targetPct}%` }}
                    />
                  </div>
                </div>
                <dl className="space-y-3 border-t border-[var(--border-divider)] pt-4 text-[13px]">
                  <div className="flex justify-between">
                    <dt className="text-[var(--text-secondary)]">Monthly Collection Target</dt>
                    <dd className="font-mono font-semibold tabular-nums">{formatINR(activeBranch.monthlyTarget)}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[var(--text-secondary)]">Settled Collections</dt>
                    <dd className="font-mono font-semibold tabular-nums text-[var(--color-success)]">
                      {formatINR(brCollectedAll)}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[var(--text-secondary)]">Operating Expenses</dt>
                    <dd className="font-mono font-semibold tabular-nums text-[var(--text-secondary)]">
                      {formatINR(brTotalExpenses)}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[var(--text-secondary)]">Overdue Exposure</dt>
                    <dd className="font-mono font-semibold tabular-nums text-[var(--color-danger)]">
                      {formatINR(brOverdue)}
                    </dd>
                  </div>
                </dl>
              </div>
            </section>

            <section className="rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-card)] p-5 shadow-[var(--shadow-card)]">
              <h2 className="text-[16px] font-semibold text-[var(--text-heading)]">
                Active Branch Chit Groups ({brGroups.length})
              </h2>
              <div className="mt-4 divide-y divide-[var(--border-divider)]">
                {brGroups.map((g) => (
                  <div key={g.id} className="flex items-center justify-between py-3">
                    <div>
                      <button
                        type="button"
                        onClick={() => navigate('chit-groups', { groupId: g.id })}
                        className="font-semibold text-[var(--text-heading)] hover:text-[var(--color-primary)] hover:underline"
                      >
                        {g.name}
                      </button>
                      <p className="text-[12px] text-[var(--text-secondary)]">
                        {g.groupCode} · {formatINR(g.chitValue)} · Cycle {g.currentInstallment}/{g.durationMonths}
                      </p>
                    </div>
                    <StatusBadge status={g.status} />
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}
      </div>
    );
  }

  // ========================
  // BRANCHES DIRECTORY VIEW
  // ========================
  return (
    <div className="space-y-6">
      <PageHeader
        title="Branches & Regional Operations"
        subtitle="Monitor branch targets, active chit pools, staff headcounts, branch expenses, and net performance."
        actions={
          can('branch:manage') ? (
            <button
              type="button"
              onClick={() => setShowAdd((s) => !s)}
              className="inline-flex h-[38px] items-center gap-2 whitespace-nowrap rounded-[7px] bg-[var(--color-primary)] px-4 text-[13px] font-medium text-white hover:bg-[var(--color-primary-hover)]"
            >
              <Plus className="h-4 w-4" strokeWidth={2} />
              <span>Add Branch</span>
            </button>
          ) : undefined
        }
      />

      {showAdd && (
        <form
          onSubmit={handleSubmit}
          className="rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-card)] p-5 shadow-[var(--shadow-card)]"
        >
          <div className="flex items-center justify-between border-b border-[var(--border-divider)] pb-3">
            <h2 className="text-[15px] font-semibold text-[var(--text-heading)]">
              Establish New Regional Branch
            </h2>
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              className="rounded-[7px] p-1 text-[var(--text-muted)] hover:bg-[var(--bg-hover)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <FormField label="Branch Code" required>
              <input
                type="text"
                required
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="e.g. HYD-04"
                className={`${INPUT_CLASS} font-mono uppercase`}
              />
            </FormField>
            <FormField label="Branch Name" required>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Hyderabad Jubilee"
                className={INPUT_CLASS}
              />
            </FormField>
            <FormField label="City" required>
              <input
                type="text"
                required
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Hyderabad"
                className={INPUT_CLASS}
              />
            </FormField>
            <FormField label="State">
              <input
                type="text"
                value={state}
                onChange={(e) => setState(e.target.value)}
                className={INPUT_CLASS}
              />
            </FormField>
            <FormField label="Branch Manager" required>
              <input
                type="text"
                required
                value={managerName}
                onChange={(e) => setManagerName(e.target.value)}
                placeholder="Manager Full Name"
                className={INPUT_CLASS}
              />
            </FormField>
            <FormField label="Branch Phone">
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 40 2345 6789"
                className={INPUT_CLASS}
              />
            </FormField>
            <FormField label="Monthly Collection Target (INR)">
              <input
                type="number"
                min={100000}
                step={50000}
                value={monthlyTarget}
                onChange={(e) => setMonthlyTarget(e.target.value)}
                className={`${INPUT_CLASS} font-mono tabular-nums`}
              />
            </FormField>
          </div>
          <div className="mt-4 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              className="h-[38px] rounded-[7px] border border-[var(--border-default)] px-4 text-[13px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="h-[38px] rounded-[7px] bg-[var(--color-primary)] px-4 text-[13px] font-medium text-white hover:bg-[var(--color-primary-hover)]"
            >
              Create Branch
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {branches.map((br) => {
          const brGroups = groups.filter((g) => g.branchId === br.id);
          const brGroupIds = new Set(brGroups.map((g) => g.id));
          const brMembers = memberships.filter((m) => brGroupIds.has(m.groupId));
          const brCustomers = customers.filter((c) => c.branchId === br.id).length;
          const brEmployees = Math.max(
            br.employeeCount,
            employees.filter((e) => e.branchId === br.id).length
          );
          const brPool = brGroups.reduce((acc, g) => acc + g.chitValue, 0);
          const brOverdue = brMembers.reduce((acc, m) => acc + m.overdueAmount, 0);
          const brCollectedAll = transactions
            .filter((t) => t.branchId === br.id && t.type === 'Collection' && t.status === 'Settled')
            .reduce((acc, t) => acc + t.netAmount, 0);
          const brVoucherExpenses = expenses
            .filter((ex) => ex.branchId === br.id)
            .reduce((acc, ex) => acc + ex.amount, 0);
          const brTotalExpenses = brVoucherExpenses || br.monthlyExpenses;
          const netBranchMargin = brCollectedAll - brTotalExpenses;

          return (
            <div
              key={br.id}
              className="flex flex-col justify-between rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-card)] p-5 shadow-[var(--shadow-card)] transition-colors hover:border-[var(--border-strong)]"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2.5">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[9px] bg-[var(--color-soft-blue)] text-[var(--color-primary)]">
                      <Building2 className="h-4.5 w-4.5" strokeWidth={1.75} />
                    </div>
                    <div>
                      <button
                        type="button"
                        onClick={() => navigate('branches', { branchId: br.id })}
                        className="text-left text-[15px] font-semibold text-[var(--text-heading)] hover:text-[var(--color-primary)] hover:underline"
                      >
                        {br.name}
                      </button>
                      <p className="text-[12px] text-[var(--text-secondary)]">
                        {br.code} · {br.city}, {br.state}
                      </p>
                    </div>
                  </div>
                  <StatusBadge status={br.status} />
                </div>

                <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-[var(--border-divider)] pt-4 text-[12.5px]">
                  <div>
                    <dt className="text-[var(--text-secondary)]">Branch Manager</dt>
                    <dd className="mt-0.5 font-medium text-[var(--text-heading)]">
                      {br.managerName}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[var(--text-secondary)]">Staff / Opened</dt>
                    <dd className="mt-0.5 flex items-center gap-1 text-[var(--text-primary)]">
                      <UserCog className="h-3.5 w-3.5 text-[var(--text-muted)]" strokeWidth={1.75} />
                      <span>{brEmployees} staff</span>
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[var(--text-secondary)]">Customers / Pools</dt>
                    <dd className="mt-0.5 font-mono font-semibold tabular-nums text-[var(--text-heading)]">
                      {brCustomers} · {brGroups.length} groups
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[var(--text-secondary)]">Active Pool Volume</dt>
                    <dd className="mt-0.5 font-mono font-semibold tabular-nums text-[var(--text-heading)]">
                      {formatINRCompact(brPool)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[var(--text-secondary)]">Cumulative Collected</dt>
                    <dd className="mt-0.5 font-mono font-semibold tabular-nums text-[var(--color-success)]">
                      {formatINRCompact(brCollectedAll)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[var(--text-secondary)]">Overdue Exposure</dt>
                    <dd className="mt-0.5 font-mono font-semibold tabular-nums text-[var(--color-danger)]">
                      {formatINR(brOverdue)}
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-[var(--border-divider)] pt-3.5 text-[12px]">
                <div>
                  <span className="text-[var(--text-secondary)]">Net Surplus: </span>
                  <span className="font-mono font-semibold tabular-nums text-[var(--color-primary)]">
                    {formatINRCompact(netBranchMargin)}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('branches', { branchId: br.id })}
                  className="inline-flex h-8 items-center gap-1 rounded-[7px] bg-[var(--color-primary)] px-3 text-[12px] font-medium text-white hover:bg-[var(--color-primary-hover)]"
                >
                  <Eye className="h-3.5 w-3.5" strokeWidth={1.75} />
                  <span>Open Branch</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
