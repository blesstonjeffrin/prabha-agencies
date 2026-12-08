import React, { useMemo, useState } from 'react';
import {
  ArrowUpDown,
  Bell,
  Download,
  Edit3,
  Eye,
  MoreVertical,
  Plus,
  RotateCcw,
  Search,
  UserCheck,
  Users,
  UserX,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Customer } from '../types/chitfund';
import { exportCustomersToExcel } from '../utils/exporters';
import { formatDate, formatINR } from '../utils/formatters';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EmptyState } from '../components/ui/EmptyState';
import { PageHeader } from '../components/ui/PageHeader';
import { Pagination } from '../components/ui/Pagination';
import { StatusBadge } from '../components/ui/StatusBadge';

interface CustomersPageProps {
  onAddCustomer: () => void;
  onEditCustomer: (customer: Customer) => void;
}

type SortKey = 'fullName' | 'totalPaid' | 'overdueAmount' | 'joinedAt';

export const CustomersPage: React.FC<CustomersPageProps> = ({
  onAddCustomer,
  onEditCustomer,
}) => {
  const {
    customers,
    branches,
    agents,
    groups,
    memberships,
    navigate,
    can,
    bulkUpdateCustomerStatus,
    sendBulkPaymentReminders,
    logExportAudit,
  } = useApp();

  const [search, setSearch] = useState('');
  const [branchFilter, setBranchFilter] = useState('ALL');
  const [kycFilter, setKycFilter] = useState('ALL');
  const [standingFilter, setStandingFilter] = useState('ALL');
  const [agentFilter, setAgentFilter] = useState('ALL');
  const [groupFilter, setGroupFilter] = useState('ALL');
  const [sortKey, setSortKey] = useState<SortKey>('joinedAt');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(8);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkConfirm, setBulkConfirm] = useState<'Active' | 'Suspended' | null>(null);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);

  const hasActiveFilters =
    Boolean(search.trim()) ||
    branchFilter !== 'ALL' ||
    kycFilter !== 'ALL' ||
    standingFilter !== 'ALL' ||
    agentFilter !== 'ALL' ||
    groupFilter !== 'ALL';

  const clearFilters = () => {
    setSearch('');
    setBranchFilter('ALL');
    setKycFilter('ALL');
    setStandingFilter('ALL');
    setAgentFilter('ALL');
    setGroupFilter('ALL');
    setPage(1);
  };

  const customerStatsMap = useMemo(() => {
    const map = new Map<string, { paid: number; overdue: number; groups: number; groupIds: Set<string> }>();
    for (const c of customers) {
      map.set(c.id, { paid: 0, overdue: 0, groups: 0, groupIds: new Set() });
    }
    for (const m of memberships) {
      const entry = map.get(m.customerId);
      if (entry) {
        entry.paid += m.totalPaid;
        entry.overdue += m.overdueAmount;
        entry.groups += 1;
        entry.groupIds.add(m.groupId);
      }
    }
    return map;
  }, [customers, memberships]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return customers
      .filter((c) => {
        if (branchFilter !== 'ALL' && c.branchId !== branchFilter) return false;
        if (kycFilter !== 'ALL' && c.kycStatus !== kycFilter) return false;
        if (standingFilter !== 'ALL' && c.standing !== standingFilter) return false;
        if (agentFilter !== 'ALL' && c.assignedAgentId !== agentFilter) return false;
        if (groupFilter !== 'ALL') {
          const stats = customerStatsMap.get(c.id);
          if (!stats?.groupIds.has(groupFilter)) return false;
        }
        if (q) {
          const match =
            c.fullName.toLowerCase().includes(q) ||
            c.customerCode.toLowerCase().includes(q) ||
            c.phone.toLowerCase().includes(q) ||
            c.panNumber.toLowerCase().includes(q) ||
            c.email.toLowerCase().includes(q);
          if (!match) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const statsA = customerStatsMap.get(a.id) ?? { paid: 0, overdue: 0, groups: 0 };
        const statsB = customerStatsMap.get(b.id) ?? { paid: 0, overdue: 0, groups: 0 };
        let cmp = 0;
        if (sortKey === 'fullName') cmp = a.fullName.localeCompare(b.fullName);
        else if (sortKey === 'totalPaid') cmp = statsA.paid - statsB.paid;
        else if (sortKey === 'overdueAmount') cmp = statsA.overdue - statsB.overdue;
        else cmp = a.joinedAt.localeCompare(b.joinedAt);
        return sortDir === 'asc' ? cmp : -cmp;
      });
  }, [
    customers,
    search,
    branchFilter,
    kycFilter,
    standingFilter,
    agentFilter,
    groupFilter,
    sortKey,
    sortDir,
    customerStatsMap,
  ]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginated = useMemo(
    () => filtered.slice((safePage - 1) * pageSize, safePage * pageSize),
    [filtered, safePage, pageSize]
  );

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir(key === 'fullName' ? 'asc' : 'desc');
    }
  };

  const allOnPageSelected =
    paginated.length > 0 && paginated.every((c) => selectedIds.includes(c.id));

  const toggleAllOnPage = () => {
    if (allOnPageSelected) {
      setSelectedIds((prev) => prev.filter((id) => !paginated.some((c) => c.id === id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...paginated.map((c) => c.id)])));
    }
  };

  const toggleOne = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleExportExcel = (onlySelected = false) => {
    const targetList = onlySelected
      ? filtered.filter((c) => selectedIds.includes(c.id))
      : filtered;
    exportCustomersToExcel(targetList, branches, customerStatsMap);
    logExportAudit(`Exported ${targetList.length} subscriber records to Excel.`, 'Customer');
  };

  const selectCls =
    'h-[38px] rounded-[7px] border border-[var(--border-default)] bg-[var(--bg-input)] px-3 text-[13px] font-medium text-[var(--text-primary)] focus:border-[var(--color-primary)] focus:outline-none';

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <PageHeader
        title="Customers"
        subtitle="Manage KYC compliance, assigned collection agents, active chit tickets, and Customer 360° profiles."
        actions={
          <>
            {can('report:export') && (
              <button
                type="button"
                onClick={() => handleExportExcel(false)}
                className="inline-flex h-[38px] items-center gap-2 whitespace-nowrap rounded-[7px] border border-[var(--border-default)] bg-[var(--bg-card)] px-3.5 text-[13px] font-medium text-[var(--text-primary)] shadow-[var(--shadow-card)] hover:bg-[var(--bg-hover)]"
              >
                <Download className="h-4 w-4 text-[var(--text-secondary)]" strokeWidth={1.75} />
                <span>Export Excel</span>
              </button>
            )}
            {can('customer:create') && (
              <button
                type="button"
                onClick={onAddCustomer}
                className="inline-flex h-[38px] items-center gap-2 whitespace-nowrap rounded-[7px] bg-[var(--color-primary)] px-4 text-[13px] font-medium text-white hover:bg-[var(--color-primary-hover)]"
              >
                <Plus className="h-4 w-4" strokeWidth={2} />
                <span>Add Customer</span>
              </button>
            )}
          </>
        }
      />

      {/* Filters Toolbar */}
      <div className="rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-card)] p-4 shadow-[var(--shadow-card)]">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-6">
          <div className="relative xl:col-span-2">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
              strokeWidth={1.75}
            />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search name, code, phone, email, PAN..."
              className="h-[38px] w-full rounded-[7px] border border-[var(--border-default)] bg-[var(--bg-input)] pr-3 pl-9 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--color-primary)] focus:outline-none"
            />
          </div>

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
            aria-label="Filter by KYC status"
            value={kycFilter}
            onChange={(e) => {
              setKycFilter(e.target.value);
              setPage(1);
            }}
            className={selectCls}
          >
            <option value="ALL">All KYC Statuses</option>
            <option value="Verified">Verified</option>
            <option value="Pending">Pending</option>
            <option value="Incomplete">Incomplete</option>
          </select>

          <select
            aria-label="Filter by collection agent"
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
                {a.name}
              </option>
            ))}
          </select>

          <div className="flex gap-2">
            <select
              aria-label="Filter by standing"
              value={standingFilter}
              onChange={(e) => {
                setStandingFilter(e.target.value);
                setPage(1);
              }}
              className={`${selectCls} w-full`}
            >
              <option value="ALL">Standing</option>
              <option value="Regular">Regular</option>
              <option value="Watchlist">Watchlist</option>
              <option value="Overdue">Overdue</option>
            </select>

            <select
              aria-label="Filter by chit group"
              value={groupFilter}
              onChange={(e) => {
                setGroupFilter(e.target.value);
                setPage(1);
              }}
              className={`${selectCls} w-full`}
            >
              <option value="ALL">Group</option>
              {groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.groupCode}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-divider)] pt-3">
          <div className="flex items-center gap-2 text-[12px] text-[var(--text-secondary)]">
            <span>
              <strong className="font-semibold text-[var(--text-heading)] tabular-nums">
                {filtered.length}
              </strong>{' '}
              customer record(s) matched
            </span>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex items-center gap-1 rounded-[7px] border border-[var(--border-default)] bg-[var(--bg-subtle)] px-2.5 py-1 text-[12px] font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-heading)]"
              >
                <RotateCcw className="h-3 w-3" strokeWidth={1.75} />
                <span>Clear Filters</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 text-[12px] text-[var(--text-secondary)]">
            <span>Rows:</span>
            <select
              aria-label="Rows per page"
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(1);
              }}
              className="h-7 rounded-[7px] border border-[var(--border-default)] bg-[var(--bg-input)] px-2 text-[12px] text-[var(--text-primary)]"
            >
              <option value={8}>8</option>
              <option value={15}>15</option>
              <option value={25}>25</option>
            </select>
          </div>
        </div>

        {/* Bulk Action Bar */}
        {selectedIds.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-[12px]">
            <span className="font-semibold text-[var(--text-heading)]">
              {selectedIds.length} customer(s) selected
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {can('report:export') && (
                <button
                  type="button"
                  onClick={() => handleExportExcel(true)}
                  className="inline-flex h-8 items-center gap-1.5 rounded-[7px] border border-[var(--border-default)] bg-[var(--bg-card)] px-2.5 font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                >
                  <Download className="h-3.5 w-3.5" strokeWidth={1.75} />
                  <span>Export Selected</span>
                </button>
              )}
              {can('payment:record') && (
                <button
                  type="button"
                  onClick={() => {
                    sendBulkPaymentReminders(selectedIds);
                    setSelectedIds([]);
                  }}
                  className="inline-flex h-8 items-center gap-1.5 rounded-[7px] border border-[var(--border-default)] bg-[var(--bg-card)] px-2.5 font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                >
                  <Bell className="h-3.5 w-3.5" strokeWidth={1.75} />
                  <span>Send Payment Reminders</span>
                </button>
              )}
              {can('customer:bulk_action') && (
                <>
                  <button
                    type="button"
                    onClick={() => setBulkConfirm('Active')}
                    className="inline-flex h-8 items-center gap-1.5 rounded-[7px] bg-[var(--color-success-bg)] px-2.5 font-medium text-[var(--color-success)]"
                  >
                    <UserCheck className="h-3.5 w-3.5" strokeWidth={1.75} />
                    <span>Activate</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setBulkConfirm('Suspended')}
                    className="inline-flex h-8 items-center gap-1.5 rounded-[7px] bg-[var(--color-danger-bg)] px-2.5 font-medium text-[var(--color-danger)]"
                  >
                    <UserX className="h-3.5 w-3.5" strokeWidth={1.75} />
                    <span>Suspend</span>
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => setSelectedIds([])}
                className="px-2 py-1 text-[var(--text-secondary)] hover:text-[var(--text-heading)]"
              >
                Clear
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-card)] shadow-[var(--shadow-card)]">
        {filtered.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={Users}
              title="No matching customers"
              description="Adjust your search query or filters, or register a new chit subscriber."
              actionLabel={can('customer:create') ? 'Add Customer' : undefined}
              onAction={can('customer:create') ? onAddCustomer : undefined}
            />
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[13px]">
                <thead>
                  <tr className="border-b border-[var(--border-default)] bg-[var(--bg-table-head)] text-[12px] font-semibold text-[var(--text-secondary)]">
                    <th className="w-10 px-4 py-3">
                      <input
                        type="checkbox"
                        aria-label="Select all customers on page"
                        checked={allOnPageSelected}
                        onChange={toggleAllOnPage}
                        className="h-4 w-4 rounded border-[var(--border-default)] accent-[var(--color-primary)]"
                      />
                    </th>
                    <th className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => toggleSort('fullName')}
                        className="inline-flex items-center gap-1 hover:text-[var(--text-heading)]"
                      >
                        <span>Customer</span>
                        <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="px-4 py-3">Contact</th>
                    <th className="px-4 py-3">KYC Status</th>
                    <th className="px-4 py-3">Assigned Agent</th>
                    <th className="px-4 py-3 text-right">Groups</th>
                    <th className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => toggleSort('overdueAmount')}
                        className="inline-flex items-center gap-1 hover:text-[var(--text-heading)]"
                      >
                        <span>Outstanding</span>
                        <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-divider)]">
                  {paginated.map((c) => {
                    const branch = branches.find((b) => b.id === c.branchId);
                    const agent = agents.find((a) => a.id === c.assignedAgentId);
                    const stats = customerStatsMap.get(c.id) ?? {
                      paid: 0,
                      overdue: 0,
                      groups: 0,
                    };
                    const initials = c.fullName
                      .split(' ')
                      .map((part) => part[0])
                      .slice(0, 2)
                      .join('')
                      .toUpperCase();

                    return (
                      <tr
                        key={c.id}
                        className="h-14 transition-colors hover:bg-[var(--bg-subtle)]"
                      >
                        <td className="px-4 py-3">
                          <input
                            type="checkbox"
                            aria-label={`Select ${c.fullName}`}
                            checked={selectedIds.includes(c.id)}
                            onChange={() => toggleOne(c.id)}
                            className="h-4 w-4 rounded border-[var(--border-default)] accent-[var(--color-primary)]"
                          />
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] bg-[var(--color-soft-blue)] text-[11.5px] font-semibold text-[var(--color-primary)]">
                              {initials}
                            </div>
                            <div className="min-w-0">
                              <button
                                type="button"
                                onClick={() => navigate('customer-360', { customerId: c.id })}
                                className="truncate text-left font-semibold text-[var(--text-heading)] hover:text-[var(--color-primary)] hover:underline"
                              >
                                {c.fullName}
                              </button>
                              <p className="font-mono text-[11.5px] text-[var(--text-secondary)]">
                                {c.customerCode} · {branch?.code ?? '—'} · Joined {formatDate(c.joinedAt)}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-[12px]">
                          <p className="font-medium text-[var(--text-primary)]">{c.phone}</p>
                          <p className="max-w-[170px] truncate text-[var(--text-secondary)]">
                            {c.email}
                          </p>
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge status={c.kycStatus} />
                        </td>
                        <td className="px-4 py-3 text-[12.5px] text-[var(--text-secondary)]">
                          {agent ? (
                            <span>
                              {agent.name}
                              <span className="ml-1 font-mono text-[11px] text-[var(--text-muted)]">
                                ({agent.agentCode})
                              </span>
                            </span>
                          ) : (
                            'Branch Direct'
                          )}
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums text-[var(--text-heading)]">
                          {stats.groups}
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums">
                          <span
                            className={
                              stats.overdue > 0
                                ? 'font-semibold text-[var(--color-danger)]'
                                : 'text-[var(--text-muted)]'
                            }
                          >
                            {formatINR(stats.overdue)}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge
                            status={c.status === 'Suspended' ? 'Suspended' : c.standing}
                          />
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="relative inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => navigate('customer-360', { customerId: c.id })}
                              className="inline-flex h-8 items-center gap-1 rounded-[7px] border border-[var(--border-default)] bg-[var(--bg-card)] px-2.5 text-[12px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                            >
                              <Eye className="h-3.5 w-3.5" strokeWidth={1.75} />
                              <span>360°</span>
                            </button>
                            {can('customer:edit') && (
                              <>
                                <button
                                  type="button"
                                  aria-label={`More actions for ${c.fullName}`}
                                  onClick={() =>
                                    setOpenMenuId((cur) => (cur === c.id ? null : c.id))
                                  }
                                  className="inline-flex h-8 w-8 items-center justify-center rounded-[7px] border border-[var(--border-default)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-heading)]"
                                >
                                  <MoreVertical className="h-3.5 w-3.5" strokeWidth={1.75} />
                                </button>
                                {openMenuId === c.id && (
                                  <div className="absolute top-9 right-0 z-20 w-44 rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-card)] p-1 text-left shadow-[var(--shadow-popover)]">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setOpenMenuId(null);
                                        navigate('customer-360', { customerId: c.id });
                                      }}
                                      className="flex w-full items-center gap-2 rounded-[6px] px-2.5 py-1.5 text-[12.5px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                                    >
                                      <Eye className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                                      <span>Open 360° Profile</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setOpenMenuId(null);
                                        onEditCustomer(c);
                                      }}
                                      className="flex w-full items-center gap-2 rounded-[6px] px-2.5 py-1.5 text-[12.5px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                                    >
                                      <Edit3 className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                                      <span>Edit Customer</span>
                                    </button>
                                  </div>
                                )}
                              </>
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
              itemLabel="customers"
            />
          </>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(bulkConfirm)}
        title={`Bulk Update ${selectedIds.length} Subscriber(s)?`}
        description={`Change operational status of ${selectedIds.length} selected subscriber(s) to ${bulkConfirm}? This action is recorded in the audit log.`}
        confirmLabel={`Mark ${bulkConfirm}`}
        tone={bulkConfirm === 'Suspended' ? 'danger' : 'navy'}
        onCancel={() => setBulkConfirm(null)}
        onConfirm={() => {
          if (bulkConfirm) {
            bulkUpdateCustomerStatus(selectedIds, bulkConfirm);
            setSelectedIds([]);
            setBulkConfirm(null);
          }
        }}
      />
    </div>
  );
};
