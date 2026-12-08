import React, { useMemo, useState } from 'react';
import { Building2, ShieldCheck, UserCheck, UserPlus, Users, UserX } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { EmployeeAccount, UserRole } from '../types/chitfund';
import { formatDateTime } from '../utils/formatters';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EmptyState } from '../components/ui/EmptyState';
import { FilterBar } from '../components/ui/FilterBar';
import { FormField, INPUT_CLASS, SELECT_CLASS } from '../components/ui/FormField';
import { Modal } from '../components/ui/Modal';
import { PageHeader } from '../components/ui/PageHeader';
import { Pagination } from '../components/ui/Pagination';
import { StatCard } from '../components/ui/StatCard';
import { StatusBadge } from '../components/ui/StatusBadge';

const ROLES: UserRole[] = ['Super Admin', 'Branch Manager', 'Collection Agent', 'Auditor'];
const PAGE_SIZE = 10;

export const EmployeesPage: React.FC = () => {
  const { employees, branches, addEmployee, toggleEmployeeStatus, can, navigate } = useApp();

  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'ALL' | UserRole>('ALL');
  const [branchFilter, setBranchFilter] = useState<'ALL' | string>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'Active' | 'Disabled'>('ALL');
  const [page, setPage] = useState(1);

  const [addModalOpen, setAddModalOpen] = useState(false);
  const [empName, setEmpName] = useState('');
  const [empEmail, setEmpEmail] = useState('');
  const [empRole, setEmpRole] = useState<UserRole>('Branch Manager');
  const [empBranchId, setEmpBranchId] = useState<string | 'ALL'>(branches[0]?.id ?? 'ALL');

  const [toggleTarget, setToggleTarget] = useState<EmployeeAccount | null>(null);

  const canManage = can('settings:manage');

  const stats = useMemo(() => {
    const active = employees.filter((e) => e.status === 'Active').length;
    const adminsAndManagers = employees.filter(
      (e) => e.role === 'Super Admin' || e.role === 'Branch Manager'
    ).length;
    const fieldAndAudit = employees.filter(
      (e) => e.role === 'Collection Agent' || e.role === 'Auditor'
    ).length;
    return {
      total: employees.length,
      active,
      adminsAndManagers,
      fieldAndAudit,
    };
  }, [employees]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return employees.filter((emp) => {
      if (roleFilter !== 'ALL' && emp.role !== roleFilter) return false;
      if (branchFilter !== 'ALL' && emp.branchId !== branchFilter) return false;
      if (statusFilter !== 'ALL' && emp.status !== statusFilter) return false;
      if (q) {
        const hit =
          emp.name.toLowerCase().includes(q) ||
          emp.email.toLowerCase().includes(q) ||
          emp.role.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [employees, search, roleFilter, branchFilter, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginated = useMemo(
    () => filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [filtered, safePage]
  );

  const hasActiveFilters =
    search.trim() !== '' ||
    roleFilter !== 'ALL' ||
    branchFilter !== 'ALL' ||
    statusFilter !== 'ALL';

  const clearFilters = () => {
    setSearch('');
    setRoleFilter('ALL');
    setBranchFilter('ALL');
    setStatusFilter('ALL');
    setPage(1);
  };

  const handleAddEmployee = (e: React.FormEvent) => {
    e.preventDefault();
    if (!empName.trim() || !empEmail.trim()) return;
    const created = addEmployee({
      name: empName.trim(),
      email: empEmail.trim().toLowerCase(),
      role: empRole,
      branchId: empRole === 'Super Admin' || empRole === 'Auditor' ? empBranchId : empBranchId,
    });
    if (created) {
      setAddModalOpen(false);
      setEmpName('');
      setEmpEmail('');
      setEmpRole('Branch Manager');
      setEmpBranchId(branches[0]?.id ?? 'ALL');
    }
  };

  const getInitials = (name: string) =>
    name
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? '')
      .join('');

  return (
    <div className="space-y-6">
      <PageHeader
        title="Employees & Staff Directory"
        subtitle="Manage enterprise operator accounts, branch access scopes, and RBAC account status."
        actions={
          canManage && (
            <button
              type="button"
              onClick={() => setAddModalOpen(true)}
              className="inline-flex h-[38px] items-center gap-2 whitespace-nowrap rounded-[7px] bg-[var(--color-primary)] px-4 text-[13px] font-medium text-white transition-colors hover:bg-[var(--color-primary-hover)]"
            >
              <UserPlus className="h-4 w-4" strokeWidth={1.75} />
              <span>Add Employee</span>
            </button>
          )
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Total Staff Accounts"
          value={stats.total}
          icon={Users}
          tone="blue"
          helper="Across all regional branches"
        />
        <StatCard
          label="Active Operators"
          value={stats.active}
          icon={UserCheck}
          tone="success"
          helper={`${stats.total - stats.active} disabled accounts`}
        />
        <StatCard
          label="Admins & Branch Managers"
          value={stats.adminsAndManagers}
          icon={Building2}
          tone="neutral"
          helper="Operations & approvals"
        />
        <StatCard
          label="Field Agents & Auditors"
          value={stats.fieldAndAudit}
          icon={ShieldCheck}
          tone="warning"
          helper="Collections & compliance"
        />
      </div>

      <FilterBar
        searchValue={search}
        onSearchChange={(val) => {
          setSearch(val);
          setPage(1);
        }}
        searchPlaceholder="Search employee name, email, or role..."
        hasActiveFilters={hasActiveFilters}
        onClearFilters={clearFilters}
      >
        <select
          aria-label="Filter by role"
          value={roleFilter}
          onChange={(e) => {
            setRoleFilter(e.target.value as 'ALL' | UserRole);
            setPage(1);
          }}
          className="h-[38px] rounded-[7px] border border-[var(--border-default)] bg-[var(--bg-input)] px-3 text-[13px] text-[var(--text-primary)] focus:border-[var(--color-primary)] focus:outline-none"
        >
          <option value="ALL">All Roles</option>
          {ROLES.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by branch"
          value={branchFilter}
          onChange={(e) => {
            setBranchFilter(e.target.value);
            setPage(1);
          }}
          className="h-[38px] rounded-[7px] border border-[var(--border-default)] bg-[var(--bg-input)] px-3 text-[13px] text-[var(--text-primary)] focus:border-[var(--color-primary)] focus:outline-none"
        >
          <option value="ALL">All Branch Scopes</option>
          {branches.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name} ({b.code})
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by account status"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value as 'ALL' | 'Active' | 'Disabled');
            setPage(1);
          }}
          className="h-[38px] rounded-[7px] border border-[var(--border-default)] bg-[var(--bg-input)] px-3 text-[13px] text-[var(--text-primary)] focus:border-[var(--color-primary)] focus:outline-none"
        >
          <option value="ALL">All Statuses</option>
          <option value="Active">Active</option>
          <option value="Disabled">Disabled</option>
        </select>
      </FilterBar>

      <section className="overflow-hidden rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-card)] shadow-[var(--shadow-card)]">
        {filtered.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={Users}
              title="No Employee Accounts Found"
              description="Try clearing your search or role filters, or provision a new staff operator."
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
                    <th className="px-5 py-3">Employee</th>
                    <th className="px-4 py-3">Role</th>
                    <th className="px-4 py-3">Branch Scope</th>
                    <th className="px-4 py-3">Last Active</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-divider)]">
                  {paginated.map((emp) => {
                    const br =
                      emp.branchId === 'ALL'
                        ? null
                        : branches.find((b) => b.id === emp.branchId);
                    return (
                      <tr key={emp.id} className="h-[54px] hover:bg-[var(--bg-subtle)]">
                        <td className="px-5 py-3">
                          <div className="flex items-center gap-3">
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--color-soft-blue)] text-[11.5px] font-semibold text-[var(--color-primary)]">
                              {getInitials(emp.name)}
                            </span>
                            <div>
                              <p className="font-medium text-[var(--text-heading)]">{emp.name}</p>
                              <p className="text-[12px] text-[var(--text-secondary)]">{emp.email}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 font-medium text-[var(--text-primary)]">
                          {emp.role}
                        </td>
                        <td className="px-4 py-3 text-[13px]">
                          {br ? (
                            <button
                              type="button"
                              onClick={() => navigate('branches', { branchId: br.id })}
                              className="font-medium text-[var(--color-primary)] hover:underline"
                            >
                              {br.name} ({br.code})
                            </button>
                          ) : (
                            <span className="text-[var(--text-secondary)]">All Branches (HQ)</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-[12.5px] text-[var(--text-secondary)] tabular-nums">
                          {formatDateTime(emp.lastActiveAt)}
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge status={emp.status} />
                        </td>
                        <td className="px-5 py-3 text-right">
                          {canManage ? (
                            <button
                              type="button"
                              onClick={() => setToggleTarget(emp)}
                              className={`inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-[7px] border px-3 text-[12px] font-medium transition-colors ${
                                emp.status === 'Active'
                                  ? 'border-[var(--border-default)] bg-[var(--bg-card)] text-[var(--color-danger)] hover:bg-[var(--color-danger-bg)]'
                                  : 'border-[var(--border-default)] bg-[var(--bg-card)] text-[var(--color-success)] hover:bg-[var(--color-success-bg)]'
                              }`}
                            >
                              {emp.status === 'Active' ? (
                                <>
                                  <UserX className="h-3.5 w-3.5" strokeWidth={1.75} />
                                  <span>Disable</span>
                                </>
                              ) : (
                                <>
                                  <UserCheck className="h-3.5 w-3.5" strokeWidth={1.75} />
                                  <span>Activate</span>
                                </>
                              )}
                            </button>
                          ) : (
                            <span className="text-[12px] text-[var(--text-muted)]">View only</span>
                          )}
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
              pageSize={PAGE_SIZE}
              onPageChange={setPage}
              itemLabel="employees"
            />
          </>
        )}
      </section>

      <Modal
        open={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        title="Provision Employee Account"
        subtitle="Create a new staff login with assigned RBAC role and regional branch scope."
        footer={
          <>
            <button
              type="button"
              onClick={() => setAddModalOpen(false)}
              className="h-[38px] rounded-[7px] border border-[var(--border-default)] bg-[var(--bg-card)] px-4 text-[13px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="add-employee-form"
              className="h-[38px] rounded-[7px] bg-[var(--color-primary)] px-4 text-[13px] font-medium text-white hover:bg-[var(--color-primary-hover)]"
            >
              Create Account
            </button>
          </>
        }
      >
        <form id="add-employee-form" onSubmit={handleAddEmployee} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField label="Full Name" required className="sm:col-span-2">
            <input
              type="text"
              required
              value={empName}
              onChange={(e) => setEmpName(e.target.value)}
              placeholder="e.g. Karthik Subramanian"
              className={INPUT_CLASS}
            />
          </FormField>

          <FormField label="Corporate Email" required className="sm:col-span-2">
            <input
              type="email"
              required
              value={empEmail}
              onChange={(e) => setEmpEmail(e.target.value)}
              placeholder="name@arthachit.in"
              className={INPUT_CLASS}
            />
          </FormField>

          <FormField label="RBAC Role" required>
            <select
              value={empRole}
              onChange={(e) => setEmpRole(e.target.value as UserRole)}
              className={SELECT_CLASS}
            >
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </FormField>

          <FormField label="Branch Scope" required>
            <select
              value={empBranchId}
              onChange={(e) => setEmpBranchId(e.target.value)}
              className={SELECT_CLASS}
            >
              <option value="ALL">All Branches (HQ)</option>
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name} ({b.code})
                </option>
              ))}
            </select>
          </FormField>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(toggleTarget)}
        title={
          toggleTarget?.status === 'Active'
            ? `Disable ${toggleTarget.name}?`
            : `Activate ${toggleTarget?.name}?`
        }
        description={
          toggleTarget?.status === 'Active'
            ? 'Disabling this operator immediately suspends their branch and ledger workspace access. Historical audit entries remain intact.'
            : 'Reactivating this operator restores their assigned RBAC permissions across their branch scope.'
        }
        confirmLabel={toggleTarget?.status === 'Active' ? 'Disable Account' : 'Activate Account'}
        tone={toggleTarget?.status === 'Active' ? 'danger' : 'navy'}
        onCancel={() => setToggleTarget(null)}
        onConfirm={() => {
          if (toggleTarget) {
            toggleEmployeeStatus(toggleTarget.id);
            setToggleTarget(null);
          }
        }}
      />
    </div>
  );
};
