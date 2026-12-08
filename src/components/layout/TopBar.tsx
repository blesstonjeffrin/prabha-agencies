import React, { useEffect, useRef, useState } from 'react';
import {
  Bell,
  Calendar,
  Check,
  ChevronDown,
  ChevronRight,
  CreditCard,
  HelpCircle,
  Layers,
  Menu,
  Moon,
  Plus,
  Search,
  Settings,
  Shield,
  Sun,
  UserPlus,
  Wallet,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { NavRoute, UserRole } from '../../types/chitfund';

interface TopBarProps {
  onOpenMobileMenu: () => void;
  onOpenSearch: () => void;
  onQuickAction: (action: 'payment' | 'customer' | 'group' | 'expense') => void;
}

const ROUTE_TITLES: Record<NavRoute, { group: string; label: string }> = {
  dashboard: { group: 'Overview', label: 'Dashboard' },
  customers: { group: 'Management', label: 'Customers' },
  'customer-360': { group: 'Customers', label: 'Customer 360° Profile' },
  'chit-groups': { group: 'Management', label: 'Chit Groups' },
  auctions: { group: 'Management', label: 'Auctions' },
  collections: { group: 'Management', label: 'Collections' },
  payments: { group: 'Management', label: 'Payments' },
  approvals: { group: 'Management', label: 'Pending Approvals' },
  agents: { group: 'Operations', label: 'Agents' },
  branches: { group: 'Operations', label: 'Branches' },
  employees: { group: 'Operations', label: 'Employees' },
  documents: { group: 'Operations', label: 'Documents' },
  accounting: { group: 'Finance', label: 'Accounting' },
  expenses: { group: 'Finance', label: 'Expenses' },
  reports: { group: 'Finance', label: 'Financial Reports' },
  notifications: { group: 'Administration', label: 'Notifications' },
  'audit-ledger': { group: 'Administration', label: 'Audit Logs' },
  settings: { group: 'Administration', label: 'Settings' },
};

const ROLES: UserRole[] = ['Super Admin', 'Branch Manager', 'Collection Agent', 'Auditor'];

export const TopBar: React.FC<TopBarProps> = ({
  onOpenMobileMenu,
  onOpenSearch,
  onQuickAction,
}) => {
  const {
    activeRoute,
    navigate,
    notifications,
    session,
    switchRole,
    theme,
    toggleTheme,
    can,
    customers,
    selectedCustomerId,
    agents,
    selectedAgentId,
    selectedBranchId,
    branches,
  } = useApp();

  const [quickMenuOpen, setQuickMenuOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [helpMenuOpen, setHelpMenuOpen] = useState(false);

  const quickRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);
  const helpRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (quickRef.current && !quickRef.current.contains(e.target as Node)) setQuickMenuOpen(false);
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) setProfileMenuOpen(false);
      if (helpRef.current && !helpRef.current.contains(e.target as Node)) setHelpMenuOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  const unreadCount = notifications.filter((n) => !n.read).length;
  const routeInfo = ROUTE_TITLES[activeRoute];
  const activeCustomer =
    activeRoute === 'customer-360' && selectedCustomerId
      ? customers.find((c) => c.id === selectedCustomerId)
      : undefined;
  const activeAgent =
    activeRoute === 'agents' && selectedAgentId
      ? agents.find((a) => a.id === selectedAgentId)
      : undefined;
  const activeBranch =
    activeRoute === 'branches' && selectedBranchId
      ? branches.find((b) => b.id === selectedBranchId)
      : undefined;

  const canAnyQuickAction =
    can('payment:record') || can('customer:create') || can('group:create') || can('accounting:manage');

  const todayDisplay = new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date());

  return (
    <header className="sticky top-0 z-30 flex h-[68px] items-center justify-between gap-4 border-b border-[var(--border-default)] bg-[var(--bg-card)] px-4 sm:px-7">
      {/* Left: Mobile toggle + Breadcrumbs */}
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="rounded-[7px] border border-[var(--border-default)] p-2 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] lg:hidden"
        >
          <Menu className="h-4 w-4" strokeWidth={1.75} />
        </button>

        <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5 text-[13px]">
          <button
            type="button"
            onClick={() => navigate('dashboard')}
            className="hidden whitespace-nowrap font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--text-heading)] sm:inline"
          >
            ChitFund Pro
          </button>
          <ChevronRight className="hidden h-3.5 w-3.5 shrink-0 text-[var(--text-muted)] sm:inline" strokeWidth={1.75} />

          {activeRoute === 'customer-360' ? (
            <>
              <button
                type="button"
                onClick={() => navigate('customers')}
                className="whitespace-nowrap font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--text-heading)]"
              >
                Customers
              </button>
              <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" strokeWidth={1.75} />
              <span className="truncate font-semibold text-[var(--text-heading)]">
                {activeCustomer ? activeCustomer.fullName : routeInfo.label}
              </span>
            </>
          ) : activeAgent ? (
            <>
              <button
                type="button"
                onClick={() => navigate('agents', { agentId: undefined })}
                className="whitespace-nowrap font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--text-heading)]"
              >
                Agents
              </button>
              <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" strokeWidth={1.75} />
              <span className="truncate font-semibold text-[var(--text-heading)]">{activeAgent.name}</span>
            </>
          ) : activeBranch ? (
            <>
              <button
                type="button"
                onClick={() => navigate('branches', { branchId: undefined })}
                className="whitespace-nowrap font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--text-heading)]"
              >
                Branches
              </button>
              <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" strokeWidth={1.75} />
              <span className="truncate font-semibold text-[var(--text-heading)]">{activeBranch.name}</span>
            </>
          ) : (
            <>
              <span className="hidden whitespace-nowrap font-medium text-[var(--text-secondary)] md:inline">
                {routeInfo.group}
              </span>
              <ChevronRight className="hidden h-3.5 w-3.5 shrink-0 text-[var(--text-muted)] md:inline" strokeWidth={1.75} />
              <span className="truncate font-semibold text-[var(--text-heading)]">
                {routeInfo.label}
              </span>
            </>
          )}
        </nav>
      </div>

      {/* Center: Global Search */}
      <div className="hidden flex-1 justify-center md:flex">
        <button
          type="button"
          onClick={onOpenSearch}
          className="flex h-[38px] w-full max-w-[360px] items-center gap-2.5 rounded-[7px] border border-[var(--border-default)] bg-[var(--bg-subtle)] px-3 text-[13px] text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text-heading)]"
        >
          <Search className="h-4 w-4 shrink-0 text-[var(--text-muted)]" strokeWidth={1.75} />
          <span className="flex-1 truncate text-left">Search customers, groups, receipts...</span>
          <kbd className="rounded border border-[var(--border-default)] bg-[var(--bg-card)] px-1.5 py-0.5 font-mono text-[11px] font-medium text-[var(--text-muted)]">
            Ctrl K
          </kbd>
        </button>
      </div>

      {/* Right: Quick Action, Date, Notifications, Help, Theme, Profile */}
      <div className="flex shrink-0 items-center gap-2">
        <button
          type="button"
          onClick={onOpenSearch}
          aria-label="Search"
          className="flex h-[38px] w-[38px] items-center justify-center rounded-[7px] border border-[var(--border-default)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] md:hidden"
        >
          <Search className="h-4 w-4" strokeWidth={1.75} />
        </button>

        {canAnyQuickAction && (
          <div className="relative" ref={quickRef}>
            <button
              type="button"
              onClick={() => setQuickMenuOpen((v) => !v)}
              className="inline-flex h-[38px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[7px] bg-[var(--color-primary)] px-3 text-[13px] font-medium text-white transition-colors hover:bg-[var(--color-primary-hover)]"
            >
              <Plus className="h-4 w-4" strokeWidth={2} />
              <span className="hidden sm:inline">Quick Action</span>
              <ChevronDown className="h-3.5 w-3.5 opacity-80" strokeWidth={1.75} />
            </button>

            {quickMenuOpen && (
              <div className="absolute right-0 mt-2 w-56 rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-card)] p-1.5 shadow-[var(--shadow-popover)]">
                {can('payment:record') && (
                  <button
                    type="button"
                    onClick={() => {
                      setQuickMenuOpen(false);
                      onQuickAction('payment');
                    }}
                    className="flex w-full items-center gap-2.5 rounded-[7px] px-3 py-2 text-left text-[13px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                  >
                    <CreditCard className="h-4 w-4 text-[var(--color-primary)]" strokeWidth={1.75} />
                    <span>Record Payment</span>
                  </button>
                )}
                {can('customer:create') && (
                  <button
                    type="button"
                    onClick={() => {
                      setQuickMenuOpen(false);
                      onQuickAction('customer');
                    }}
                    className="flex w-full items-center gap-2.5 rounded-[7px] px-3 py-2 text-left text-[13px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                  >
                    <UserPlus className="h-4 w-4 text-[var(--color-primary)]" strokeWidth={1.75} />
                    <span>Add Customer</span>
                  </button>
                )}
                {can('group:create') && (
                  <button
                    type="button"
                    onClick={() => {
                      setQuickMenuOpen(false);
                      onQuickAction('group');
                    }}
                    className="flex w-full items-center gap-2.5 rounded-[7px] px-3 py-2 text-left text-[13px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                  >
                    <Layers className="h-4 w-4 text-[var(--color-primary)]" strokeWidth={1.75} />
                    <span>Create Chit Group</span>
                  </button>
                )}
                {can('accounting:manage') && (
                  <button
                    type="button"
                    onClick={() => {
                      setQuickMenuOpen(false);
                      onQuickAction('expense');
                    }}
                    className="flex w-full items-center gap-2.5 rounded-[7px] px-3 py-2 text-left text-[13px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                  >
                    <Wallet className="h-4 w-4 text-[var(--color-primary)]" strokeWidth={1.75} />
                    <span>Record Expense</span>
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {/* Current Date Display */}
        <div
          className="hidden h-[38px] items-center gap-1.5 rounded-[7px] border border-[var(--border-default)] bg-[var(--bg-subtle)] px-2.5 text-[12px] font-medium text-[var(--text-secondary)] tabular-nums xl:flex"
          title="Operational ledger date"
        >
          <Calendar className="h-3.5 w-3.5 text-[var(--text-muted)]" strokeWidth={1.75} />
          <span>{todayDisplay}</span>
        </div>

        {/* Notifications */}
        <button
          type="button"
          onClick={() => navigate('notifications')}
          aria-label={`Notifications (${unreadCount} unread)`}
          title="Notifications"
          className="relative flex h-[38px] w-[38px] items-center justify-center rounded-[7px] border border-[var(--border-default)] bg-[var(--bg-card)] text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-hover)] hover:text-[var(--text-heading)]"
        >
          <Bell className="h-4 w-4" strokeWidth={1.75} />
          {unreadCount > 0 && (
            <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[var(--color-danger)] px-1 text-[10px] font-semibold text-white tabular-nums">
              {unreadCount}
            </span>
          )}
        </button>

        {/* Help & Shortcuts */}
        <div className="relative" ref={helpRef}>
          <button
            type="button"
            onClick={() => setHelpMenuOpen((v) => !v)}
            aria-label="Help and shortcuts"
            title="Help & Shortcuts"
            className="hidden h-[38px] w-[38px] items-center justify-center rounded-[7px] border border-[var(--border-default)] bg-[var(--bg-card)] text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-hover)] hover:text-[var(--text-heading)] sm:flex"
          >
            <HelpCircle className="h-4 w-4" strokeWidth={1.75} />
          </button>
          {helpMenuOpen && (
            <div className="absolute right-0 mt-2 w-72 rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-card)] p-3.5 shadow-[var(--shadow-popover)]">
              <p className="text-[13px] font-semibold text-[var(--text-heading)]">
                ChitFund Pro Reference
              </p>
              <p className="mt-1 text-[12px] text-[var(--text-secondary)]">
                All posted collections, reversals, and auction prizes write immutable hash-chained audit records.
              </p>
              <div className="mt-3 space-y-1.5 border-t border-[var(--border-divider)] pt-2.5 text-[12px]">
                <div className="flex items-center justify-between">
                  <span className="text-[var(--text-secondary)]">Global Search</span>
                  <kbd className="rounded border border-[var(--border-default)] bg-[var(--bg-subtle)] px-1.5 py-0.5 font-mono text-[11px]">
                    Ctrl + K
                  </kbd>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[var(--text-secondary)]">Close Dialogs</span>
                  <kbd className="rounded border border-[var(--border-default)] bg-[var(--bg-subtle)] px-1.5 py-0.5 font-mono text-[11px]">
                    Esc
                  </kbd>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setHelpMenuOpen(false);
                  navigate('audit-ledger');
                }}
                className="mt-3 w-full rounded-[7px] border border-[var(--border-default)] bg-[var(--bg-subtle)] py-1.5 text-[12px] font-medium text-[var(--color-primary)] hover:bg-[var(--color-soft-blue)]"
              >
                Inspect Audit Logs
              </button>
            </div>
          )}
        </div>

        {/* Theme Toggle */}
        <button
          type="button"
          onClick={toggleTheme}
          aria-label="Toggle color theme"
          title={theme === 'light' ? 'Switch to Dark Mode' : 'Switch to Light Mode'}
          className="flex h-[38px] w-[38px] items-center justify-center rounded-[7px] border border-[var(--border-default)] bg-[var(--bg-card)] text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-hover)] hover:text-[var(--text-heading)]"
        >
          {theme === 'light' ? (
            <Moon className="h-4 w-4" strokeWidth={1.75} />
          ) : (
            <Sun className="h-4 w-4" strokeWidth={1.75} />
          )}
        </button>

        {/* User Profile & Role Switcher Dropdown */}
        <div className="relative" ref={profileRef}>
          <button
            type="button"
            onClick={() => setProfileMenuOpen((v) => !v)}
            className="flex h-[38px] items-center gap-2 rounded-[7px] border border-[var(--border-default)] bg-[var(--bg-card)] px-2 text-left transition-colors hover:bg-[var(--bg-hover)]"
          >
            <div className="flex h-6 w-6 items-center justify-center rounded-[6px] bg-[#172B4D] text-[11px] font-semibold text-white">
              {session.name
                .split(' ')
                .map((n) => n[0])
                .slice(0, 2)
                .join('')}
            </div>
            <div className="hidden text-left sm:block">
              <p className="max-w-[110px] truncate text-[12px] font-semibold leading-tight text-[var(--text-heading)]">
                {session.name}
              </p>
              <p className="text-[11px] leading-tight text-[var(--text-secondary)]">{session.role}</p>
            </div>
            <ChevronDown className="h-3.5 w-3.5 text-[var(--text-muted)]" strokeWidth={1.75} />
          </button>

          {profileMenuOpen && (
            <div className="absolute right-0 mt-2 w-64 rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-card)] p-2 shadow-[var(--shadow-popover)]">
              <div className="border-b border-[var(--border-divider)] px-2.5 py-2">
                <p className="text-[13px] font-semibold text-[var(--text-heading)]">{session.name}</p>
                <p className="text-[12px] text-[var(--text-secondary)]">{session.email}</p>
              </div>

              <div className="px-2.5 pt-2 pb-1">
                <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--text-muted)]">
                  <Shield className="h-3 w-3" strokeWidth={1.75} />
                  Switch Role Perspective
                </p>
              </div>
              <div className="space-y-0.5">
                {ROLES.map((r) => {
                  const active = session.role === r;
                  return (
                    <button
                      key={r}
                      type="button"
                      onClick={() => {
                        switchRole(r, branches[0]?.id ?? 'ALL');
                        setProfileMenuOpen(false);
                      }}
                      className={`flex w-full items-center justify-between rounded-[7px] px-2.5 py-1.5 text-[13px] transition-colors ${
                        active
                          ? 'bg-[var(--color-soft-blue)] font-semibold text-[var(--color-primary)]'
                          : 'text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
                      }`}
                    >
                      <span>{r}</span>
                      {active && <Check className="h-3.5 w-3.5" strokeWidth={2} />}
                    </button>
                  );
                })}
              </div>

              <div className="mt-2 border-t border-[var(--border-divider)] pt-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setProfileMenuOpen(false);
                    navigate('settings');
                  }}
                  className="flex w-full items-center gap-2 rounded-[7px] px-2.5 py-1.5 text-[13px] text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                >
                  <Settings className="h-3.5 w-3.5 text-[var(--text-muted)]" strokeWidth={1.75} />
                  <span>Workspace & Security Settings</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
