import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BadgePercent,
  CreditCard,
  Eye,
  Plus,
  Target,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatDate, formatINR, formatINRCompact } from '../utils/formatters';
import { EmptyState } from '../components/ui/EmptyState';
import { FormField, INPUT_CLASS, SELECT_CLASS } from '../components/ui/FormField';
import { PageHeader } from '../components/ui/PageHeader';
import { StatCard } from '../components/ui/StatCard';
import { StatusBadge } from '../components/ui/StatusBadge';

export const AgentsPage: React.FC = () => {
  const {
    agents,
    branches,
    customers,
    groups,
    memberships,
    transactions,
    selectedAgentId,
    navigate,
    addAgent,
    can,
  } = useApp();

  const [branchFilter, setBranchFilter] = useState('ALL');
  const [showAddForm, setShowAddForm] = useState(false);
  const [detailTab, setDetailTab] = useState<'overview' | 'customers' | 'pending' | 'commissions'>('overview');

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [branchId, setBranchId] = useState(branches[0]?.id ?? 'br_chn');
  const [monthlyTarget, setMonthlyTarget] = useState('400000');
  const [commissionRatePct, setCommissionRatePct] = useState('1.5');

  const agentRows = useMemo(() => {
    return agents
      .filter((a) => branchFilter === 'ALL' || a.branchId === branchFilter)
      .map((ag) => {
        const br = branches.find((b) => b.id === ag.branchId);
        const assignedCustomers = customers.filter((c) => c.assignedAgentId === ag.id);
        const custIdSet = new Set(assignedCustomers.map((c) => c.id));
        const pendingMemberships = memberships.filter(
          (m) => custIdSet.has(m.customerId) && m.overdueAmount > 0
        );
        const pendingOverdue = pendingMemberships.reduce((acc, m) => acc + m.overdueAmount, 0);

        const assignedGroupIds = new Set(
          memberships.filter((m) => custIdSet.has(m.customerId)).map((m) => m.groupId)
        );
        const assignedGroups = groups.filter((g) => assignedGroupIds.has(g.id));

        const attributedTxs = transactions.filter(
          (t) =>
            t.type === 'Collection' &&
            t.status === 'Settled' &&
            (t.collectorAgentId === ag.id || (!t.collectorAgentId && custIdSet.has(t.customerId)))
        );

        const actualCollected = attributedTxs.reduce((acc, t) => acc + t.netAmount, 0);
        const achievementPct =
          ag.monthlyTarget > 0 ? Math.min(100, (actualCollected / ag.monthlyTarget) * 100) : 0;
        const earnedCommission = Math.round((actualCollected * ag.commissionRatePct) / 100);

        return {
          agent: ag,
          branch: br,
          assignedCustomers,
          assignedGroups,
          pendingMemberships,
          attributedTxs,
          assignedCount: assignedCustomers.length,
          pendingOverdue,
          actualCollected,
          achievementPct,
          earnedCommission,
        };
      });
  }, [agents, branches, customers, groups, memberships, transactions, branchFilter]);

  const activeAgentRow = useMemo(
    () => (selectedAgentId ? agentRows.find((r) => r.agent.id === selectedAgentId) : null),
    [selectedAgentId, agentRows]
  );

  const totals = useMemo(() => {
    const totalTarget = agentRows.reduce((acc, r) => acc + r.agent.monthlyTarget, 0);
    const totalCollected = agentRows.reduce((acc, r) => acc + r.actualCollected, 0);
    const totalCommission = agentRows.reduce((acc, r) => acc + r.earnedCommission, 0);
    return { totalTarget, totalCollected, totalCommission };
  }, [agentRows]);

  const handleCreateAgent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !phone.trim()) return;
    const created = addAgent({
      name: name.trim(),
      phone: phone.trim(),
      email: email.trim() || `${name.trim().toLowerCase().replace(/\s+/g, '.')}@arthachit.in`,
      branchId,
      monthlyTarget: Number(monthlyTarget) || 350000,
      commissionRatePct: Number(commissionRatePct) || 1.5,
    });
    if (created) {
      setShowAddForm(false);
      setName('');
      setPhone('');
      setEmail('');
    }
  };

  // =====================
  // AGENT DETAIL VIEW
  // =====================
  if (activeAgentRow) {
    const {
      agent,
      branch,
      assignedCustomers,
      assignedGroups,
      pendingMemberships,
      attributedTxs,
      pendingOverdue,
      actualCollected,
      achievementPct,
      earnedCommission,
    } = activeAgentRow;

    return (
      <div className="space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <button
              type="button"
              onClick={() => navigate('agents', { agentId: undefined })}
              aria-label="Back to Agents"
              className="mt-0.5 rounded-[7px] border border-[var(--border-default)] bg-[var(--bg-card)] p-2 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-heading)]"
            >
              <ArrowLeft className="h-4 w-4" strokeWidth={1.75} />
            </button>
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-[24px] leading-tight font-semibold tracking-[-0.02em] text-[var(--text-heading)] sm:text-[26px]">
                  {agent.name}
                </h1>
                <StatusBadge status={agent.status} />
              </div>
              <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
                {agent.agentCode} · {branch?.name ?? agent.branchId} · {agent.phone} · {agent.email}
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            label="Total Collected"
            value={formatINR(actualCollected)}
            icon={CreditCard}
            tone="success"
            helper={`${attributedTxs.length} settled collection(s)`}
          />
          <StatCard
            label="Target Attainment"
            value={`${achievementPct.toFixed(1)}%`}
            icon={Target}
            tone="blue"
            helper={`Target ${formatINRCompact(agent.monthlyTarget)}`}
          />
          <StatCard
            label="Pending Collections"
            value={formatINR(pendingOverdue)}
            icon={AlertTriangle}
            tone="danger"
            helper={`${pendingMemberships.length} overdue account(s)`}
          />
          <StatCard
            label="Commission Earned"
            value={formatINR(earnedCommission)}
            icon={BadgePercent}
            tone="blue"
            helper={`Rate ${agent.commissionRatePct}% on recoveries`}
          />
        </div>

        <div className="flex flex-wrap items-center gap-1 border-b border-[var(--border-default)]">
          {(
            [
              { id: 'overview', label: 'Performance & Groups' },
              { id: 'customers', label: `Assigned Customers (${assignedCustomers.length})` },
              { id: 'pending', label: `Pending Collections (${pendingMemberships.length})` },
              { id: 'commissions', label: `Commission History (${attributedTxs.length})` },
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

        {detailTab === 'overview' && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <section className="rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-card)] p-5 shadow-[var(--shadow-card)] lg:col-span-2">
              <h2 className="text-[16px] font-semibold text-[var(--text-heading)]">
                Assigned Chit Groups ({assignedGroups.length})
              </h2>
              {assignedGroups.length === 0 ? (
                <p className="mt-3 text-[13px] text-[var(--text-secondary)]">
                  No chit groups linked to assigned subscribers yet.
                </p>
              ) : (
                <div className="mt-4 divide-y divide-[var(--border-divider)]">
                  {assignedGroups.map((grp) => (
                    <div key={grp.id} className="flex items-center justify-between py-3">
                      <div>
                        <button
                          type="button"
                          onClick={() => navigate('chit-groups', { groupId: grp.id })}
                          className="font-semibold text-[var(--text-heading)] hover:text-[var(--color-primary)] hover:underline"
                        >
                          {grp.name}
                        </button>
                        <p className="text-[12px] text-[var(--text-secondary)]">
                          {grp.groupCode} · Pool {formatINR(grp.chitValue)} · Cycle {grp.currentInstallment}/{grp.durationMonths}
                        </p>
                      </div>
                      <StatusBadge status={grp.status} />
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-card)] p-5 shadow-[var(--shadow-card)]">
              <h2 className="text-[16px] font-semibold text-[var(--text-heading)]">
                Target & Commission Profile
              </h2>
              <div className="mt-4 space-y-4">
                <div>
                  <div className="flex justify-between text-[12.5px]">
                    <span className="text-[var(--text-secondary)]">Monthly Target Progress</span>
                    <span className="font-mono font-semibold tabular-nums">
                      {achievementPct.toFixed(1)}%
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                    <div
                      className="h-full rounded-full bg-[var(--color-primary)]"
                      style={{ width: `${achievementPct}%` }}
                    />
                  </div>
                </div>
                <dl className="space-y-2.5 border-t border-[var(--border-divider)] pt-3 text-[13px]">
                  <div className="flex justify-between">
                    <dt className="text-[var(--text-secondary)]">Agent ID</dt>
                    <dd className="font-mono font-semibold">{agent.agentCode}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[var(--text-secondary)]">Joined</dt>
                    <dd>{formatDate(agent.joinedAt)}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[var(--text-secondary)]">Commission Rate</dt>
                    <dd className="font-mono font-semibold">{agent.commissionRatePct}%</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[var(--text-secondary)]">Assigned Customers</dt>
                    <dd className="font-mono font-semibold">{assignedCustomers.length}</dd>
                  </div>
                </dl>
              </div>
            </section>
          </div>
        )}

        {detailTab === 'customers' && (
          <section className="overflow-hidden rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-card)] shadow-[var(--shadow-card)]">
            {assignedCustomers.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  icon={Users}
                  title="No Assigned Subscribers"
                  description="Assign subscribers to this agent from the Customer profile form."
                />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-[13px]">
                  <thead>
                    <tr className="border-b border-[var(--border-default)] bg-[var(--bg-table-head)] text-[12px] font-semibold text-[var(--text-secondary)]">
                      <th className="px-5 py-3">Customer</th>
                      <th className="px-4 py-3">Contact</th>
                      <th className="px-4 py-3">KYC Status</th>
                      <th className="px-4 py-3">Standing</th>
                      <th className="px-5 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-divider)]">
                    {assignedCustomers.map((c) => (
                      <tr key={c.id} className="h-12 hover:bg-[var(--bg-subtle)]">
                        <td className="px-5 py-3">
                          <p className="font-semibold text-[var(--text-heading)]">{c.fullName}</p>
                          <p className="font-mono text-[11.5px] text-[var(--text-secondary)]">{c.customerCode}</p>
                        </td>
                        <td className="px-4 py-3 text-[var(--text-secondary)]">{c.phone}</td>
                        <td className="px-4 py-3"><StatusBadge status={c.kycStatus} /></td>
                        <td className="px-4 py-3"><StatusBadge status={c.standing} /></td>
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

        {detailTab === 'pending' && (
          <section className="overflow-hidden rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-card)] shadow-[var(--shadow-card)]">
            {pendingMemberships.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  icon={AlertTriangle}
                  title="Zero Overdue Collections"
                  description="All subscribers assigned to this agent are current on installments."
                />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-[13px]">
                  <thead>
                    <tr className="border-b border-[var(--border-default)] bg-[var(--bg-table-head)] text-[12px] font-semibold text-[var(--text-secondary)]">
                      <th className="px-5 py-3">Subscriber</th>
                      <th className="px-4 py-3">Group / Ticket</th>
                      <th className="px-4 py-3 text-right">Overdue Months</th>
                      <th className="px-5 py-3 text-right">Due Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-divider)]">
                    {pendingMemberships.map((m) => {
                      const cust = customers.find((c) => c.id === m.customerId);
                      const grp = groups.find((g) => g.id === m.groupId);
                      return (
                        <tr key={m.id} className="h-12 hover:bg-[var(--bg-subtle)]">
                          <td className="px-5 py-3 font-semibold text-[var(--text-heading)]">
                            {cust?.fullName ?? m.customerId}
                          </td>
                          <td className="px-4 py-3 font-mono text-[12.5px]">
                            {grp?.groupCode} · #{m.ticketNumber}
                          </td>
                          <td className="px-4 py-3 text-right font-mono tabular-nums text-[var(--color-warning)]">
                            {m.overdueMonths} mo
                          </td>
                          <td className="px-5 py-3 text-right font-mono font-semibold tabular-nums text-[var(--color-danger)]">
                            {formatINR(m.overdueAmount)}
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

        {detailTab === 'commissions' && (
          <section className="overflow-hidden rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-card)] shadow-[var(--shadow-card)]">
            {attributedTxs.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  icon={BadgePercent}
                  title="No Commission Entries"
                  description="Settled collections attributed to this agent will accrue commission here."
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
                      <th className="px-4 py-3 text-right">Collected Amount</th>
                      <th className="px-5 py-3 text-right">Commission ({agent.commissionRatePct}%)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-divider)]">
                    {attributedTxs.map((tx) => {
                      const cust = customers.find((c) => c.id === tx.customerId);
                      const comm = Math.round((tx.netAmount * agent.commissionRatePct) / 100);
                      return (
                        <tr key={tx.id} className="h-12 hover:bg-[var(--bg-subtle)]">
                          <td className="px-5 py-3 font-mono text-[12.5px] font-medium">{tx.receiptNumber}</td>
                          <td className="px-4 py-3 text-[var(--text-secondary)]">{formatDate(tx.date)}</td>
                          <td className="px-4 py-3 font-medium">{cust?.fullName ?? tx.customerId}</td>
                          <td className="px-4 py-3 text-right font-mono tabular-nums">{formatINR(tx.netAmount)}</td>
                          <td className="px-5 py-3 text-right font-mono font-semibold tabular-nums text-[var(--color-primary)]">
                            {formatINR(comm)}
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
      </div>
    );
  }

  // =====================
  // AGENTS DIRECTORY VIEW
  // =====================
  return (
    <div className="space-y-6">
      <PageHeader
        title="Collection Agents & Commissions"
        subtitle="Monitor field agent targets, assigned subscriber portfolios, recoveries, and commission accruals."
        actions={
          <>
            <select
              aria-label="Filter agents by branch"
              value={branchFilter}
              onChange={(e) => setBranchFilter(e.target.value)}
              className="h-[38px] rounded-[7px] border border-[var(--border-default)] bg-[var(--bg-card)] px-3 text-[13px] font-medium text-[var(--text-primary)]"
            >
              <option value="ALL">All Branches</option>
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>

            {can('branch:manage') && (
              <button
                type="button"
                onClick={() => setShowAddForm((s) => !s)}
                className="inline-flex h-[38px] items-center gap-2 whitespace-nowrap rounded-[7px] bg-[var(--color-primary)] px-4 text-[13px] font-medium text-white hover:bg-[var(--color-primary-hover)]"
              >
                <Plus className="h-4 w-4" strokeWidth={2} />
                <span>Add Agent</span>
              </button>
            )}
          </>
        }
      />

      {/* KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          label="Combined Monthly Target"
          value={formatINRCompact(totals.totalTarget)}
          icon={Target}
          tone="blue"
          helper={`${agentRows.length} active field agent(s)`}
        />
        <StatCard
          label="Agent-Attributed Recoveries"
          value={formatINRCompact(totals.totalCollected)}
          icon={CreditCard}
          tone="success"
          helper="Settled collections across field desk"
        />
        <StatCard
          label="Accrued Commission Liability"
          value={formatINR(totals.totalCommission)}
          icon={BadgePercent}
          tone="blue"
          helper="Calculated at assigned rates"
        />
      </div>

      {/* Add Agent Drawer Form */}
      {showAddForm && (
        <form
          onSubmit={handleCreateAgent}
          className="rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-card)] p-5 shadow-[var(--shadow-card)]"
        >
          <div className="flex items-center justify-between border-b border-[var(--border-divider)] pb-3">
            <h2 className="text-[15px] font-semibold text-[var(--text-heading)]">
              Onboard Field Collection Agent
            </h2>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="rounded-[7px] p-1 text-[var(--text-muted)] hover:bg-[var(--bg-hover)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <FormField label="Full Name" required>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Karthik Narayanan"
                className={INPUT_CLASS}
              />
            </FormField>
            <FormField label="Mobile Number" required>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98400 12345"
                className={INPUT_CLASS}
              />
            </FormField>
            <FormField label="Email Address">
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="agent@arthachit.in"
                className={INPUT_CLASS}
              />
            </FormField>
            <FormField label="Assigned Branch">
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
            <FormField label="Monthly Target (INR)">
              <input
                type="number"
                step={25000}
                value={monthlyTarget}
                onChange={(e) => setMonthlyTarget(e.target.value)}
                className={`${INPUT_CLASS} font-mono tabular-nums`}
              />
            </FormField>
            <FormField label="Commission Rate (%)">
              <input
                type="number"
                step="0.25"
                min={0.5}
                max={5}
                value={commissionRatePct}
                onChange={(e) => setCommissionRatePct(e.target.value)}
                className={`${INPUT_CLASS} font-mono tabular-nums`}
              />
            </FormField>
          </div>
          <div className="mt-4 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="h-[38px] rounded-[7px] border border-[var(--border-default)] px-4 text-[13px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="h-[38px] rounded-[7px] bg-[var(--color-primary)] px-4 text-[13px] font-medium text-white hover:bg-[var(--color-primary-hover)]"
            >
              Save Agent
            </button>
          </div>
        </form>
      )}

      {/* Agent Table */}
      <section className="overflow-hidden rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-card)] shadow-[var(--shadow-card)]">
        {agentRows.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={UserCheck}
              title="No Collection Agents"
              description="No collection agents match the selected branch filter."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px]">
              <thead>
                <tr className="border-b border-[var(--border-default)] bg-[var(--bg-table-head)] text-[12px] font-semibold text-[var(--text-secondary)]">
                  <th className="px-5 py-3">Agent</th>
                  <th className="px-4 py-3">Branch</th>
                  <th className="px-4 py-3 text-right">Assigned Customers</th>
                  <th className="px-4 py-3 text-right">Monthly Target</th>
                  <th className="px-4 py-3 text-right">Collected</th>
                  <th className="px-4 py-3 text-right">Attainment</th>
                  <th className="px-4 py-3 text-right">Pending Collections</th>
                  <th className="px-4 py-3 text-right">Commission</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Profile</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-divider)]">
                {agentRows.map(
                  ({
                    agent,
                    branch,
                    assignedCount,
                    pendingOverdue,
                    actualCollected,
                    achievementPct,
                    earnedCommission,
                  }) => (
                    <tr key={agent.id} className="h-14 hover:bg-[var(--bg-subtle)]">
                      <td className="px-5 py-3">
                        <button
                          type="button"
                          onClick={() => navigate('agents', { agentId: agent.id })}
                          className="text-left font-semibold text-[var(--text-heading)] hover:text-[var(--color-primary)] hover:underline"
                        >
                          {agent.name}
                        </button>
                        <p className="font-mono text-[11.5px] text-[var(--text-secondary)]">
                          {agent.agentCode} · {agent.phone}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-[13px] text-[var(--text-secondary)]">
                        {branch?.name ?? agent.branchId}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">
                        {assignedCount}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">
                        {formatINR(agent.monthlyTarget)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-[var(--color-success)]">
                        {formatINR(actualCollected)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-2">
                          <div className="h-1.5 w-16 overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                            <div
                              className="h-full rounded-full bg-[var(--color-primary)]"
                              style={{ width: `${achievementPct}%` }}
                            />
                          </div>
                          <span className="font-mono text-[12px] tabular-nums">
                            {achievementPct.toFixed(0)}%
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-[var(--color-danger)]">
                        {formatINR(pendingOverdue)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-[var(--color-primary)]">
                        {formatINR(earnedCommission)}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={agent.status} />
                      </td>
                      <td className="px-5 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => navigate('agents', { agentId: agent.id })}
                          className="inline-flex h-8 items-center gap-1 rounded-[7px] border border-[var(--border-default)] px-2.5 text-[12px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                        >
                          <Eye className="h-3.5 w-3.5" strokeWidth={1.75} />
                          <span>Details</span>
                        </button>
                      </td>
                    </tr>
                  )
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
