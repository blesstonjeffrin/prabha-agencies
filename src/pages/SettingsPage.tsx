import React, { useState } from 'react';
import {
  Bell,
  Building,
  Building2,
  Check,
  CreditCard,
  Database,
  Download,
  FileText,
  Layers,
  Lock,
  Moon,
  RotateCcw,
  Shield,
  Sun,
  Users,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { PaymentMode, UserRole } from '../types/chitfund';
import { canPerform, Permission, ROLE_DESCRIPTIONS } from '../utils/permissions';
import { formatDateTime } from '../utils/formatters';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { INPUT_CLASS } from '../components/ui/FormField';
import { PageHeader } from '../components/ui/PageHeader';
import { StatusBadge } from '../components/ui/StatusBadge';

type SettingsSection =
  | 'company'
  | 'branches'
  | 'employees'
  | 'roles'
  | 'chit-config'
  | 'payment-config'
  | 'notifications'
  | 'security'
  | 'backup'
  | 'audit';

const ROLES: UserRole[] = ['Super Admin', 'Branch Manager', 'Collection Agent', 'Auditor'];

const PERMISSION_ROWS: Array<{ key: Permission; label: string }> = [
  { key: 'customer:create', label: 'Create Subscribers & Log KYC Docs' },
  { key: 'customer:edit', label: 'Edit Subscriber Profiles' },
  { key: 'customer:bulk_action', label: 'Bulk Activate / Suspend Subscribers' },
  { key: 'kyc:verify', label: 'Verify or Reject KYC Documents' },
  { key: 'group:create', label: 'Launch New Chit Groups' },
  { key: 'group:edit', label: 'Edit Chit Group Configuration' },
  { key: 'group:enroll', label: 'Assign Tickets / Enroll Subscribers' },
  { key: 'group:remove_member', label: 'Remove Unprized Zero-Balance Tickets' },
  { key: 'payment:record', label: 'Record Installments & Issue Receipts' },
  { key: 'payment:request_correction', label: 'Submit Ledger Correction Requests' },
  { key: 'payment:reverse_direct', label: 'Post Direct Ledger Reversals' },
  { key: 'auction:schedule', label: 'Schedule Monthly Auctions' },
  { key: 'auction:conduct', label: 'Finalize Auction Bids & Dividends' },
  { key: 'approval:review', label: 'Approve / Reject Payouts & Reversals' },
  { key: 'branch:manage', label: 'Create & Configure Branches & Agents' },
  { key: 'accounting:manage', label: 'Post Operating Expense Vouchers' },
  { key: 'report:export', label: 'Export PDF Statements & Excel Reports' },
];

const ALL_MODES: PaymentMode[] = ['UPI', 'NEFT/RTGS', 'Cash', 'Cheque'];

export const SettingsPage: React.FC = () => {
  const {
    session,
    switchRole,
    theme,
    setTheme,
    platformSettings,
    updatePlatformSettings,
    notificationPrefs,
    updateNotificationPrefs,
    branches,
    employees,
    auditLogs,
    customers,
    groups,
    transactions,
    auctions,
    can,
    navigate,
    resetWorkspaceData,
    logExportAudit,
  } = useApp();

  const [section, setSection] = useState<SettingsSection>('company');
  const [confirmReset, setConfirmReset] = useState(false);

  const [companyDraft, setCompanyDraft] = useState(platformSettings);
  const [notifDraft, setNotifDraft] = useState(notificationPrefs);

  const canManage = can('settings:manage');

  const navItems: Array<{
    id: SettingsSection;
    label: string;
    Icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  }> = [
    { id: 'company', label: 'Company Profile', Icon: Building },
    { id: 'branches', label: 'Branch Settings', Icon: Building2 },
    { id: 'employees', label: 'Employee Accounts', Icon: Users },
    { id: 'roles', label: 'Roles & Permissions', Icon: Shield },
    { id: 'chit-config', label: 'Chit Configuration', Icon: Layers },
    { id: 'payment-config', label: 'Payment Configuration', Icon: CreditCard },
    { id: 'notifications', label: 'Notification Preferences', Icon: Bell },
    { id: 'security', label: 'Security Settings', Icon: Lock },
    { id: 'backup', label: 'Backup & Restore', Icon: Database },
    { id: 'audit', label: 'Audit Logs', Icon: FileText },
  ];

  const handleSaveCompanyOrConfig = (e: React.FormEvent) => {
    e.preventDefault();
    updatePlatformSettings(companyDraft);
  };

  const handleToggleMode = (mode: PaymentMode) => {
    setCompanyDraft((prev) => {
      const exists = prev.enabledModes.includes(mode);
      const next = exists
        ? prev.enabledModes.filter((m) => m !== mode)
        : [...prev.enabledModes, mode];
      return { ...prev, enabledModes: next.length > 0 ? next : [mode] };
    });
  };

  const handleDownloadSnapshot = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      platformSettings,
      branches,
      customersCount: customers.length,
      groupsCount: groups.length,
      transactionsCount: transactions.length,
      auctionsCount: auctions.length,
      customers,
      groups,
      transactions,
      auctions,
      auditLogs,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ArthaChit_Snapshot_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    logExportAudit('Downloaded full JSON ledger & configuration snapshot.', 'Settings');
  };

  const inputCls = INPUT_CLASS;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Platform Settings & Governance"
        subtitle="Configure company identity, branch governance, employees, RBAC matrix, chit rules, and backups."
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-4">
        {/* Settings Sub-Navigation */}
        <aside className="h-fit rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-card)] p-2 shadow-[var(--shadow-card)]">
          <nav className="space-y-0.5" aria-label="Settings Sections">
            {navItems.map(({ id, label, Icon }) => {
              const active = section === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setSection(id)}
                  className={`flex w-full items-center gap-2.5 rounded-[7px] px-3 py-2 text-left text-[13px] transition-colors ${
                    active
                      ? 'bg-[var(--color-soft-blue)] font-semibold text-[var(--color-primary)]'
                      : 'font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      active ? 'text-[var(--color-primary)]' : 'text-[var(--text-muted)]'
                    }`}
                    strokeWidth={1.75}
                  />
                  <span>{label}</span>
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Main Panel */}
        <div className="lg:col-span-3">
          {section === 'company' && (
            <form
              onSubmit={handleSaveCompanyOrConfig}
              className="rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-card)] p-6 shadow-[var(--shadow-card)]"
            >
              <h2 className="border-b border-[var(--border-divider)] pb-3 text-[16px] font-semibold text-[var(--text-primary)]">
                Company Profile & Statutory Identity
              </h2>
              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="block text-[12px] font-medium text-[var(--text-primary)]">
                    Registered Company Name
                  </label>
                  <input
                    type="text"
                    disabled={!canManage}
                    value={companyDraft.companyName}
                    onChange={(e) =>
                      setCompanyDraft((p) => ({ ...p, companyName: e.target.value }))
                    }
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-medium text-[var(--text-primary)]">
                    Corporate Identity Number (CIN)
                  </label>
                  <input
                    type="text"
                    disabled={!canManage}
                    value={companyDraft.cinNumber}
                    onChange={(e) =>
                      setCompanyDraft((p) => ({ ...p, cinNumber: e.target.value }))
                    }
                    className={`${inputCls} font-mono`}
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-medium text-[var(--text-primary)]">
                    GSTIN Registration
                  </label>
                  <input
                    type="text"
                    disabled={!canManage}
                    value={companyDraft.gstNumber}
                    onChange={(e) =>
                      setCompanyDraft((p) => ({ ...p, gstNumber: e.target.value }))
                    }
                    className={`${inputCls} font-mono`}
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-medium text-[var(--text-primary)]">
                    Compliance Support Email
                  </label>
                  <input
                    type="email"
                    disabled={!canManage}
                    value={companyDraft.supportEmail}
                    onChange={(e) =>
                      setCompanyDraft((p) => ({ ...p, supportEmail: e.target.value }))
                    }
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-medium text-[var(--text-primary)]">
                    Registered Office Address
                  </label>
                  <input
                    type="text"
                    disabled={!canManage}
                    value={companyDraft.registeredAddress}
                    onChange={(e) =>
                      setCompanyDraft((p) => ({ ...p, registeredAddress: e.target.value }))
                    }
                    className={inputCls}
                  />
                </div>
              </div>
              {canManage && (
                <div className="mt-5 flex justify-end">
                  <button
                    type="submit"
                    className="h-10 rounded-[8px] bg-[var(--color-primary)] px-4 text-[13px] font-medium text-white hover:bg-[var(--color-primary-hover)]"
                  >
                    Save Company Profile
                  </button>
                </div>
              )}
            </form>
          )}

          {section === 'branches' && (
            <div className="rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-card)] p-6 shadow-[var(--shadow-card)]">
              <div className="flex items-center justify-between border-b border-[var(--border-divider)] pb-3">
                <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">
                  Configured Regional Branches ({branches.length})
                </h2>
                <button
                  type="button"
                  onClick={() => navigate('branches')}
                  className="h-9 rounded-[8px] border border-[var(--border-default)] px-3 text-[12.5px] font-medium text-[var(--color-primary)] hover:bg-[var(--bg-subtle)]"
                >
                  Open Branches Workspace
                </button>
              </div>
              <div className="mt-4 divide-y divide-[var(--border-divider)]">
                {branches.map((br) => (
                  <div key={br.id} className="flex items-center justify-between py-3">
                    <div>
                      <p className="text-[14px] font-medium text-[var(--text-primary)]">
                        {br.name}{' '}
                        <span className="font-mono text-[12px] text-[var(--text-secondary)]">
                          ({br.code})
                        </span>
                      </p>
                      <p className="text-[12px] text-[var(--text-secondary)]">
                        {br.city}, {br.state} · Manager: {br.managerName}
                      </p>
                    </div>
                    <StatusBadge status={br.status} />
                  </div>
                ))}
              </div>
            </div>
          )}

          {section === 'employees' && (
            <div className="overflow-hidden rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-card)] shadow-[var(--shadow-card)]">
              <div className="flex items-center justify-between border-b border-[var(--border-divider)] px-6 py-4">
                <h2 className="text-[16px] font-semibold text-[var(--text-heading)]">
                  Employee Accounts ({employees.length})
                </h2>
                <button
                  type="button"
                  onClick={() => navigate('employees')}
                  className="h-[38px] rounded-[7px] border border-[var(--border-default)] px-3 text-[12.5px] font-medium text-[var(--color-primary)] hover:bg-[var(--bg-subtle)]"
                >
                  Manage Staff Directory
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-[13.5px]">
                  <thead>
                    <tr className="border-b border-[var(--border-default)] bg-[var(--bg-table-head)] text-[12px] font-medium text-[var(--text-secondary)]">
                      <th className="px-5 py-3">Operator</th>
                      <th className="px-4 py-3">Role</th>
                      <th className="px-4 py-3">Branch Scope</th>
                      <th className="px-4 py-3">Last Active</th>
                      <th className="px-5 py-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-divider)]">
                    {employees.map((emp) => {
                      const br =
                        emp.branchId === 'ALL'
                          ? null
                          : branches.find((b) => b.id === emp.branchId);
                      return (
                        <tr key={emp.id} className="h-12 hover:bg-[var(--bg-subtle)]">
                          <td className="px-5 py-3">
                            <p className="font-medium text-[var(--text-primary)]">{emp.name}</p>
                            <p className="text-[12px] text-[var(--text-secondary)]">{emp.email}</p>
                          </td>
                          <td className="px-4 py-3 font-medium">{emp.role}</td>
                          <td className="px-4 py-3 text-[13px] text-[var(--text-secondary)]">
                            {br ? `${br.name} (${br.code})` : 'All Branches (HQ)'}
                          </td>
                          <td className="px-4 py-3 text-[12px] text-[var(--text-secondary)]">
                            {formatDateTime(emp.lastActiveAt)}
                          </td>
                          <td className="px-5 py-3">
                            <StatusBadge status={emp.status} />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {section === 'roles' && (
            <div className="space-y-6">
              <section className="rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-card)] p-6 shadow-[var(--shadow-card)]">
                <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">
                  Active Session Role (RBAC Verification)
                </h2>
                <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
                  Switch active operator roles to verify strict role-based UI and ledger permission enforcement.
                </p>

                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {ROLES.map((role) => {
                    const active = session.role === role;
                    return (
                      <button
                        key={role}
                        type="button"
                        onClick={() => switchRole(role)}
                        className={`flex items-start justify-between gap-3 rounded-[8px] border p-3.5 text-left transition-colors ${
                          active
                            ? 'border-[var(--color-primary)] bg-[var(--color-soft-blue)]'
                            : 'border-[var(--border-default)] hover:bg-[var(--bg-subtle)]'
                        }`}
                      >
                        <div>
                          <p className="text-[13.5px] font-semibold text-[var(--text-primary)]">
                            {role}
                          </p>
                          <p className="mt-0.5 text-[12px] text-[var(--text-secondary)]">
                            {ROLE_DESCRIPTIONS[role]}
                          </p>
                        </div>
                        {active && (
                          <span className="inline-flex shrink-0 items-center gap-1 rounded bg-[var(--color-primary)] px-2 py-0.5 text-[11px] font-semibold text-white">
                            <Check className="h-3 w-3" />
                            Active
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </section>

              <section className="overflow-hidden rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-card)] shadow-[var(--shadow-card)]">
                <div className="border-b border-[var(--border-divider)] px-6 py-4">
                  <h2 className="text-[15px] font-semibold text-[var(--text-primary)]">
                    Role-Based Access Control (RBAC) Matrix
                  </h2>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-[12.5px]">
                    <thead>
                      <tr className="border-b border-[var(--border-default)] bg-[var(--bg-table-head)] text-[var(--text-secondary)]">
                        <th className="px-5 py-3 font-medium">Capability / Operation</th>
                        {ROLES.map((r) => (
                          <th key={r} className="px-4 py-3 text-center font-medium">
                            {r}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-divider)]">
                      {PERMISSION_ROWS.map((row) => (
                        <tr key={row.key} className="h-10 hover:bg-[var(--bg-subtle)]">
                          <td className="px-5 py-2 font-medium text-[var(--text-primary)]">
                            {row.label}
                          </td>
                          {ROLES.map((r) => {
                            const allowed = canPerform(r, row.key);
                            return (
                              <td key={r} className="px-4 py-2 text-center">
                                {allowed ? (
                                  <span className="inline-flex h-5 w-5 items-center justify-center rounded bg-[var(--color-success-bg)] text-[var(--color-success)]">
                                    <Check className="h-3.5 w-3.5" strokeWidth={2} />
                                  </span>
                                ) : (
                                  <span className="text-[var(--text-muted)]">—</span>
                                )}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          )}

          {section === 'chit-config' && (
            <form
              onSubmit={handleSaveCompanyOrConfig}
              className="rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-card)] p-6 shadow-[var(--shadow-card)]"
            >
              <h2 className="border-b border-[var(--border-divider)] pb-3 text-[16px] font-semibold text-[var(--text-primary)]">
                Statutory Chit Fund Rules & Defaults
              </h2>
              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-[12px] font-medium text-[var(--text-primary)]">
                    Default Foreman Commission (%)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    disabled={!canManage}
                    value={companyDraft.defaultForemanCommissionPct}
                    onChange={(e) =>
                      setCompanyDraft((p) => ({
                        ...p,
                        defaultForemanCommissionPct: Number(e.target.value) || 5,
                      }))
                    }
                    className={`${inputCls} font-mono tabular-nums`}
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-medium text-[var(--text-primary)]">
                    Default Max Auction Discount (%)
                  </label>
                  <input
                    type="number"
                    disabled={!canManage}
                    value={companyDraft.defaultMaxDiscountPct}
                    onChange={(e) =>
                      setCompanyDraft((p) => ({
                        ...p,
                        defaultMaxDiscountPct: Number(e.target.value) || 30,
                      }))
                    }
                    className={`${inputCls} font-mono tabular-nums`}
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-medium text-[var(--text-primary)]">
                    Late Fee Grace Period (Days)
                  </label>
                  <input
                    type="number"
                    disabled={!canManage}
                    value={companyDraft.lateFeeGraceDays}
                    onChange={(e) =>
                      setCompanyDraft((p) => ({
                        ...p,
                        lateFeeGraceDays: Number(e.target.value) || 5,
                      }))
                    }
                    className={`${inputCls} font-mono tabular-nums`}
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-medium text-[var(--text-primary)]">
                    Overdue Penalty Rate (%)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    disabled={!canManage}
                    value={companyDraft.lateFeePenaltyPct}
                    onChange={(e) =>
                      setCompanyDraft((p) => ({
                        ...p,
                        lateFeePenaltyPct: Number(e.target.value) || 2,
                      }))
                    }
                    className={`${inputCls} font-mono tabular-nums`}
                  />
                </div>
              </div>
              {canManage && (
                <div className="mt-5 flex justify-end">
                  <button
                    type="submit"
                    className="h-10 rounded-[8px] bg-[var(--color-primary)] px-4 text-[13px] font-medium text-white hover:bg-[var(--color-primary-hover)]"
                  >
                    Save Chit Configuration
                  </button>
                </div>
              )}
            </form>
          )}

          {section === 'payment-config' && (
            <form
              onSubmit={handleSaveCompanyOrConfig}
              className="rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-card)] p-6 shadow-[var(--shadow-card)]"
            >
              <h2 className="border-b border-[var(--border-divider)] pb-3 text-[16px] font-semibold text-[var(--text-primary)]">
                Accepted Payment Channels & Settlement Rules
              </h2>
              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {ALL_MODES.map((mode) => {
                  const enabled = companyDraft.enabledModes.includes(mode);
                  return (
                    <label
                      key={mode}
                      className="flex cursor-pointer items-center justify-between rounded-[8px] border border-[var(--border-default)] p-3.5"
                    >
                      <span className="text-[13.5px] font-medium text-[var(--text-primary)]">
                        {mode}
                      </span>
                      <input
                        type="checkbox"
                        disabled={!canManage}
                        checked={enabled}
                        onChange={() => handleToggleMode(mode)}
                        className="h-4 w-4 accent-[var(--color-primary)]"
                      />
                    </label>
                  );
                })}
              </div>
              {canManage && (
                <div className="mt-5 flex justify-end">
                  <button
                    type="submit"
                    className="h-10 rounded-[8px] bg-[var(--color-primary)] px-4 text-[13px] font-medium text-white hover:bg-[var(--color-primary-hover)]"
                  >
                    Save Payment Channels
                  </button>
                </div>
              )}
            </form>
          )}

          {section === 'notifications' && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                updateNotificationPrefs(notifDraft);
              }}
              className="rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-card)] p-6 shadow-[var(--shadow-card)]"
            >
              <h2 className="border-b border-[var(--border-divider)] pb-3 text-[16px] font-semibold text-[var(--text-primary)]">
                Notification & Escalation Preferences
              </h2>
              <div className="mt-4 space-y-3 text-[13.5px]">
                {(
                  [
                    ['inAppPayments', 'Payment & Overdue Alerts'],
                    ['inAppAuctions', 'Auction Schedule & Results'],
                    ['inAppApprovals', 'Approval & Clearing Queue'],
                    ['inAppSystem', 'System & Audit Digests'],
                  ] as const
                ).map(([key, label]) => (
                  <label key={key} className="flex cursor-pointer items-center justify-between py-1">
                    <span className="text-[var(--text-primary)]">{label}</span>
                    <input
                      type="checkbox"
                      checked={notifDraft[key]}
                      onChange={(e) =>
                        setNotifDraft((p) => ({ ...p, [key]: e.target.checked }))
                      }
                      className="h-4 w-4 accent-[var(--color-primary)]"
                    />
                  </label>
                ))}
              </div>
              <div className="mt-5 flex justify-end">
                <button
                  type="submit"
                  className="h-10 rounded-[8px] bg-[var(--color-primary)] px-4 text-[13px] font-medium text-white hover:bg-[var(--color-primary-hover)]"
                >
                  Save Alert Rules
                </button>
              </div>
            </form>
          )}

          {section === 'security' && (
            <div className="space-y-6">
              <form
                onSubmit={handleSaveCompanyOrConfig}
                className="rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-card)] p-6 shadow-[var(--shadow-card)]"
              >
                <h2 className="border-b border-[var(--border-divider)] pb-3 text-[16px] font-semibold text-[var(--text-primary)]">
                  Security & Session Controls
                </h2>
                <div className="mt-4 space-y-4">
                  <label className="flex cursor-pointer items-center justify-between">
                    <div>
                      <p className="text-[13.5px] font-medium text-[var(--text-primary)]">
                        Dual-Control Authorization for Auction Payouts
                      </p>
                      <p className="text-[12px] text-[var(--text-secondary)]">
                        Require explicit approval before releasing prized chit proceeds.
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      disabled={!canManage}
                      checked={companyDraft.require2FAForPayouts}
                      onChange={(e) =>
                        setCompanyDraft((p) => ({
                          ...p,
                          require2FAForPayouts: e.target.checked,
                        }))
                      }
                      className="h-4 w-4 accent-[var(--color-primary)]"
                    />
                  </label>

                  <div>
                    <label className="block text-[12px] font-medium text-[var(--text-primary)]">
                      Idle Session Timeout (Minutes)
                    </label>
                    <input
                      type="number"
                      min={5}
                      max={180}
                      disabled={!canManage}
                      value={companyDraft.sessionTimeoutMinutes}
                      onChange={(e) =>
                        setCompanyDraft((p) => ({
                          ...p,
                          sessionTimeoutMinutes: Number(e.target.value) || 30,
                        }))
                      }
                      className={`${inputCls} max-w-xs font-mono tabular-nums`}
                    />
                  </div>
                </div>
                {canManage && (
                  <div className="mt-5 flex justify-end">
                    <button
                      type="submit"
                      className="h-10 rounded-[8px] bg-[var(--color-primary)] px-4 text-[13px] font-medium text-white hover:bg-[var(--color-primary-hover)]"
                    >
                      Save Security Settings
                    </button>
                  </div>
                )}
              </form>

              <section className="rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-card)] p-6 shadow-[var(--shadow-card)]">
                <h2 className="text-[15px] font-semibold text-[var(--text-primary)]">
                  Appearance & Theme Preference
                </h2>
                <p className="mt-1 text-[12.5px] text-[var(--text-secondary)]">
                  Swiss Enterprise White is the default workspace appearance.
                </p>
                <div className="mt-4 grid grid-cols-2 gap-3 sm:max-w-md">
                  <button
                    type="button"
                    onClick={() => setTheme('light')}
                    className={`flex h-10 items-center justify-center gap-2 rounded-[8px] border px-4 text-[13px] font-medium transition-colors ${
                      theme === 'light'
                        ? 'border-[var(--color-primary)] bg-[var(--color-soft-blue)] text-[var(--color-primary)]'
                        : 'border-[var(--border-default)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'
                    }`}
                  >
                    <Sun className="h-4 w-4" strokeWidth={1.75} />
                    Swiss White
                  </button>
                  <button
                    type="button"
                    onClick={() => setTheme('dark')}
                    className={`flex h-10 items-center justify-center gap-2 rounded-[8px] border px-4 text-[13px] font-medium transition-colors ${
                      theme === 'dark'
                        ? 'border-[var(--color-primary)] bg-[var(--color-soft-blue)] text-[var(--color-primary)]'
                        : 'border-[var(--border-default)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'
                    }`}
                  >
                    <Moon className="h-4 w-4" strokeWidth={1.75} />
                    Slate Dark
                  </button>
                </div>
              </section>
            </div>
          )}

          {section === 'backup' && (
            <div className="rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-card)] p-6 shadow-[var(--shadow-card)]">
              <h2 className="border-b border-[var(--border-divider)] pb-3 text-[16px] font-semibold text-[var(--text-primary)]">
                Backup & Ledger Restore
              </h2>
              <p className="mt-3 text-[13px] leading-relaxed text-[var(--text-secondary)]">
                Export an immutable JSON snapshot of your entire subscriber directory, chit pools, payment receipts, auctions, and audit chain, or restore the baseline operational dataset.
              </p>

              <div className="mt-5 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={handleDownloadSnapshot}
                  className="inline-flex h-10 items-center gap-2 rounded-[8px] bg-[var(--color-primary)] px-4 text-[13px] font-medium text-white hover:bg-[var(--color-primary-hover)]"
                >
                  <Download className="h-4 w-4" strokeWidth={1.75} />
                  Download Ledger Snapshot (.json)
                </button>

                <button
                  type="button"
                  disabled={!canManage}
                  onClick={() => setConfirmReset(true)}
                  className="inline-flex h-10 items-center gap-2 rounded-[8px] border border-[var(--border-default)] bg-[var(--color-danger-bg)] px-4 text-[13px] font-medium text-[var(--color-danger)] hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <RotateCcw className="h-4 w-4" strokeWidth={1.75} />
                  Restore Baseline Dataset
                </button>
              </div>
            </div>
          )}

          {section === 'audit' && (
            <div className="rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-card)] p-6 shadow-[var(--shadow-card)]">
              <div className="flex items-center justify-between border-b border-[var(--border-divider)] pb-3">
                <div>
                  <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">
                    Immutable Audit Trail ({auditLogs.length} entries)
                  </h2>
                  <p className="text-[12.5px] text-[var(--text-secondary)]">
                    Latest chain hash: <span className="font-mono">{auditLogs[auditLogs.length - 1]?.hash}</span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('audit-ledger')}
                  className="h-9 rounded-[8px] bg-[var(--color-primary)] px-3.5 text-[12.5px] font-medium text-white hover:bg-[var(--color-primary-hover)]"
                >
                  Open Full Audit Ledger
                </button>
              </div>

              <div className="mt-4 divide-y divide-[var(--border-divider)]">
                {[...auditLogs]
                  .reverse()
                  .slice(0, 6)
                  .map((entry) => (
                    <div key={entry.id} className="flex items-start justify-between gap-3 py-3 text-[12.5px]">
                      <div>
                        <p className="font-medium text-[var(--text-primary)]">{entry.summary}</p>
                        <p className="mt-0.5 text-[11.5px] text-[var(--text-secondary)]">
                          #{entry.seq} · {entry.actorName} ({entry.actorRole}) ·{' '}
                          {formatDateTime(entry.timestamp)}
                        </p>
                      </div>
                      <span className="font-mono text-[11px] text-[var(--text-muted)]">
                        {entry.hash}
                      </span>
                    </div>
                  ))}
              </div>
            </div>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={confirmReset}
        title="Restore Baseline Workspace Data?"
        description="This will replace your current local ledger entries, customers, and preferences with the initial baseline records."
        confirmLabel="Restore Baseline"
        tone="danger"
        onCancel={() => setConfirmReset(false)}
        onConfirm={() => {
          resetWorkspaceData();
          setConfirmReset(false);
        }}
      />
    </div>
  );
};
