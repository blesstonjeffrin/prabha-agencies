import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Building2,
  CalendarClock,
  Check,
  Clock,
  CreditCard,
  Download,
  Gavel,
  Layers,
  ShieldCheck,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ApprovalRequest } from '../types/chitfund';
import { exportTransactionsToPDF } from '../utils/exporters';
import { formatDate, formatDateTime, formatINR, formatINRCompact } from '../utils/formatters';
import { CollectionsChart, MonthlySeriesPoint } from '../components/charts/CollectionsChart';
import { BreakdownSlice, PortfolioBreakdownChart } from '../components/charts/PortfolioBreakdownChart';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EmptyState } from '../components/ui/EmptyState';
import { PageHeader } from '../components/ui/PageHeader';
import { DashboardSkeleton } from '../components/ui/Skeleton';
import { StatCard } from '../components/ui/StatCard';
import { StatusBadge } from '../components/ui/StatusBadge';

interface DashboardPageProps {
  onOpenPaymentModal: (prefillCustomerId?: string, prefillMembershipId?: string) => void;
  onOpenAuctionModal: (auctionId: string) => void;
}

type DateRangeKey = 'this_month' | '30d' | '6m' | 'all';

export const DashboardPage: React.FC<DashboardPageProps> = ({
  onOpenPaymentModal,
  onOpenAuctionModal,
}) => {
  const {
    session,
    branches,
    groups,
    customers,
    memberships,
    transactions,
    auctions,
    approvals,
    auditLogs,
    isLoadingView,
    navigate,
    processApproval,
    logExportAudit,
    addToast,
    can,
  } = useApp();

  const [branchFilter, setBranchFilter] = useState<string>('ALL');
  const [dateRange, setDateRange] = useState<DateRangeKey>('6m');
  const [approvalAction, setApprovalAction] = useState<{
    item: ApprovalRequest;
    decision: 'Approved' | 'Rejected';
  } | null>(null);
  const [approvalNotes, setApprovalNotes] = useState('');

  const greeting = useMemo(() => {
    const hr = new Date().getHours();
    if (hr < 12) return 'Good morning';
    if (hr < 17) return 'Good afternoon';
    return 'Good evening';
  }, []);

  const filteredGroups = useMemo(
    () => (branchFilter === 'ALL' ? groups : groups.filter((g) => g.branchId === branchFilter)),
    [groups, branchFilter]
  );

  const filteredGroupIds = useMemo(() => new Set(filteredGroups.map((g) => g.id)), [filteredGroups]);

  const filteredTransactions = useMemo(() => {
    const now = new Date();
    const curYm = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const d30 = new Date();
    d30.setDate(d30.getDate() - 30);
    const d6m = new Date();
    d6m.setMonth(d6m.getMonth() - 6);

    return transactions.filter((t) => {
      if (branchFilter !== 'ALL' && t.branchId !== branchFilter) return false;
      if (dateRange === 'this_month') return t.date.startsWith(curYm);
      if (dateRange === '30d') return new Date(t.date) >= d30;
      if (dateRange === '6m') return new Date(t.date) >= d6m;
      return true;
    });
  }, [transactions, branchFilter, dateRange]);

  const branchTransactions = useMemo(
    () => (branchFilter === 'ALL' ? transactions : transactions.filter((t) => t.branchId === branchFilter)),
    [transactions, branchFilter]
  );

  const filteredMemberships = useMemo(
    () => memberships.filter((m) => filteredGroupIds.has(m.groupId)),
    [memberships, filteredGroupIds]
  );

  const kpis = useMemo(() => {
    const now = new Date();
    const curYm = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const prevDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const prevYm = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, '0')}`;

    const totalCollection = filteredTransactions
      .filter((t) => t.type === 'Collection' && t.status === 'Settled')
      .reduce((acc, t) => acc + t.netAmount, 0);

    const curMonthColl = branchTransactions
      .filter((t) => t.date.startsWith(curYm) && t.type === 'Collection' && t.status === 'Settled')
      .reduce((acc, t) => acc + t.netAmount, 0);

    const prevMonthColl = branchTransactions
      .filter((t) => t.date.startsWith(prevYm) && t.type === 'Collection' && t.status === 'Settled')
      .reduce((acc, t) => acc + t.netAmount, 0);

    const collDeltaPct =
      prevMonthColl > 0 ? ((curMonthColl - prevMonthColl) / prevMonthColl) * 100 : 0;

    const activeGroups = filteredGroups.filter((g) => g.status === 'Active');
    const totalPoolValue = activeGroups.reduce((acc, g) => acc + g.chitValue, 0);

    const overdueTotal = filteredMemberships.reduce((acc, m) => acc + m.overdueAmount, 0);
    const overdueSubscribers = new Set(
      filteredMemberships.filter((m) => m.overdueAmount > 0).map((m) => m.customerId)
    ).size;

    const totalCustomers = (branchFilter === 'ALL'
      ? customers
      : customers.filter((c) => c.branchId === branchFilter)
    ).length;

    const foremanCommissions = auctions
      .filter(
        (a) =>
          a.status === 'Completed' &&
          (branchFilter === 'ALL' || a.branchId === branchFilter)
      )
      .reduce((acc, a) => acc + a.foremanCommission, 0);

    const lateFees = filteredTransactions
      .filter((t) => t.status === 'Settled')
      .reduce((acc, t) => acc + t.lateFee, 0);

    const monthlyRevenue = foremanCommissions + lateFees;

    const pendingPaymentsAmt = filteredTransactions
      .filter((t) => t.status === 'Pending Verification')
      .reduce((acc, t) => acc + t.netAmount, 0);

    const pendingApprovalsAmt = approvals
      .filter((a) => a.status === 'Pending' && (branchFilter === 'ALL' || a.branchId === branchFilter))
      .reduce((acc, a) => acc + a.amount, 0);

    const pendingCount =
      filteredTransactions.filter((t) => t.status === 'Pending Verification').length +
      approvals.filter((a) => a.status === 'Pending' && (branchFilter === 'ALL' || a.branchId === branchFilter))
        .length;

    return {
      totalCollection,
      collDeltaPct,
      activeGroupsCount: activeGroups.length,
      totalPoolValue,
      overdueTotal,
      overdueSubscribers,
      totalCustomers,
      activeTickets: filteredMemberships.length,
      monthlyRevenue,
      pendingTotal: pendingPaymentsAmt + pendingApprovalsAmt,
      pendingCount,
    };
  }, [
    filteredTransactions,
    branchTransactions,
    filteredGroups,
    filteredMemberships,
    customers,
    auctions,
    approvals,
    branchFilter,
  ]);

  const monthlySeries = useMemo<MonthlySeriesPoint[]>(() => {
    const baseTarget =
      branchFilter === 'ALL'
        ? branches.reduce((acc, b) => acc + b.monthlyTarget, 0)
        : branches.find((b) => b.id === branchFilter)?.monthlyTarget ?? 1000000;

    const monthsCount = dateRange === '30d' || dateRange === 'this_month' ? 3 : 6;
    const points: MonthlySeriesPoint[] = [];
    const now = new Date();
    for (let offset = monthsCount - 1; offset >= 0; offset--) {
      const d = new Date(now.getFullYear(), now.getMonth() - offset, 1);
      const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = new Intl.DateTimeFormat('en-IN', { month: 'short', year: '2-digit' }).format(d);
      const monthTxs = branchTransactions.filter((t) => t.date.startsWith(ym));
      const collections = monthTxs
        .filter((t) => t.type === 'Collection' && t.status === 'Settled')
        .reduce((acc, t) => acc + t.netAmount, 0);
      const payouts = monthTxs
        .filter((t) => t.type === 'Payout' && t.status === 'Settled')
        .reduce((acc, t) => acc + t.netAmount, 0);

      points.push({
        monthKey: ym,
        label,
        collections,
        payouts,
        target: baseTarget,
        txCount: monthTxs.length,
      });
    }
    return points;
  }, [branchTransactions, branches, branchFilter, dateRange]);

  const portfolioSlices = useMemo<BreakdownSlice[]>(() => {
    const settled = filteredTransactions
      .filter((t) => t.type === 'Collection' && t.status === 'Settled')
      .reduce((acc, t) => acc + t.netAmount, 0);
    const pendingVerif = filteredTransactions
      .filter((t) => t.status === 'Pending Verification')
      .reduce((acc, t) => acc + t.netAmount, 0);
    const overdue = filteredMemberships.reduce((acc, m) => acc + m.overdueAmount, 0);

    return [
      {
        label: 'Settled Collections',
        value: settled,
        count: filteredTransactions.filter((t) => t.type === 'Collection' && t.status === 'Settled').length,
        colorVar: 'var(--color-primary)',
      },
      {
        label: 'Pending Verification',
        value: pendingVerif,
        count: filteredTransactions.filter((t) => t.status === 'Pending Verification').length,
        colorVar: 'var(--color-warning)',
      },
      {
        label: 'Overdue Receivables',
        value: overdue,
        count: filteredMemberships.filter((m) => m.overdueAmount > 0).length,
        colorVar: 'var(--color-danger)',
      },
    ];
  }, [filteredTransactions, filteredMemberships]);

  const pendingApprovals = useMemo(
    () =>
      approvals.filter(
        (a) => a.status === 'Pending' && (branchFilter === 'ALL' || a.branchId === branchFilter)
      ),
    [approvals, branchFilter]
  );

  const upcomingAuctions = useMemo(
    () =>
      auctions
        .filter(
          (a) => a.status === 'Scheduled' && (branchFilter === 'ALL' || a.branchId === branchFilter)
        )
        .sort((a, b) => a.scheduledDate.localeCompare(b.scheduledDate)),
    [auctions, branchFilter]
  );

  const overdueList = useMemo(() => {
    return filteredMemberships
      .filter((m) => m.overdueAmount > 0)
      .sort((a, b) => b.overdueAmount - a.overdueAmount)
      .map((m) => ({
        membership: m,
        customer: customers.find((c) => c.id === m.customerId),
        group: groups.find((g) => g.id === m.groupId),
      }));
  }, [filteredMemberships, customers, groups]);

  const branchSummaries = useMemo(() => {
    const now = new Date();
    const curYm = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    return branches.map((br) => {
      const brGroups = groups.filter((g) => g.branchId === br.id && g.status === 'Active');
      const brGroupIds = new Set(brGroups.map((g) => g.id));
      const brMembers = memberships.filter((m) => brGroupIds.has(m.groupId));
      const brPool = brGroups.reduce((acc, g) => acc + g.chitValue, 0);
      const brCollected = transactions
        .filter(
          (t) =>
            t.branchId === br.id &&
            t.date.startsWith(curYm) &&
            t.type === 'Collection' &&
            t.status === 'Settled'
        )
        .reduce((acc, t) => acc + t.netAmount, 0);
      const brOverdue = brMembers.reduce((acc, m) => acc + m.overdueAmount, 0);
      const ratePct = br.monthlyTarget > 0 ? Math.min(100, (brCollected / br.monthlyTarget) * 100) : 0;

      return {
        branch: br,
        groupsCount: brGroups.length,
        subscribersCount: new Set(brMembers.map((m) => m.customerId)).size,
        poolValue: brPool,
        collected: brCollected,
        overdue: brOverdue,
        ratePct,
      };
    });
  }, [branches, groups, memberships, transactions]);

  const recentTransactions = useMemo(() => filteredTransactions.slice(0, 5), [filteredTransactions]);
  const recentActivities = useMemo(() => [...auditLogs].reverse().slice(0, 5), [auditLogs]);

  const handleExportOverview = () => {
    exportTransactionsToPDF(
      filteredTransactions,
      customers,
      groups,
      branches,
      'Executive Financial Overview Statement',
      `Branch: ${branchFilter === 'ALL' ? 'All Branches' : branches.find((b) => b.id === branchFilter)?.name}`
    );
    logExportAudit(`Exported Dashboard PDF report (${filteredTransactions.length} transactions).`);
    addToast('success', 'Report Exported', 'Executive PDF overview downloaded.');
  };

  if (isLoadingView) {
    return <DashboardSkeleton />;
  }

  return (
    <div className="space-y-6">
      {/* Page Header & Controls */}
      <PageHeader
        title={`${greeting}, ${session.name.split(' ')[0]}`}
        subtitle="Here is an overview of your chit fund operations, collections, and branch governance."
        actions={
          <>
            <select
              aria-label="Filter dashboard by branch"
              value={branchFilter}
              onChange={(e) => setBranchFilter(e.target.value)}
              className="h-[38px] rounded-[7px] border border-[var(--border-default)] bg-[var(--bg-input)] px-3 text-[13px] font-medium text-[var(--text-primary)] shadow-[var(--shadow-card)] focus:border-[var(--color-primary)] focus:outline-none"
            >
              <option value="ALL">All Branches ({branches.length})</option>
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name} ({b.code})
                </option>
              ))}
            </select>

            <select
              aria-label="Select dashboard timeframe"
              value={dateRange}
              onChange={(e) => setDateRange(e.target.value as DateRangeKey)}
              className="h-[38px] rounded-[7px] border border-[var(--border-default)] bg-[var(--bg-input)] px-3 text-[13px] font-medium text-[var(--text-primary)] shadow-[var(--shadow-card)] focus:border-[var(--color-primary)] focus:outline-none"
            >
              <option value="this_month">This Month</option>
              <option value="30d">Last 30 Days</option>
              <option value="6m">Last 6 Months</option>
              <option value="all">All Time Ledger</option>
            </select>

            {can('report:export') && (
              <button
                type="button"
                onClick={handleExportOverview}
                className="inline-flex h-[38px] items-center gap-2 whitespace-nowrap rounded-[7px] border border-[var(--border-default)] bg-[var(--bg-card)] px-3.5 text-[13px] font-medium text-[var(--text-primary)] shadow-[var(--shadow-card)] transition-colors hover:bg-[var(--bg-hover)]"
              >
                <Download className="h-4 w-4 text-[var(--text-secondary)]" strokeWidth={1.75} />
                <span>Export Report</span>
              </button>
            )}
          </>
        }
      />

      {/* 1. Primary 4-Column Financial KPI Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Total Collection"
          value={formatINRCompact(kpis.totalCollection)}
          icon={CreditCard}
          tone="blue"
          trend={{
            text: `${kpis.collDeltaPct >= 0 ? '+' : ''}${kpis.collDeltaPct.toFixed(1)}%`,
            positive: kpis.collDeltaPct >= 0,
          }}
          helper="vs previous month"
          onClick={() => navigate('collections')}
        />
        <StatCard
          label="Active Chit Groups"
          value={kpis.activeGroupsCount}
          icon={Layers}
          tone="blue"
          helper={`Pool value ${formatINRCompact(kpis.totalPoolValue)}`}
          onClick={() => navigate('chit-groups')}
        />
        <StatCard
          label="Outstanding Amount"
          value={formatINRCompact(kpis.overdueTotal)}
          icon={AlertTriangle}
          tone="danger"
          trend={{
            text: `${kpis.overdueSubscribers} overdue`,
            positive: kpis.overdueSubscribers === 0,
          }}
          helper="subscriber accounts"
          onClick={() => navigate('collections')}
        />
        <StatCard
          label="Total Customers"
          value={kpis.totalCustomers}
          icon={Users}
          tone="blue"
          helper={`${kpis.activeTickets} active chit tickets`}
          onClick={() => navigate('customers')}
        />
      </div>

      {/* Secondary Operational Metrics */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="flex items-center justify-between gap-4 rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-card)] px-5 py-4 shadow-[var(--shadow-card)]">
          <div className="flex items-center gap-3.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[9px] bg-[var(--color-success-bg)] text-[var(--color-success)]">
              <TrendingUp className="h-[18px] w-[18px]" strokeWidth={1.75} />
            </span>
            <div>
              <p className="text-[13px] font-medium text-[var(--text-secondary)]">
                Foreman Commission & Fee Revenue
              </p>
              <p className="text-[12px] text-[var(--text-muted)]">
                5% statutory foreman fee plus late charges
              </p>
            </div>
          </div>
          <p className="text-[22px] font-semibold tracking-[-0.02em] text-[var(--text-heading)] tabular-nums">
            {formatINR(kpis.monthlyRevenue)}
          </p>
        </div>

        <button
          type="button"
          onClick={() => navigate('approvals')}
          className="flex items-center justify-between gap-4 rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-card)] px-5 py-4 text-left shadow-[var(--shadow-card)] transition-colors hover:border-[var(--border-strong)]"
        >
          <div className="flex items-center gap-3.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[9px] bg-[var(--color-warning-bg)] text-[var(--color-warning)]">
              <Clock className="h-[18px] w-[18px]" strokeWidth={1.75} />
            </span>
            <div>
              <p className="text-[13px] font-medium text-[var(--text-secondary)]">
                Pending Payouts & Cheque Clearances
              </p>
              <p className="text-[12px] text-[var(--text-muted)]">
                {kpis.pendingCount} queue item(s) awaiting review
              </p>
            </div>
          </div>
          <p className="text-[22px] font-semibold tracking-[-0.02em] text-[var(--text-heading)] tabular-nums">
            {formatINR(kpis.pendingTotal)}
          </p>
        </button>
      </div>

      {/* 2. Collection Performance & Payment Status Mix */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <section className="rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-card)] p-5 shadow-[var(--shadow-card)] lg:col-span-2">
          <div className="mb-4 flex items-start justify-between gap-4">
            <div>
              <h2 className="text-[17px] leading-snug font-semibold text-[var(--text-heading)]">
                Collection Performance
              </h2>
              <p className="mt-0.5 text-[12px] text-[var(--text-secondary)]">
                Monthly settled inflows compared against auction prize disbursements and branch targets
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('reports')}
              className="inline-flex shrink-0 items-center gap-1 rounded-[7px] px-2.5 py-1 text-[12px] font-medium text-[var(--color-primary)] transition-colors hover:bg-[var(--color-soft-blue)]"
            >
              <span>Reports</span>
              <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.75} />
            </button>
          </div>
          <CollectionsChart data={monthlySeries} />
        </section>

        <section className="rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-card)] p-5 shadow-[var(--shadow-card)]">
          <div className="mb-4">
            <h2 className="text-[17px] leading-snug font-semibold text-[var(--text-heading)]">
              Payment Status
            </h2>
            <p className="mt-0.5 text-[12px] text-[var(--text-secondary)]">
              Settled collections, clearing queue, and overdue receivables
            </p>
          </div>
          <PortfolioBreakdownChart
            slices={portfolioSlices}
            centerTitle="Active Book"
            centerValue={formatINRCompact(
              portfolioSlices.reduce((s, item) => s + item.value, 0)
            )}
          />
        </section>
      </div>

      {/* 3. Lower Balanced Row: Outstanding Payments, Upcoming Auctions, Pending Approvals */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        {/* Outstanding Payments */}
        <section className="flex flex-col rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-card)] shadow-[var(--shadow-card)]">
          <div className="flex items-center justify-between border-b border-[var(--border-divider)] p-5">
            <div>
              <h2 className="text-[16px] font-semibold text-[var(--text-heading)]">
                Outstanding Payments
              </h2>
              <p className="mt-0.5 text-[12px] text-[var(--text-secondary)]">
                Prioritized delinquent subscriber balances
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('collections')}
              className="rounded-[7px] px-2.5 py-1 text-[12px] font-medium text-[var(--color-primary)] hover:bg-[var(--color-soft-blue)]"
            >
              Collections
            </button>
          </div>
          <div className="flex-1 divide-y divide-[var(--border-divider)]">
            {overdueList.length === 0 ? (
              <div className="p-5">
                <EmptyState
                  icon={CreditCard}
                  title="Zero Overdue Accounts"
                  description="All active subscribers are current on their chit installments."
                />
              </div>
            ) : (
              overdueList.slice(0, 4).map(({ membership, customer, group }) => (
                <div
                  key={membership.id}
                  className="flex items-center justify-between gap-3 p-4 transition-colors hover:bg-[var(--bg-subtle)]"
                >
                  <div className="min-w-0">
                    <button
                      type="button"
                      onClick={() =>
                        customer && navigate('customer-360', { customerId: customer.id })
                      }
                      className="truncate text-left text-[13.5px] font-semibold text-[var(--text-heading)] hover:text-[var(--color-primary)] hover:underline"
                    >
                      {customer?.fullName ?? membership.customerId}
                    </button>
                    <p className="mt-0.5 truncate text-[12px] text-[var(--text-secondary)]">
                      {group?.groupCode} · {membership.overdueMonths} month(s) overdue
                    </p>
                    <p className="mt-1 text-[13px] font-semibold tabular-nums text-[var(--color-danger)]">
                      Due: {formatINR(membership.overdueAmount)}
                    </p>
                  </div>
                  {can('payment:record') && (
                    <button
                      type="button"
                      onClick={() => onOpenPaymentModal(membership.customerId, membership.id)}
                      className="h-8 shrink-0 rounded-[7px] bg-[var(--color-primary)] px-3 text-[12px] font-medium text-white transition-colors hover:bg-[var(--color-primary-hover)]"
                    >
                      Collect
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </section>

        {/* Upcoming Auctions */}
        <section className="flex flex-col rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-card)] shadow-[var(--shadow-card)]">
          <div className="flex items-center justify-between border-b border-[var(--border-divider)] p-5">
            <div>
              <h2 className="text-[16px] font-semibold text-[var(--text-heading)]">
                Upcoming Auctions
              </h2>
              <p className="mt-0.5 text-[12px] text-[var(--text-secondary)]">
                Scheduled monthly bidding rounds
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('auctions')}
              className="rounded-[7px] px-2.5 py-1 text-[12px] font-medium text-[var(--color-primary)] hover:bg-[var(--color-soft-blue)]"
            >
              View All
            </button>
          </div>
          <div className="flex-1 divide-y divide-[var(--border-divider)]">
            {upcomingAuctions.length === 0 ? (
              <div className="p-5">
                <EmptyState
                  icon={Gavel}
                  title="No Scheduled Auctions"
                  description="Schedule the next monthly auction from the Auctions workspace."
                  actionLabel="Go to Auctions"
                  onAction={() => navigate('auctions')}
                />
              </div>
            ) : (
              upcomingAuctions.slice(0, 4).map((auc) => {
                const grp = groups.find((g) => g.id === auc.groupId);
                return (
                  <div
                    key={auc.id}
                    className="flex items-center justify-between gap-3 p-4 transition-colors hover:bg-[var(--bg-subtle)]"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-[13.5px] font-semibold text-[var(--text-heading)]">
                        {grp?.name ?? auc.groupId}
                      </p>
                      <p className="mt-0.5 text-[12px] text-[var(--text-secondary)]">
                        {auc.auctionCode} · Inst #{auc.installmentNumber} ·{' '}
                        <span className="inline-flex items-center gap-1">
                          <CalendarClock className="inline h-3 w-3" strokeWidth={1.75} />
                          {formatDate(auc.scheduledDate)}
                        </span>
                      </p>
                      <p className="mt-1 text-[12px] font-medium tabular-nums text-[var(--text-primary)]">
                        Pool: {formatINR(auc.chitValue)}
                      </p>
                    </div>
                    {can('auction:conduct') && (
                      <button
                        type="button"
                        onClick={() => onOpenAuctionModal(auc.id)}
                        className="h-8 shrink-0 rounded-[7px] border border-[var(--border-default)] bg-[var(--bg-card)] px-3 text-[12px] font-medium text-[var(--color-primary)] transition-colors hover:bg-[var(--color-soft-blue)]"
                      >
                        Open Floor
                      </button>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </section>

        {/* Pending Approvals */}
        <section className="flex flex-col rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-card)] shadow-[var(--shadow-card)]">
          <div className="flex items-center justify-between border-b border-[var(--border-divider)] p-5">
            <div>
              <h2 className="text-[16px] font-semibold text-[var(--text-heading)]">
                Pending Approvals
              </h2>
              <p className="mt-0.5 text-[12px] text-[var(--text-secondary)]">
                Prize payouts, cheques & adjustments
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('approvals')}
              className="rounded-[7px] px-2.5 py-1 text-[12px] font-medium text-[var(--color-primary)] hover:bg-[var(--color-soft-blue)]"
            >
              Queue ({pendingApprovals.length})
            </button>
          </div>
          <div className="flex-1 divide-y divide-[var(--border-divider)]">
            {pendingApprovals.length === 0 ? (
              <div className="p-5">
                <EmptyState
                  icon={ShieldCheck}
                  title="No Pending Approvals"
                  description="All auction payouts and cheque verifications are cleared."
                />
              </div>
            ) : (
              pendingApprovals.slice(0, 4).map((apr) => {
                const cust = customers.find((c) => c.id === apr.customerId);
                return (
                  <div
                    key={apr.id}
                    className="p-4 transition-colors hover:bg-[var(--bg-subtle)]"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-[12px] font-medium text-[var(--text-secondary)]">
                          {apr.requestCode} · {apr.type}
                        </p>
                        <p className="mt-0.5 truncate text-[13.5px] font-semibold text-[var(--text-heading)]">
                          {cust?.fullName ?? 'Subscriber'}
                        </p>
                      </div>
                      <span className="shrink-0 text-right text-[13.5px] font-semibold tabular-nums text-[var(--text-heading)]">
                        {formatINR(apr.amount)}
                      </span>
                    </div>
                    <p className="mt-1 line-clamp-2 text-[12px] leading-relaxed text-[var(--text-secondary)]">
                      {apr.reason}
                    </p>
                    {can('approval:review') && (
                      <div className="mt-3 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setApprovalNotes('');
                            setApprovalAction({ item: apr, decision: 'Approved' });
                          }}
                          className="inline-flex h-8 items-center gap-1.5 rounded-[7px] bg-[var(--color-primary)] px-3 text-[12px] font-medium text-white transition-colors hover:bg-[var(--color-primary-hover)]"
                        >
                          <Check className="h-3.5 w-3.5" strokeWidth={1.75} />
                          <span>Approve</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setApprovalNotes('');
                            setApprovalAction({ item: apr, decision: 'Rejected' });
                          }}
                          className="inline-flex h-8 items-center gap-1.5 rounded-[7px] border border-[var(--border-default)] bg-[var(--bg-card)] px-3 text-[12px] font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-hover)]"
                        >
                          <X className="h-3.5 w-3.5" strokeWidth={1.75} />
                          <span>Reject</span>
                        </button>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>

      {/* 4. Branch Performance & Recent Transactions */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <section className="overflow-hidden rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-card)] shadow-[var(--shadow-card)] xl:col-span-2">
          <div className="flex items-center justify-between border-b border-[var(--border-divider)] p-5">
            <div className="flex items-center gap-2.5">
              <Building2 className="h-4 w-4 text-[var(--text-muted)]" strokeWidth={1.75} />
              <h2 className="text-[16px] font-semibold text-[var(--text-heading)]">
                Branch Performance
              </h2>
            </div>
            <button
              type="button"
              onClick={() => navigate('branches')}
              className="rounded-[7px] px-2.5 py-1 text-[12px] font-medium text-[var(--color-primary)] hover:bg-[var(--color-soft-blue)]"
            >
              Manage Branches
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px]">
              <thead className="bg-[var(--bg-table-head)] text-[12px] font-semibold text-[var(--text-secondary)]">
                <tr className="border-b border-[var(--border-default)]">
                  <th className="px-5 py-3">Branch</th>
                  <th className="px-4 py-3 text-right">Groups</th>
                  <th className="px-4 py-3 text-right">Members</th>
                  <th className="px-4 py-3 text-right">Pool Value</th>
                  <th className="px-4 py-3 text-right">Month Collected</th>
                  <th className="px-4 py-3 text-right">Target %</th>
                  <th className="px-5 py-3 text-right">Overdue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-divider)]">
                {branchSummaries.map((row) => (
                  <tr
                    key={row.branch.id}
                    onClick={() => navigate('branches', { branchId: row.branch.id })}
                    className="h-12 cursor-pointer transition-colors hover:bg-[var(--bg-subtle)]"
                  >
                    <td className="px-5 py-2.5">
                      <p className="font-medium text-[var(--text-heading)]">{row.branch.name}</p>
                      <p className="text-[12px] text-[var(--text-secondary)]">
                        {row.branch.code} · {row.branch.managerName}
                      </p>
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums text-[var(--text-secondary)]">
                      {row.groupsCount}
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums text-[var(--text-secondary)]">
                      {row.subscribersCount}
                    </td>
                    <td className="px-4 py-2.5 text-right font-medium tabular-nums text-[var(--text-primary)]">
                      {formatINR(row.poolValue)}
                    </td>
                    <td className="px-4 py-2.5 text-right font-medium tabular-nums text-[var(--text-primary)]">
                      {formatINR(row.collected)}
                    </td>
                    <td className="px-4 py-2.5 text-right font-semibold tabular-nums">
                      <span
                        className={
                          row.ratePct >= 50
                            ? 'text-[var(--color-success)]'
                            : 'text-[var(--color-warning)]'
                        }
                      >
                        {row.ratePct.toFixed(1)}%
                      </span>
                    </td>
                    <td className="px-5 py-2.5 text-right font-semibold tabular-nums text-[var(--color-danger)]">
                      {formatINR(row.overdue)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Recent Transactions */}
        <section className="flex flex-col rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-card)] shadow-[var(--shadow-card)]">
          <div className="flex items-center justify-between border-b border-[var(--border-divider)] p-5">
            <h2 className="text-[16px] font-semibold text-[var(--text-heading)]">
              Recent Transactions
            </h2>
            <button
              type="button"
              onClick={() => navigate('payments')}
              className="rounded-[7px] px-2.5 py-1 text-[12px] font-medium text-[var(--color-primary)] hover:bg-[var(--color-soft-blue)]"
            >
              Ledger
            </button>
          </div>
          <div className="divide-y divide-[var(--border-divider)]">
            {recentTransactions.map((tx) => {
              const cust = customers.find((c) => c.id === tx.customerId);
              return (
                <div
                  key={tx.id}
                  className="flex items-center justify-between gap-3 px-5 py-3 transition-colors hover:bg-[var(--bg-subtle)]"
                >
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-medium text-[var(--text-heading)]">
                      {cust?.fullName ?? tx.customerId}
                    </p>
                    <p className="text-[11.5px] text-[var(--text-secondary)]">
                      {tx.receiptNumber} · {formatDate(tx.date)} · {tx.paymentMode}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-[13px] font-semibold tabular-nums text-[var(--text-heading)]">
                      {formatINR(tx.netAmount)}
                    </p>
                    <div className="mt-0.5 flex justify-end">
                      <StatusBadge status={tx.status} />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* 5. Recent Activity Strip */}
      <section className="rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-card)] shadow-[var(--shadow-card)]">
        <div className="flex items-center justify-between border-b border-[var(--border-divider)] px-5 py-4">
          <h2 className="text-[16px] font-semibold text-[var(--text-heading)]">
            Recent Activity
          </h2>
          <button
            type="button"
            onClick={() => navigate('audit-ledger')}
            className="rounded-[7px] px-2.5 py-1 text-[12px] font-medium text-[var(--color-primary)] hover:bg-[var(--color-soft-blue)]"
          >
            View Audit Logs
          </button>
        </div>
        <div className="grid grid-cols-1 divide-y divide-[var(--border-divider)] md:grid-cols-5 md:divide-x md:divide-y-0">
          {recentActivities.map((act) => (
            <div key={act.id} className="p-4 transition-colors hover:bg-[var(--bg-subtle)]">
              <div className="flex items-center justify-between gap-2">
                <StatusBadge status={act.entityType} />
                <span className="font-mono text-[11px] tabular-nums text-[var(--text-muted)]">
                  #{act.seq}
                </span>
              </div>
              <p className="mt-2 line-clamp-2 text-[12.5px] leading-relaxed text-[var(--text-primary)]">
                {act.summary}
              </p>
              <p className="mt-1.5 text-[11px] text-[var(--text-secondary)]">
                {act.actorName} · {formatDateTime(act.timestamp)}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Confirmation Dialog for Approvals */}
      <ConfirmDialog
        open={Boolean(approvalAction)}
        title={
          approvalAction?.decision === 'Approved'
            ? `Approve ${approvalAction.item.requestCode}?`
            : `Reject ${approvalAction?.item.requestCode}?`
        }
        description={
          approvalAction
            ? `${approvalAction.item.type} for ${formatINR(approvalAction.item.amount)}. This decision will be permanently recorded in the immutable audit ledger.`
            : ''
        }
        confirmLabel={approvalAction?.decision === 'Approved' ? 'Confirm Approval' : 'Confirm Rejection'}
        tone={approvalAction?.decision === 'Rejected' ? 'danger' : 'navy'}
        onCancel={() => setApprovalAction(null)}
        onConfirm={() => {
          if (approvalAction) {
            processApproval(approvalAction.item.id, approvalAction.decision, approvalNotes);
            setApprovalAction(null);
          }
        }}
      >
        <label className="block text-[12px] font-medium text-[var(--text-primary)]">
          Review Notes (optional)
          <input
            type="text"
            value={approvalNotes}
            onChange={(e) => setApprovalNotes(e.target.value)}
            placeholder="Enter verification reference or remarks..."
            className="mt-1.5 h-[38px] w-full rounded-[7px] border border-[var(--border-default)] bg-[var(--bg-input)] px-3 text-[13px] text-[var(--text-primary)] focus:border-[var(--color-primary)] focus:outline-none"
          />
        </label>
      </ConfirmDialog>
    </div>
  );
};
