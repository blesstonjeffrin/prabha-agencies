import React, { useState } from 'react';
import {
  BarChart3,
  Bell,
  BookOpen,
  Building2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  FileText,
  FolderLock,
  Gavel,
  Landmark,
  Layers,
  LayoutDashboard,
  LogOut,
  ReceiptIndianRupee,
  Settings,
  ShieldCheck,
  UserCheck,
  UserCog,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { NavRoute } from '../../types/chitfund';

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

interface NavItem {
  route: NavRoute;
  label: string;
  Icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  badge?: number;
}

interface NavGroup {
  id: string;
  title: string;
  items: NavItem[];
}

export const Sidebar: React.FC<SidebarProps> = ({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}) => {
  const { activeRoute, navigate, approvals, notifications, session } = useApp();

  const [openSections, setOpenSections] = useState<Record<string, boolean>>({
    overview: true,
    management: true,
    operations: true,
    finance: true,
    administration: true,
  });

  const pendingApprovalsCount = approvals.filter((a) => a.status === 'Pending').length;
  const unreadNotificationsCount = notifications.filter((n) => !n.read).length;

  const navGroups: NavGroup[] = [
    {
      id: 'overview',
      title: 'Overview',
      items: [{ route: 'dashboard', label: 'Dashboard', Icon: LayoutDashboard }],
    },
    {
      id: 'management',
      title: 'Management',
      items: [
        { route: 'customers', label: 'Customers', Icon: Users },
        { route: 'chit-groups', label: 'Chit Groups', Icon: Layers },
        { route: 'auctions', label: 'Auctions', Icon: Gavel },
        { route: 'collections', label: 'Collections', Icon: ReceiptIndianRupee },
        { route: 'payments', label: 'Payments', Icon: CreditCard, badge: pendingApprovalsCount },
      ],
    },
    {
      id: 'operations',
      title: 'Operations',
      items: [
        { route: 'agents', label: 'Agents', Icon: UserCheck },
        { route: 'branches', label: 'Branches', Icon: Building2 },
        { route: 'employees', label: 'Employees', Icon: UserCog },
        { route: 'documents', label: 'Documents', Icon: FolderLock },
      ],
    },
    {
      id: 'finance',
      title: 'Finance',
      items: [
        { route: 'accounting', label: 'Accounting', Icon: BookOpen },
        { route: 'expenses', label: 'Expenses', Icon: Wallet },
        { route: 'reports', label: 'Financial Reports', Icon: BarChart3 },
      ],
    },
    {
      id: 'administration',
      title: 'Administration',
      items: [
        { route: 'notifications', label: 'Notifications', Icon: Bell, badge: unreadNotificationsCount },
        { route: 'audit-ledger', label: 'Audit Logs', Icon: FileText },
        { route: 'settings', label: 'Settings', Icon: Settings },
      ],
    },
  ];

  const isRouteActive = (route: NavRoute) => {
    if (route === 'customers' && activeRoute === 'customer-360') return true;
    if (route === 'payments' && activeRoute === 'approvals') return true;
    return activeRoute === route;
  };

  const toggleSection = (id: string) => {
    setOpenSections((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleSelect = (route: NavRoute) => {
    navigate(route, { agentId: undefined, branchId: undefined });
    onCloseMobile();
  };

  const renderSidebarBody = (isMobile = false) => {
    const isCollapsed = collapsed && !isMobile;

    return (
      <div className="flex h-full flex-col bg-[var(--bg-sidebar)] text-[var(--text-primary)]">
        {/* Brand Header */}
        <div
          className={`flex h-[68px] shrink-0 items-center border-b border-[var(--border-default)] ${
            isCollapsed ? 'justify-center px-2' : 'justify-between px-4'
          }`}
        >
          <button
            type="button"
            onClick={() => handleSelect('dashboard')}
            className="flex min-w-0 items-center gap-2.5 text-left"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[9px] bg-[var(--color-primary)] text-white shadow-xs">
              <Landmark className="h-[18px] w-[18px]" strokeWidth={1.8} />
            </div>
            {!isCollapsed && (
              <div className="min-w-0">
                <p className="truncate text-[15px] font-semibold tracking-tight text-[var(--text-heading)]">
                  ChitFund Pro
                </p>
                <p className="truncate text-[11px] font-medium text-[var(--text-secondary)]">
                  Enterprise Chit Suite
                </p>
              </div>
            )}
          </button>

          {isMobile ? (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close navigation menu"
              className="rounded-[7px] p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
            >
              <X className="h-4 w-4" strokeWidth={1.75} />
            </button>
          ) : (
            !isCollapsed && (
              <button
                type="button"
                onClick={onToggleCollapse}
                aria-label="Collapse sidebar"
                title="Collapse sidebar"
                className="rounded-[7px] p-1.5 text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
              >
                <ChevronLeft className="h-4 w-4" strokeWidth={1.75} />
              </button>
            )
          )}
        </div>

        {isCollapsed && !isMobile && (
          <div className="flex justify-center border-b border-[var(--border-divider)] py-2">
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label="Expand sidebar"
              title="Expand sidebar"
              className="rounded-[7px] p-1.5 text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
            >
              <ChevronRight className="h-4 w-4" strokeWidth={1.75} />
            </button>
          </div>
        )}

        {/* Navigation Groups */}
        <nav className="flex-1 space-y-3.5 overflow-y-auto px-3 py-4" aria-label="Primary Navigation">
          {navGroups.map((group) => {
            const isOpen = openSections[group.id] ?? true;
            return (
              <div key={group.id}>
                {!isCollapsed && (
                  <button
                    type="button"
                    onClick={() => toggleSection(group.id)}
                    className="mb-1 flex w-full items-center justify-between px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--text-muted)] hover:text-[var(--text-secondary)]"
                  >
                    <span>{group.title}</span>
                    <ChevronDown
                      className={`h-3 w-3 transition-transform duration-150 ${isOpen ? '' : '-rotate-90'}`}
                      strokeWidth={1.75}
                    />
                  </button>
                )}

                {(isCollapsed || isOpen) && (
                  <ul className="space-y-0.5">
                    {group.items.map(({ route, label, Icon, badge }) => {
                      const active = isRouteActive(route);
                      return (
                        <li key={route}>
                          <button
                            type="button"
                            onClick={() => handleSelect(route)}
                            title={isCollapsed ? label : undefined}
                            aria-current={active ? 'page' : undefined}
                            className={`group flex w-full shrink-0 items-center whitespace-nowrap rounded-[8px] text-[13.5px] transition-colors ${
                              isCollapsed ? 'justify-center px-2 py-2.5' : 'justify-between px-3 py-2'
                            } ${
                              active
                                ? 'bg-[var(--color-soft-blue)] font-semibold text-[var(--color-primary)]'
                                : 'font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-heading)]'
                            }`}
                          >
                            <span className="flex min-w-0 items-center gap-2.5">
                              <Icon
                                className={`h-[18px] w-[18px] shrink-0 ${
                                  active
                                    ? 'text-[var(--color-primary)]'
                                    : 'text-[var(--text-muted)] group-hover:text-[var(--text-heading)]'
                                }`}
                                strokeWidth={1.75}
                              />
                              {!isCollapsed && <span className="truncate">{label}</span>}
                            </span>

                            {!isCollapsed && typeof badge === 'number' && badge > 0 && (
                              <span
                                className={`ml-2 inline-flex min-w-[20px] items-center justify-center rounded-md px-1.5 py-0.5 text-[11px] font-semibold tabular-nums ${
                                  active
                                    ? 'bg-[var(--color-primary)] text-white'
                                    : 'border border-[var(--border-default)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
                                }`}
                              >
                                {badge}
                              </span>
                            )}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            );
          })}
        </nav>

        {/* Bottom Profile & Session Footer */}
        <div className="shrink-0 border-t border-[var(--border-default)] p-3">
          {isCollapsed ? (
            <button
              type="button"
              onClick={() => handleSelect('settings')}
              title={`${session.name} (${session.role}) — Account & Role Settings`}
              className="mx-auto flex h-9 w-9 items-center justify-center rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-subtle)] text-[12px] font-semibold text-[var(--text-heading)] hover:border-[var(--color-primary)]"
            >
              {session.name
                .split(' ')
                .map((n) => n[0])
                .slice(0, 2)
                .join('')}
            </button>
          ) : (
            <div className="space-y-2">
              <div className="flex items-center gap-2.5 rounded-[8px] border border-[var(--border-divider)] bg-[var(--bg-subtle)] p-2.5">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[7px] bg-[#172B4D] text-[12px] font-semibold text-white">
                  {session.name
                    .split(' ')
                    .map((n) => n[0])
                    .slice(0, 2)
                    .join('')}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-semibold text-[var(--text-heading)]">
                    {session.name}
                  </p>
                  <p className="flex items-center gap-1 truncate text-[11px] text-[var(--text-secondary)]">
                    <ShieldCheck className="h-3 w-3 shrink-0 text-[var(--color-primary)]" strokeWidth={1.75} />
                    <span className="truncate">{session.role}</span>
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 px-1">
                <span className="truncate text-[11px] text-[var(--text-muted)]">
                  Ledger Synced
                </span>
                <button
                  type="button"
                  onClick={() => handleSelect('settings')}
                  title="Manage operator session & RBAC"
                  className="inline-flex items-center gap-1 whitespace-nowrap rounded px-1.5 py-0.5 text-[11px] font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-hover)] hover:text-[var(--color-primary)]"
                >
                  <LogOut className="h-3 w-3" strokeWidth={1.75} />
                  <span>Session</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <>
      <aside
        className={`hidden shrink-0 border-r border-[var(--border-default)] transition-all duration-200 lg:block ${
          collapsed ? 'w-[76px]' : 'w-[248px]'
        }`}
      >
        <div className="sticky top-0 h-screen">{renderSidebarBody(false)}</div>
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#172B4D]/40 backdrop-blur-[1px]"
            onClick={onCloseMobile}
          />
          <aside className="relative z-50 w-[264px] max-w-[82vw] border-r border-[var(--border-default)] bg-[var(--bg-sidebar)] shadow-[var(--shadow-popover)]">
            {renderSidebarBody(true)}
          </aside>
        </div>
      )}
    </>
  );
};
