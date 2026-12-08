import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  DEFAULT_NOTIFICATION_PREFERENCES,
  DEFAULT_PLATFORM_SETTINGS,
  DEFAULT_USER_SESSION,
  INITIAL_AGENTS,
  INITIAL_APPROVALS,
  INITIAL_AUCTIONS,
  INITIAL_AUDIT_LOGS,
  INITIAL_BRANCHES,
  INITIAL_CUSTOMERS,
  INITIAL_EMPLOYEES,
  INITIAL_EXPENSES,
  INITIAL_GROUPS,
  INITIAL_MEMBERSHIPS,
  INITIAL_NOTIFICATIONS,
  INITIAL_TRANSACTIONS,
} from '../data/seedData';
import {
  Agent,
  AppNotification,
  ApprovalRequest,
  AuctionRecord,
  AuditLogEntry,
  Branch,
  ChitGroup,
  ChitMembership,
  Customer,
  CustomerDocument,
  EmployeeAccount,
  ExpenseEntry,
  NavRoute,
  NotificationPreferences,
  PaymentMode,
  PlatformSettings,
  ThemeMode,
  ToastMessage,
  Transaction,
  UserRole,
  UserSession,
} from '../types/chitfund';
import { computeRecordChecksum } from '../utils/formatters';
import { canPerform, Permission } from '../utils/permissions';

const STORAGE_KEY = 'arthachit_platform_state_v2';
const THEME_KEY = 'arthachit_theme_v1';

interface PersistedState {
  session: UserSession;
  branches: Branch[];
  agents: Agent[];
  employees: EmployeeAccount[];
  groups: ChitGroup[];
  customers: Customer[];
  memberships: ChitMembership[];
  transactions: Transaction[];
  auctions: AuctionRecord[];
  approvals: ApprovalRequest[];
  expenses: ExpenseEntry[];
  auditLogs: AuditLogEntry[];
  notifications: AppNotification[];
  notificationPrefs: NotificationPreferences;
  platformSettings: PlatformSettings;
}

function getDefaultState(): PersistedState {
  return {
    session: DEFAULT_USER_SESSION,
    branches: INITIAL_BRANCHES,
    agents: INITIAL_AGENTS,
    employees: INITIAL_EMPLOYEES,
    groups: INITIAL_GROUPS,
    customers: INITIAL_CUSTOMERS,
    memberships: INITIAL_MEMBERSHIPS,
    transactions: INITIAL_TRANSACTIONS,
    auctions: INITIAL_AUCTIONS,
    approvals: INITIAL_APPROVALS,
    expenses: INITIAL_EXPENSES,
    auditLogs: INITIAL_AUDIT_LOGS,
    notifications: INITIAL_NOTIFICATIONS,
    notificationPrefs: DEFAULT_NOTIFICATION_PREFERENCES,
    platformSettings: DEFAULT_PLATFORM_SETTINGS,
  };
}

function loadInitialState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem('arthachit_platform_state_v1');
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      if (parsed && Array.isArray(parsed.customers) && Array.isArray(parsed.groups)) {
        const def = getDefaultState();
        return {
          ...def,
          ...parsed,
          agents: parsed.agents ?? def.agents,
          employees: parsed.employees ?? def.employees,
          expenses: parsed.expenses ?? def.expenses,
          platformSettings: parsed.platformSettings ?? def.platformSettings,
        };
      }
    }
  } catch {
    // Fallback to initial dataset
  }
  return getDefaultState();
}

function loadInitialTheme(): ThemeMode {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // ignore
  }
  return 'light';
}

interface AppContextValue extends PersistedState {
  theme: ThemeMode;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  activeRoute: NavRoute;
  selectedCustomerId: string | null;
  selectedGroupId: string | null;
  selectedAgentId: string | null;
  selectedBranchId: string | null;
  navigate: (
    route: NavRoute,
    opts?: { customerId?: string; groupId?: string; agentId?: string; branchId?: string }
  ) => void;
  isLoadingView: boolean;
  triggerViewSkeleton: () => void;
  toasts: ToastMessage[];
  addToast: (type: ToastMessage['type'], title: string, description?: string) => void;
  dismissToast: (id: string) => void;
  can: (permission: Permission) => boolean;
  switchRole: (role: UserRole, assignedBranchId?: string | 'ALL') => void;
  addCustomer: (input: Omit<Customer, 'id' | 'customerCode' | 'joinedAt' | 'documents' | 'status'>) => Customer | null;
  updateCustomer: (id: string, patch: Partial<Customer>) => boolean;
  addCustomerDocument: (customerId: string, doc: Omit<CustomerDocument, 'id' | 'uploadedAt' | 'status'>) => boolean;
  verifyCustomerDocument: (customerId: string, docId: string, status: CustomerDocument['status']) => boolean;
  bulkUpdateCustomerStatus: (customerIds: string[], status: Customer['status']) => boolean;
  sendBulkPaymentReminders: (customerIds: string[]) => boolean;
  createChitGroup: (input: Omit<ChitGroup, 'id' | 'groupCode' | 'monthlyInstallment' | 'currentInstallment' | 'status' | 'endDate'>) => ChitGroup | null;
  updateChitGroup: (id: string, patch: Partial<ChitGroup>) => boolean;
  enrollMemberInGroup: (customerId: string, groupId: string) => ChitMembership | null;
  removeMemberFromGroup: (membershipId: string) => boolean;
  recordPayment: (input: {
    customerId: string;
    groupId: string;
    membershipId: string;
    installmentNumber: number;
    grossAmount: number;
    dividendAdjusted: number;
    lateFee: number;
    paymentMode: PaymentMode;
    referenceNo: string;
    date: string;
    collectorAgentId?: string;
    remarks?: string;
  }) => Transaction | null;
  requestTransactionCorrection: (input: {
    transactionId: string;
    correctionType: 'Reversal' | 'Adjustment';
    adjustmentAmount?: number;
    reason: string;
  }) => boolean;
  scheduleAuction: (input: { groupId: string; installmentNumber: number; scheduledDate: string }) => AuctionRecord | null;
  logAuctionBid: (input: { auctionId: string; membershipId: string; bidDiscountAmount: number }) => boolean;
  conductAuction: (input: { auctionId: string; winnerMembershipId: string; bidDiscountAmount: number }) => boolean;
  processApproval: (approvalId: string, decision: 'Approved' | 'Rejected', notes: string) => boolean;
  addBranch: (input: Omit<Branch, 'id' | 'openedAt' | 'status' | 'monthlyExpenses' | 'employeeCount'>) => Branch | null;
  addAgent: (input: Omit<Agent, 'id' | 'agentCode' | 'joinedAt' | 'status'>) => Agent | null;
  addEmployee: (input: Omit<EmployeeAccount, 'id' | 'lastActiveAt' | 'status'>) => EmployeeAccount | null;
  toggleEmployeeStatus: (employeeId: string) => boolean;
  recordExpense: (input: Omit<ExpenseEntry, 'id' | 'voucherNo' | 'recordedBy'>) => ExpenseEntry | null;
  updatePlatformSettings: (patch: Partial<PlatformSettings>) => boolean;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  updateNotificationPrefs: (prefs: NotificationPreferences) => void;
  logExportAudit: (summary: string, entityType?: AuditLogEntry['entityType']) => void;
  resetWorkspaceData: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<PersistedState>(loadInitialState);
  const [theme, setThemeState] = useState<ThemeMode>(loadInitialTheme);
  const [activeRoute, setActiveRoute] = useState<NavRoute>('dashboard');
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
  const [selectedAgentId, setSelectedAgentId] = useState<string | null>(null);
  const [selectedBranchId, setSelectedBranchId] = useState<string | null>(null);
  const [isLoadingView, setIsLoadingView] = useState<boolean>(true);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      // ignore
    }
  }, [theme]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore
    }
  }, [state]);

  useEffect(() => {
    const t = window.setTimeout(() => setIsLoadingView(false), 240);
    return () => window.clearTimeout(t);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addToast = useCallback(
    (type: ToastMessage['type'], title: string, description?: string) => {
      const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev, { id, type, title, description }]);
      window.setTimeout(() => {
        dismissToast(id);
      }, 4500);
    },
    [dismissToast]
  );

  const setTheme = useCallback(
    (next: ThemeMode) => {
      setThemeState(next);
      addToast('info', `Switched to ${next === 'dark' ? 'Dark' : 'Light'} Theme`);
    },
    [addToast]
  );

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => (prev === 'light' ? 'dark' : 'light'));
  }, []);

  const triggerViewSkeleton = useCallback(() => {
    setIsLoadingView(true);
    window.setTimeout(() => setIsLoadingView(false), 200);
  }, []);

  const navigate = useCallback(
    (
      route: NavRoute,
      opts?: { customerId?: string; groupId?: string; agentId?: string; branchId?: string }
    ) => {
      setActiveRoute(route);
      if (opts?.customerId !== undefined) setSelectedCustomerId(opts.customerId);
      if (opts?.groupId !== undefined) setSelectedGroupId(opts.groupId);
      if (opts?.agentId !== undefined) setSelectedAgentId(opts.agentId);
      if (opts?.branchId !== undefined) setSelectedBranchId(opts.branchId);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    []
  );

  const can = useCallback(
    (permission: Permission) => canPerform(state.session.role, permission),
    [state.session.role]
  );

  const makeAuditEntry = (
    prevLogs: AuditLogEntry[],
    action: AuditLogEntry['action'],
    entityType: AuditLogEntry['entityType'],
    entityId: string,
    branchId: string,
    summary: string,
    session: UserSession
  ): AuditLogEntry => {
    const seq = (prevLogs[prevLogs.length - 1]?.seq ?? 0) + 1;
    const prevHash = prevLogs[prevLogs.length - 1]?.hash ?? computeRecordChecksum('ARTHACHIT_GENESIS');
    const timestamp = new Date().toISOString();
    const hash = computeRecordChecksum(`${prevHash}|${seq}|${action}|${entityId}|${timestamp}`);
    return {
      id: `aud_${Date.now()}_${seq}`,
      seq,
      timestamp,
      actorName: session.name,
      actorRole: session.role,
      branchId,
      action,
      entityType,
      entityId,
      summary,
      prevHash,
      hash,
    };
  };

  const guardPermission = (permission: Permission, actionLabel: string): boolean => {
    if (!canPerform(state.session.role, permission)) {
      addToast(
        'error',
        'Permission Denied',
        `${state.session.role} role is not authorized to ${actionLabel}.`
      );
      return false;
    }
    return true;
  };

  const switchRole = useCallback(
    (role: UserRole, assignedBranchId: string | 'ALL' = 'ALL') => {
      const roleNames: Record<UserRole, { name: string; email: string }> = {
        'Super Admin': { name: 'Arvind Subramanian', email: 'arvind.s@arthachit.in' },
        'Branch Manager': { name: 'Meenakshi Sundaram', email: 'meenakshi@arthachit.in' },
        'Collection Agent': { name: 'Praveen Kumar', email: 'praveen.k@arthachit.in' },
        Auditor: { name: 'S. Natarajan (CPA)', email: 'audit@arthachit.in' },
      };
      setState((prev) => ({
        ...prev,
        session: {
          ...prev.session,
          role,
          name: roleNames[role].name,
          email: roleNames[role].email,
          assignedBranchId: role === 'Super Admin' || role === 'Auditor' ? 'ALL' : assignedBranchId,
        },
      }));
      addToast('info', `Active Role: ${role}`, 'Interface & action permissions updated.');
    },
    [addToast]
  );

  const addCustomer = useCallback(
    (input: Omit<Customer, 'id' | 'customerCode' | 'joinedAt' | 'documents' | 'status'>): Customer | null => {
      if (!guardPermission('customer:create', 'create subscribers')) return null;
      const num = 1001 + state.customers.length;
      const newCust: Customer = {
        ...input,
        id: `cust_${Date.now()}`,
        customerCode: `SUB-${num}`,
        joinedAt: new Date().toISOString().slice(0, 10),
        status: 'Active',
        documents: [
          {
            id: `doc_${Date.now()}`,
            title: 'PAN Card Declaration',
            type: 'PAN Card',
            referenceNumber: input.panNumber.toUpperCase(),
            uploadedAt: new Date().toISOString().slice(0, 10),
            status: input.kycStatus === 'Verified' ? 'Verified' : 'Pending Review',
            verifiedBy: input.kycStatus === 'Verified' ? state.session.name : undefined,
          },
        ],
      };
      setState((prev) => ({
        ...prev,
        customers: [newCust, ...prev.customers],
        notifications: prev.notificationPrefs.inAppSystem
          ? [
              {
                id: `not_${Date.now()}`,
                category: 'System',
                title: 'New Customer Registration',
                message: `${newCust.fullName} (${newCust.customerCode}) registered in KYC ${newCust.kycStatus} status.`,
                createdAt: new Date().toISOString(),
                read: false,
                targetRoute: 'customers',
                priority: 'Normal',
              },
              ...prev.notifications,
            ]
          : prev.notifications,
        auditLogs: [
          ...prev.auditLogs,
          makeAuditEntry(
            prev.auditLogs,
            'CUSTOMER_CREATED',
            'Customer',
            newCust.id,
            newCust.branchId,
            `Created subscriber ${newCust.fullName} (${newCust.customerCode}).`,
            prev.session
          ),
        ],
      }));
      addToast('success', 'Subscriber Created', `${newCust.fullName} (${newCust.customerCode}) added.`);
      return newCust;
    },
    [state.customers.length, state.session, addToast]
  );

  const updateCustomer = useCallback(
    (id: string, patch: Partial<Customer>): boolean => {
      if (!guardPermission('customer:edit', 'edit subscriber profiles')) return false;
      setState((prev) => {
        const target = prev.customers.find((c) => c.id === id);
        if (!target) return prev;
        return {
          ...prev,
          customers: prev.customers.map((c) => (c.id === id ? { ...c, ...patch } : c)),
          auditLogs: [
            ...prev.auditLogs,
            makeAuditEntry(
              prev.auditLogs,
              'CUSTOMER_UPDATED',
              'Customer',
              id,
              target.branchId,
              `Updated profile details for ${target.fullName} (${target.customerCode}).`,
              prev.session
            ),
          ],
        };
      });
      addToast('success', 'Subscriber Updated', 'Profile changes saved to ledger.');
      return true;
    },
    [state.session, addToast]
  );

  const addCustomerDocument = useCallback(
    (customerId: string, docInput: Omit<CustomerDocument, 'id' | 'uploadedAt' | 'status'>): boolean => {
      if (!guardPermission('customer:create', 'upload KYC documents')) return false;
      const newDoc: CustomerDocument = {
        ...docInput,
        id: `doc_${Date.now()}`,
        uploadedAt: new Date().toISOString().slice(0, 10),
        status: 'Pending Review',
      };
      setState((prev) => ({
        ...prev,
        customers: prev.customers.map((c) =>
          c.id === customerId ? { ...c, documents: [newDoc, ...c.documents] } : c
        ),
      }));
      addToast('success', 'Document Added', `${docInput.title} uploaded for verification.`);
      return true;
    },
    [state.session.role, addToast]
  );

  const verifyCustomerDocument = useCallback(
    (customerId: string, docId: string, status: CustomerDocument['status']): boolean => {
      if (!guardPermission('kyc:verify', 'verify KYC documents')) return false;
      setState((prev) => {
        const customer = prev.customers.find((c) => c.id === customerId);
        if (!customer) return prev;
        const updatedDocs = customer.documents.map((d) =>
          d.id === docId
            ? { ...d, status, verifiedBy: status === 'Verified' ? prev.session.name : undefined }
            : d
        );
        const allVerified = updatedDocs.length > 0 && updatedDocs.every((d) => d.status === 'Verified');
        const nextKycStatus = allVerified ? 'Verified' : status === 'Rejected' ? 'Incomplete' : 'Pending';
        return {
          ...prev,
          customers: prev.customers.map((c) =>
            c.id === customerId ? { ...c, documents: updatedDocs, kycStatus: nextKycStatus } : c
          ),
          auditLogs: [
            ...prev.auditLogs,
            makeAuditEntry(
              prev.auditLogs,
              'KYC_VERIFIED',
              'Customer',
              customerId,
              customer.branchId,
              `Marked document ${docId} as ${status} for ${customer.fullName}.`,
              prev.session
            ),
          ],
        };
      });
      addToast('success', 'KYC Status Updated', `Document marked as ${status}.`);
      return true;
    },
    [state.session, addToast]
  );

  const bulkUpdateCustomerStatus = useCallback(
    (customerIds: string[], status: Customer['status']): boolean => {
      if (!guardPermission('customer:bulk_action', 'perform bulk status updates')) return false;
      setState((prev) => ({
        ...prev,
        customers: prev.customers.map((c) => (customerIds.includes(c.id) ? { ...c, status } : c)),
        auditLogs: [
          ...prev.auditLogs,
          makeAuditEntry(
            prev.auditLogs,
            'CUSTOMER_UPDATED',
            'Customer',
            customerIds.join(','),
            'ALL',
            `Bulk updated ${customerIds.length} subscribers to status ${status}.`,
            prev.session
          ),
        ],
      }));
      addToast('success', 'Bulk Update Complete', `${customerIds.length} subscribers marked ${status}.`);
      return true;
    },
    [state.session, addToast]
  );

  const sendBulkPaymentReminders = useCallback(
    (customerIds: string[]): boolean => {
      if (!guardPermission('payment:record', 'dispatch collection reminders')) return false;
      setState((prev) => {
        const newNotif: AppNotification = {
          id: `not_${Date.now()}`,
          category: 'Payments',
          title: 'Bulk Collection Reminders Dispatched',
          message: `Payment reminder notices queued for ${customerIds.length} selected subscriber(s).`,
          createdAt: new Date().toISOString(),
          read: false,
          targetRoute: 'customers',
          priority: 'Normal',
        };
        return {
          ...prev,
          notifications: [newNotif, ...prev.notifications],
        };
      });
      addToast('success', 'Reminders Queued', `Dispatched payment reminders to ${customerIds.length} subscribers.`);
      return true;
    },
    [state.session.role, addToast]
  );

  const createChitGroup = useCallback(
    (input: Omit<ChitGroup, 'id' | 'groupCode' | 'monthlyInstallment' | 'currentInstallment' | 'status' | 'endDate'>): ChitGroup | null => {
      if (!guardPermission('group:create', 'create chit groups')) return null;
      const branch = state.branches.find((b) => b.id === input.branchId);
      const branchPrefix = branch ? branch.code.split('-')[0] : 'HQ';
      const lakhTag = `${Math.round(input.chitValue / 100000)}L`;
      const seq = state.groups.length + 1;
      const monthlyInstallment = Math.round(input.chitValue / input.durationMonths);
      const endDateObj = new Date(input.startDate);
      endDateObj.setMonth(endDateObj.getMonth() + input.durationMonths);

      const newGroup: ChitGroup = {
        ...input,
        id: `grp_${Date.now()}`,
        groupCode: `AC-${branchPrefix}-${lakhTag}-${seq}`,
        monthlyInstallment,
        currentInstallment: 1,
        endDate: endDateObj.toISOString().slice(0, 10),
        status: 'Active',
      };
      setState((prev) => ({
        ...prev,
        groups: [newGroup, ...prev.groups],
        auditLogs: [
          ...prev.auditLogs,
          makeAuditEntry(
            prev.auditLogs,
            'GROUP_CREATED',
            'ChitGroup',
            newGroup.id,
            newGroup.branchId,
            `Created chit group ${newGroup.name} (${newGroup.groupCode}) — ₹${newGroup.chitValue.toLocaleString('en-IN')}.`,
            prev.session
          ),
        ],
      }));
      addToast('success', 'Chit Group Created', `${newGroup.groupCode} is now active.`);
      return newGroup;
    },
    [state.branches, state.groups.length, state.session.role, addToast]
  );

  const updateChitGroup = useCallback(
    (id: string, patch: Partial<ChitGroup>): boolean => {
      if (!guardPermission('group:edit', 'edit chit group settings')) return false;
      setState((prev) => {
        const target = prev.groups.find((g) => g.id === id);
        if (!target) return prev;
        return {
          ...prev,
          groups: prev.groups.map((g) => (g.id === id ? { ...g, ...patch } : g)),
          auditLogs: [
            ...prev.auditLogs,
            makeAuditEntry(
              prev.auditLogs,
              'GROUP_UPDATED',
              'ChitGroup',
              id,
              target.branchId,
              `Updated configuration for chit group ${target.groupCode} (${target.name}).`,
              prev.session
            ),
          ],
        };
      });
      addToast('success', 'Chit Group Updated', 'Group details saved and audited.');
      return true;
    },
    [state.session.role, addToast]
  );

  const enrollMemberInGroup = useCallback(
    (customerId: string, groupId: string): ChitMembership | null => {
      if (!guardPermission('group:enroll', 'enroll subscribers into chit groups')) return null;
      const group = state.groups.find((g) => g.id === groupId);
      const customer = state.customers.find((c) => c.id === customerId);
      if (!group || !customer) return null;

      const existingInGroup = state.memberships.filter((m) => m.groupId === groupId);
      if (existingInGroup.length >= group.memberCapacity) {
        addToast('error', 'Group Full', `${group.name} has reached its capacity of ${group.memberCapacity} tickets.`);
        return null;
      }
      if (existingInGroup.some((m) => m.customerId === customerId)) {
        addToast('error', 'Already Enrolled', `${customer.fullName} already holds a ticket in ${group.groupCode}.`);
        return null;
      }

      const nextTicket = existingInGroup.reduce((max, m) => Math.max(max, m.ticketNumber), 0) + 1;
      const newMem: ChitMembership = {
        id: `mem_${Date.now()}`,
        customerId,
        groupId,
        ticketNumber: nextTicket,
        joinedAt: new Date().toISOString().slice(0, 10),
        isPrized: false,
        paidInstallments: 0,
        overdueMonths: 0,
        overdueAmount: 0,
        totalPaid: 0,
        totalDividendEarned: 0,
        status: 'Active',
      };
      setState((prev) => ({
        ...prev,
        memberships: [...prev.memberships, newMem],
        auditLogs: [
          ...prev.auditLogs,
          makeAuditEntry(
            prev.auditLogs,
            'MEMBER_ENROLLED',
            'Membership',
            newMem.id,
            group.branchId,
            `Enrolled ${customer.fullName} into ${group.groupCode} (Ticket #${nextTicket}).`,
            prev.session
          ),
        ],
      }));
      addToast('success', 'Subscriber Enrolled', `Assigned Ticket #${nextTicket} in ${group.groupCode}.`);
      return newMem;
    },
    [state.groups, state.customers, state.memberships, state.session.role, addToast]
  );

  const removeMemberFromGroup = useCallback(
    (membershipId: string): boolean => {
      if (!guardPermission('group:remove_member', 'remove subscribers from chit groups')) return false;
      const mem = state.memberships.find((m) => m.id === membershipId);
      if (!mem) return false;
      const grp = state.groups.find((g) => g.id === mem.groupId);
      const cust = state.customers.find((c) => c.id === mem.customerId);

      if (mem.isPrized) {
        addToast('error', 'Removal Blocked', 'Prized subscribers cannot be removed from an active chit group.');
        return false;
      }
      if (mem.totalPaid > 0) {
        addToast('error', 'Accounting Control', 'Subscribers with settled installments must be reversed/refunded before ticket removal.');
        return false;
      }

      setState((prev) => ({
        ...prev,
        memberships: prev.memberships.filter((m) => m.id !== membershipId),
        auditLogs: [
          ...prev.auditLogs,
          makeAuditEntry(
            prev.auditLogs,
            'MEMBER_REMOVED',
            'Membership',
            membershipId,
            grp?.branchId ?? 'ALL',
            `Removed Ticket #${mem.ticketNumber} (${cust?.fullName ?? mem.customerId}) from ${grp?.groupCode ?? mem.groupId}.`,
            prev.session
          ),
        ],
      }));
      addToast('success', 'Ticket Removed', `Removed Ticket #${mem.ticketNumber} from ${grp?.groupCode}.`);
      return true;
    },
    [state.memberships, state.groups, state.customers, state.session.role, addToast]
  );

  const recordPayment = useCallback(
    (input: {
      customerId: string;
      groupId: string;
      membershipId: string;
      installmentNumber: number;
      grossAmount: number;
      dividendAdjusted: number;
      lateFee: number;
      paymentMode: PaymentMode;
      referenceNo: string;
      date: string;
      collectorAgentId?: string;
      remarks?: string;
    }): Transaction | null => {
      if (!guardPermission('payment:record', 'record installment payments')) return null;

      const netAmount = Math.round((input.grossAmount - input.dividendAdjusted + input.lateFee) * 100) / 100;
      if (netAmount <= 0) {
        addToast('error', 'Invalid Amount', 'Net payable amount must be greater than zero.');
        return null;
      }

      const group = state.groups.find((g) => g.id === input.groupId);
      const customer = state.customers.find((c) => c.id === input.customerId);
      if (!group || !customer) return null;

      const needsVerification =
        input.paymentMode === 'Cheque' || netAmount >= state.notificationPrefs.highValueApprovalThreshold;

      const id = `tx_${Date.now()}`;
      const receiptNumber = `RCP-${new Date().getFullYear()}-${String(1200 + state.transactions.length + 1)}`;
      const txStatus = needsVerification ? 'Pending Verification' : 'Settled';
      const createdAt = new Date().toISOString();

      const newTx: Transaction = {
        id,
        receiptNumber,
        customerId: input.customerId,
        groupId: input.groupId,
        membershipId: input.membershipId,
        branchId: group.branchId,
        collectorAgentId: input.collectorAgentId || customer.assignedAgentId,
        installmentNumber: input.installmentNumber,
        grossAmount: input.grossAmount,
        dividendAdjusted: input.dividendAdjusted,
        lateFee: input.lateFee,
        netAmount,
        paymentMode: input.paymentMode,
        referenceNo: input.referenceNo.trim() || `REF-${Date.now().toString().slice(-6)}`,
        date: input.date,
        status: txStatus,
        type: 'Collection',
        remarks: input.remarks,
        recordedBy: state.session.name,
        createdAt,
        checksum: computeRecordChecksum(`${id}|${receiptNumber}|${input.customerId}|${netAmount}|${input.date}`),
      };

      setState((prev) => {
        const nextMemberships = prev.memberships.map((m) => {
          if (m.id !== input.membershipId || txStatus !== 'Settled') return m;
          const nextOverdueAmt = Math.max(0, m.overdueAmount - netAmount);
          const nextOverdueMonths = nextOverdueAmt === 0 ? 0 : Math.max(0, m.overdueMonths - 1);
          return {
            ...m,
            paidInstallments: m.paidInstallments + 1,
            totalPaid: m.totalPaid + netAmount,
            totalDividendEarned: m.totalDividendEarned + input.dividendAdjusted,
            overdueAmount: nextOverdueAmt,
            overdueMonths: nextOverdueMonths,
          };
        });

        const custHasOverdue = nextMemberships.some(
          (m) => m.customerId === input.customerId && m.overdueAmount > 0
        );
        const nextCustomers = prev.customers.map((c) =>
          c.id === input.customerId && txStatus === 'Settled'
            ? { ...c, standing: custHasOverdue ? ('Overdue' as const) : ('Regular' as const) }
            : c
        );

        const nextApprovals = needsVerification
          ? [
              {
                id: `apr_${Date.now()}`,
                requestCode: `APR-${new Date().getFullYear()}-${String(40 + prev.approvals.length + 1).padStart(3, '0')}`,
                type: 'High-Value Collection' as const,
                branchId: group.branchId,
                entityId: newTx.id,
                customerId: customer.id,
                groupId: group.id,
                amount: netAmount,
                reason: `${input.paymentMode} collection (${newTx.receiptNumber}) requires clearing/threshold verification`,
                requestedBy: prev.session.name,
                requestedAt: new Date().toISOString().slice(0, 10),
                status: 'Pending' as const,
              },
              ...prev.approvals,
            ]
          : prev.approvals;

        const nextNotifications = prev.notificationPrefs.inAppPayments
          ? [
              {
                id: `not_${Date.now()}`,
                category: needsVerification ? ('Approvals' as const) : ('Payments' as const),
                title: needsVerification ? 'Collection Pending Verification' : 'Payment Settled',
                message: `${receiptNumber} from ${customer.fullName} (₹${netAmount.toLocaleString('en-IN')}) — ${txStatus}.`,
                createdAt: new Date().toISOString(),
                read: false,
                targetRoute: needsVerification ? ('approvals' as const) : ('payments' as const),
                priority: needsVerification ? ('High' as const) : ('Normal' as const),
              },
              ...prev.notifications,
            ]
          : prev.notifications;

        return {
          ...prev,
          transactions: [newTx, ...prev.transactions],
          memberships: nextMemberships,
          customers: nextCustomers,
          approvals: nextApprovals,
          notifications: nextNotifications,
          auditLogs: [
            ...prev.auditLogs,
            makeAuditEntry(
              prev.auditLogs,
              'PAYMENT_RECORDED',
              'Transaction',
              newTx.id,
              group.branchId,
              `Recorded ${input.paymentMode} receipt ${receiptNumber} for ${customer.fullName} (${group.groupCode}, Inst #${input.installmentNumber}) — ₹${netAmount.toLocaleString('en-IN')} [${txStatus}].`,
              prev.session
            ),
          ],
        };
      });

      addToast(
        'success',
        needsVerification ? 'Payment Logged for Verification' : 'Payment Settled',
        `Receipt ${receiptNumber} created with immutable audit checksum.`
      );
      return newTx;
    },
    [state.groups, state.customers, state.transactions.length, state.notificationPrefs, state.session, addToast]
  );

  const requestTransactionCorrection = useCallback(
    (input: {
      transactionId: string;
      correctionType: 'Reversal' | 'Adjustment';
      adjustmentAmount?: number;
      reason: string;
    }): boolean => {
      if (!guardPermission('payment:request_correction', 'request ledger corrections')) return false;
      const orig = state.transactions.find((t) => t.id === input.transactionId);
      if (!orig) return false;
      if (orig.status === 'Reversed') {
        addToast('error', 'Already Reversed', 'This transaction has already been reversed in the ledger.');
        return false;
      }

      const canDirectReverse = canPerform(state.session.role, 'payment:reverse_direct');

      setState((prev) => {
        if (canDirectReverse) {
          const compId = `tx_${Date.now()}`;
          const delta = input.correctionType === 'Reversal' ? -orig.netAmount : input.adjustmentAmount ?? 0;
          const compReceipt = `${input.correctionType === 'Reversal' ? 'REV' : 'ADJ'}-${orig.receiptNumber}`;
          const compTx: Transaction = {
            id: compId,
            receiptNumber: compReceipt,
            customerId: orig.customerId,
            groupId: orig.groupId,
            membershipId: orig.membershipId,
            branchId: orig.branchId,
            collectorAgentId: orig.collectorAgentId,
            installmentNumber: orig.installmentNumber,
            grossAmount: delta,
            dividendAdjusted: 0,
            lateFee: 0,
            netAmount: delta,
            paymentMode: orig.paymentMode,
            referenceNo: `CORR-${orig.receiptNumber}`,
            date: new Date().toISOString().slice(0, 10),
            status: input.correctionType === 'Reversal' ? 'Reversed' : 'Adjustment',
            type: input.correctionType,
            linkedTransactionId: orig.id,
            correctionReason: input.reason,
            recordedBy: prev.session.name,
            createdAt: new Date().toISOString(),
            checksum: computeRecordChecksum(`${compId}|${compReceipt}|${delta}|${orig.id}`),
          };

          const updatedTxs = [
            compTx,
            ...prev.transactions.map((t) =>
              t.id === orig.id && input.correctionType === 'Reversal'
                ? { ...t, status: 'Reversed' as const }
                : t
            ),
          ];

          const updatedMemberships = prev.memberships.map((m) => {
            if (m.id !== orig.membershipId) return m;
            if (input.correctionType === 'Reversal' && orig.status === 'Settled' && orig.type === 'Collection') {
              return {
                ...m,
                paidInstallments: Math.max(0, m.paidInstallments - 1),
                totalPaid: Math.max(0, m.totalPaid - orig.netAmount),
                overdueAmount: m.overdueAmount + orig.netAmount,
                overdueMonths: m.overdueMonths + 1,
              };
            }
            if (input.correctionType === 'Adjustment') {
              return {
                ...m,
                totalPaid: Math.max(0, m.totalPaid + delta),
              };
            }
            return m;
          });

          return {
            ...prev,
            transactions: updatedTxs,
            memberships: updatedMemberships,
            auditLogs: [
              ...prev.auditLogs,
              makeAuditEntry(
                prev.auditLogs,
                input.correctionType === 'Reversal' ? 'TRANSACTION_REVERSED' : 'TRANSACTION_ADJUSTED',
                'Transaction',
                compId,
                orig.branchId,
                `Executed controlled ${input.correctionType.toLowerCase()} ${compReceipt} linked to ${orig.receiptNumber}. Reason: ${input.reason}`,
                prev.session
              ),
            ],
          };
        }

        const apr: ApprovalRequest = {
          id: `apr_${Date.now()}`,
          requestCode: `APR-${new Date().getFullYear()}-${String(40 + prev.approvals.length + 1).padStart(3, '0')}`,
          type: input.correctionType === 'Reversal' ? 'Payment Reversal' : 'Payment Adjustment',
          branchId: orig.branchId,
          entityId: orig.id,
          customerId: orig.customerId,
          groupId: orig.groupId,
          amount: input.correctionType === 'Reversal' ? orig.netAmount : input.adjustmentAmount ?? 0,
          reason: input.reason,
          requestedBy: prev.session.name,
          requestedAt: new Date().toISOString().slice(0, 10),
          status: 'Pending',
        };
        return {
          ...prev,
          approvals: [apr, ...prev.approvals],
          auditLogs: [
            ...prev.auditLogs,
            makeAuditEntry(
              prev.auditLogs,
              'CORRECTION_REQUESTED',
              'Approval',
              apr.id,
              orig.branchId,
              `Submitted ${apr.type} request (${apr.requestCode}) for ${orig.receiptNumber}. Reason: ${input.reason}`,
              prev.session
            ),
          ],
        };
      });

      addToast(
        'success',
        canDirectReverse ? `Immutable ${input.correctionType} Posted` : 'Correction Submitted for Approval',
        canDirectReverse
          ? `Compensating entry linked to ${orig.receiptNumber}.`
          : 'Super Admin review required before ledger adjustment.'
      );
      return true;
    },
    [state.transactions, state.session, addToast]
  );

  const scheduleAuction = useCallback(
    (input: { groupId: string; installmentNumber: number; scheduledDate: string }): AuctionRecord | null => {
      if (!guardPermission('auction:schedule', 'schedule chit auctions')) return null;
      const group = state.groups.find((g) => g.id === input.groupId);
      if (!group) return null;

      const newAuction: AuctionRecord = {
        id: `auc_${Date.now()}`,
        auctionCode: `AUC-${group.groupCode.split('-').pop()}-${String(input.installmentNumber).padStart(2, '0')}`,
        groupId: group.id,
        branchId: group.branchId,
        installmentNumber: input.installmentNumber,
        scheduledDate: input.scheduledDate,
        chitValue: group.chitValue,
        bidDiscountAmount: 0,
        foremanCommission: Math.round((group.chitValue * group.foremanCommissionPct) / 100),
        distributableDividend: 0,
        dividendPerMember: 0,
        prizePayable: 0,
        bids: [],
        status: 'Scheduled',
      };

      setState((prev) => ({
        ...prev,
        auctions: [newAuction, ...prev.auctions],
        groups: prev.groups.map((g) =>
          g.id === group.id ? { ...g, nextAuctionDate: input.scheduledDate } : g
        ),
        auditLogs: [
          ...prev.auditLogs,
          makeAuditEntry(
            prev.auditLogs,
            'AUCTION_SCHEDULED',
            'Auction',
            newAuction.id,
            group.branchId,
            `Scheduled auction ${newAuction.auctionCode} for ${group.name} on ${input.scheduledDate}.`,
            prev.session
          ),
        ],
      }));
      addToast('success', 'Auction Scheduled', `${newAuction.auctionCode} added to calendar.`);
      return newAuction;
    },
    [state.groups, state.session.role, addToast]
  );

  const logAuctionBid = useCallback(
    (input: { auctionId: string; membershipId: string; bidDiscountAmount: number }): boolean => {
      if (!guardPermission('auction:conduct', 'record auction bids')) return false;
      const auction = state.auctions.find((a) => a.id === input.auctionId);
      const mem = state.memberships.find((m) => m.id === input.membershipId);
      const grp = auction ? state.groups.find((g) => g.id === auction.groupId) : undefined;
      if (!auction || !mem || !grp || auction.status !== 'Scheduled' || mem.isPrized) return false;

      const minD = Math.round((grp.chitValue * grp.foremanCommissionPct) / 100);
      const maxD = Math.round((grp.chitValue * grp.maxDiscountPct) / 100);
      if (input.bidDiscountAmount < minD || input.bidDiscountAmount > maxD) {
        addToast('error', 'Bid Out of Bounds', `Bid discount must fall between ₹${minD.toLocaleString('en-IN')} and ₹${maxD.toLocaleString('en-IN')}.`);
        return false;
      }

      const cust = state.customers.find((c) => c.id === mem.customerId);
      const bid = {
        id: `bid_${Date.now()}`,
        membershipId: mem.id,
        customerId: mem.customerId,
        bidDiscountAmount: input.bidDiscountAmount,
        timestamp: new Date().toISOString(),
      };

      setState((prev) => ({
        ...prev,
        auctions: prev.auctions.map((a) =>
          a.id === auction.id ? { ...a, bids: [...(a.bids ?? []), bid] } : a
        ),
        auditLogs: [
          ...prev.auditLogs,
          makeAuditEntry(
            prev.auditLogs,
            'AUCTION_BID_LOGGED',
            'Auction',
            auction.id,
            grp.branchId,
            `Logged bid of ₹${input.bidDiscountAmount.toLocaleString('en-IN')} by ${cust?.fullName ?? mem.customerId} in ${auction.auctionCode}.`,
            prev.session
          ),
        ],
      }));
      addToast('info', 'Bid Logged', `${cust?.fullName}: ₹${input.bidDiscountAmount.toLocaleString('en-IN')} discount.`);
      return true;
    },
    [state.auctions, state.memberships, state.groups, state.customers, state.session.role, addToast]
  );

  const conductAuction = useCallback(
    (input: { auctionId: string; winnerMembershipId: string; bidDiscountAmount: number }): boolean => {
      if (!guardPermission('auction:conduct', 'finalize chit auctions')) return false;
      const auction = state.auctions.find((a) => a.id === input.auctionId);
      if (!auction || auction.status !== 'Scheduled') return false;
      const group = state.groups.find((g) => g.id === auction.groupId);
      const membership = state.memberships.find((m) => m.id === input.winnerMembershipId);
      if (!group || !membership) return false;
      if (membership.isPrized) {
        addToast('error', 'Ineligible Subscriber', 'Selected subscriber is already a prized member in this group.');
        return false;
      }
      const customer = state.customers.find((c) => c.id === membership.customerId);

      const foremanCommission = Math.round((group.chitValue * group.foremanCommissionPct) / 100);
      const maxDiscount = Math.round((group.chitValue * group.maxDiscountPct) / 100);

      if (input.bidDiscountAmount < foremanCommission || input.bidDiscountAmount > maxDiscount) {
        addToast(
          'error',
          'Invalid Bid Discount',
          `Bid discount must be between ₹${foremanCommission.toLocaleString('en-IN')} and ₹${maxDiscount.toLocaleString('en-IN')}.`
        );
        return false;
      }

      const distributableDividend = input.bidDiscountAmount - foremanCommission;
      const dividendPerMember = Math.round(distributableDividend / group.memberCapacity);
      const prizePayable = group.chitValue - input.bidDiscountAmount;
      const conductedAt = new Date().toISOString().slice(0, 10);

      setState((prev) => {
        const apr: ApprovalRequest = {
          id: `apr_${Date.now()}`,
          requestCode: `APR-${new Date().getFullYear()}-${String(40 + prev.approvals.length + 1).padStart(3, '0')}`,
          type: 'Auction Payout',
          branchId: group.branchId,
          entityId: auction.id,
          customerId: membership.customerId,
          groupId: group.id,
          amount: prizePayable,
          reason: `Release prized chit proceeds for ${group.groupCode} Installment #${auction.installmentNumber} (${auction.auctionCode})`,
          requestedBy: prev.session.name,
          requestedAt: conductedAt,
          status: 'Pending',
        };

        const notif: AppNotification = {
          id: `not_${Date.now()}`,
          category: 'Auctions',
          title: `Auction Finalized: ${auction.auctionCode}`,
          message: `${customer?.fullName ?? 'Winner'} won ${group.groupCode} Inst #${auction.installmentNumber}. Dividend: ₹${dividendPerMember.toLocaleString('en-IN')}/member. Payout queued for approval.`,
          createdAt: new Date().toISOString(),
          read: false,
          targetRoute: 'approvals',
          priority: 'High',
        };

        const finalBid = {
          id: `bid_${Date.now()}`,
          membershipId: membership.id,
          customerId: membership.customerId,
          bidDiscountAmount: input.bidDiscountAmount,
          timestamp: new Date().toISOString(),
        };

        return {
          ...prev,
          auctions: prev.auctions.map((a) =>
            a.id === auction.id
              ? {
                  ...a,
                  status: 'Completed',
                  conductedAt,
                  winnerCustomerId: membership.customerId,
                  winnerMembershipId: membership.id,
                  bidDiscountAmount: input.bidDiscountAmount,
                  foremanCommission,
                  distributableDividend,
                  dividendPerMember,
                  prizePayable,
                  bids: [...(a.bids ?? []), finalBid],
                  conductedBy: prev.session.name,
                }
              : a
          ),
          memberships: prev.memberships.map((m) =>
            m.id === membership.id
              ? { ...m, isPrized: true, prizedInstallment: auction.installmentNumber }
              : m
          ),
          groups: prev.groups.map((g) =>
            g.id === group.id
              ? { ...g, currentInstallment: Math.min(g.durationMonths, g.currentInstallment + 1) }
              : g
          ),
          approvals: [apr, ...prev.approvals],
          notifications: prev.notificationPrefs.inAppAuctions ? [notif, ...prev.notifications] : prev.notifications,
          auditLogs: [
            ...prev.auditLogs,
            makeAuditEntry(
              prev.auditLogs,
              'AUCTION_FINALIZED',
              'Auction',
              auction.id,
              group.branchId,
              `Finalized ${auction.auctionCode}: Winner ${customer?.fullName ?? membership.customerId}, Bid Discount ₹${input.bidDiscountAmount.toLocaleString('en-IN')}, Prize ₹${prizePayable.toLocaleString('en-IN')}.`,
              prev.session
            ),
          ],
        };
      });

      addToast('success', 'Auction Finalized', `Payout approval queued for ${customer?.fullName ?? 'winner'}.`);
      return true;
    },
    [state.auctions, state.groups, state.memberships, state.customers, state.session.role, addToast]
  );

  const processApproval = useCallback(
    (approvalId: string, decision: 'Approved' | 'Rejected', notes: string): boolean => {
      if (!guardPermission('approval:review', 'approve or reject operational requests')) return false;
      const apr = state.approvals.find((a) => a.id === approvalId);
      if (!apr || apr.status !== 'Pending') return false;

      setState((prev) => {
        const reviewedAt = new Date().toISOString().slice(0, 10);
        let nextTransactions = [...prev.transactions];
        let nextMemberships = [...prev.memberships];
        let nextCustomers = [...prev.customers];

        if (decision === 'Approved') {
          if (apr.type === 'High-Value Collection') {
            const targetTx = prev.transactions.find((t) => t.id === apr.entityId);
            if (targetTx && targetTx.status === 'Pending Verification') {
              nextTransactions = prev.transactions.map((t) =>
                t.id === targetTx.id ? { ...t, status: 'Settled' } : t
              );
              nextMemberships = prev.memberships.map((m) => {
                if (m.id !== targetTx.membershipId) return m;
                const nextOverdueAmt = Math.max(0, m.overdueAmount - targetTx.netAmount);
                const nextOverdueMonths = nextOverdueAmt === 0 ? 0 : Math.max(0, m.overdueMonths - 1);
                return {
                  ...m,
                  paidInstallments: m.paidInstallments + 1,
                  totalPaid: m.totalPaid + targetTx.netAmount,
                  totalDividendEarned: m.totalDividendEarned + targetTx.dividendAdjusted,
                  overdueAmount: nextOverdueAmt,
                  overdueMonths: nextOverdueMonths,
                };
              });
              const custHasOverdue = nextMemberships.some(
                (m) => m.customerId === targetTx.customerId && m.overdueAmount > 0
              );
              nextCustomers = prev.customers.map((c) =>
                c.id === targetTx.customerId
                  ? { ...c, standing: custHasOverdue ? ('Overdue' as const) : ('Regular' as const) }
                  : c
              );
            }
          } else if (apr.type === 'Auction Payout' && apr.customerId && apr.groupId) {
            const auc = prev.auctions.find((a) => a.id === apr.entityId);
            const payoutId = `tx_${Date.now()}`;
            const payoutReceipt = `PAY-${new Date().getFullYear()}-${String(1200 + prev.transactions.length + 1)}`;
            const payoutTx: Transaction = {
              id: payoutId,
              receiptNumber: payoutReceipt,
              customerId: apr.customerId,
              groupId: apr.groupId,
              membershipId: auc?.winnerMembershipId ?? '',
              branchId: apr.branchId,
              installmentNumber: auc?.installmentNumber ?? 1,
              grossAmount: apr.amount,
              dividendAdjusted: 0,
              lateFee: 0,
              netAmount: apr.amount,
              paymentMode: 'NEFT/RTGS',
              referenceNo: `RTGS-${apr.requestCode}`,
              date: reviewedAt,
              status: 'Settled',
              type: 'Payout',
              remarks: `Released under ${apr.requestCode}`,
              recordedBy: prev.session.name,
              createdAt: new Date().toISOString(),
              checksum: computeRecordChecksum(`${payoutId}|${payoutReceipt}|${apr.amount}`),
            };
            nextTransactions = [payoutTx, ...nextTransactions];
          } else if (apr.type === 'Payment Reversal' || apr.type === 'Payment Adjustment') {
            const orig = prev.transactions.find((t) => t.id === apr.entityId);
            if (orig) {
              const isRev = apr.type === 'Payment Reversal';
              const delta = isRev ? -orig.netAmount : apr.amount;
              const compId = `tx_${Date.now()}`;
              const compReceipt = `${isRev ? 'REV' : 'ADJ'}-${orig.receiptNumber}`;
              const compTx: Transaction = {
                id: compId,
                receiptNumber: compReceipt,
                customerId: orig.customerId,
                groupId: orig.groupId,
                membershipId: orig.membershipId,
                branchId: orig.branchId,
                collectorAgentId: orig.collectorAgentId,
                installmentNumber: orig.installmentNumber,
                grossAmount: delta,
                dividendAdjusted: 0,
                lateFee: 0,
                netAmount: delta,
                paymentMode: orig.paymentMode,
                referenceNo: `APR-${apr.requestCode}`,
                date: reviewedAt,
                status: isRev ? 'Reversed' : 'Adjustment',
                type: isRev ? 'Reversal' : 'Adjustment',
                linkedTransactionId: orig.id,
                correctionReason: apr.reason,
                recordedBy: prev.session.name,
                createdAt: new Date().toISOString(),
                checksum: computeRecordChecksum(`${compId}|${compReceipt}|${delta}|${orig.id}`),
              };
              nextTransactions = [
                compTx,
                ...nextTransactions.map((t) =>
                  t.id === orig.id && isRev ? { ...t, status: 'Reversed' as const } : t
                ),
              ];
              nextMemberships = prev.memberships.map((m) => {
                if (m.id !== orig.membershipId) return m;
                if (isRev && orig.status === 'Settled' && orig.type === 'Collection') {
                  return {
                    ...m,
                    paidInstallments: Math.max(0, m.paidInstallments - 1),
                    totalPaid: Math.max(0, m.totalPaid - orig.netAmount),
                    overdueAmount: m.overdueAmount + orig.netAmount,
                    overdueMonths: m.overdueMonths + 1,
                  };
                }
                if (!isRev) {
                  return { ...m, totalPaid: Math.max(0, m.totalPaid + delta) };
                }
                return m;
              });
            }
          }
        } else if (apr.type === 'High-Value Collection') {
          nextTransactions = prev.transactions.map((t) =>
            t.id === apr.entityId ? { ...t, status: 'Failed' as const } : t
          );
        }

        const nextNotif: AppNotification = {
          id: `not_${Date.now()}`,
          category: 'Approvals',
          title: `${apr.requestCode} ${decision}`,
          message: `${apr.type} (₹${apr.amount.toLocaleString('en-IN')}) was ${decision.toLowerCase()} by ${prev.session.name}.`,
          createdAt: new Date().toISOString(),
          read: false,
          targetRoute: 'approvals',
          priority: 'Normal',
        };

        return {
          ...prev,
          transactions: nextTransactions,
          memberships: nextMemberships,
          customers: nextCustomers,
          approvals: prev.approvals.map((a) =>
            a.id === approvalId
              ? { ...a, status: decision, reviewedBy: prev.session.name, reviewedAt, reviewNotes: notes }
              : a
          ),
          notifications: prev.notificationPrefs.inAppApprovals ? [nextNotif, ...prev.notifications] : prev.notifications,
          auditLogs: [
            ...prev.auditLogs,
            makeAuditEntry(
              prev.auditLogs,
              decision === 'Approved' ? 'APPROVAL_GRANTED' : 'APPROVAL_REJECTED',
              'Approval',
              apr.id,
              apr.branchId,
              `${decision} ${apr.requestCode} (${apr.type}) — ₹${apr.amount.toLocaleString('en-IN')}. Notes: ${notes || 'None'}`,
              prev.session
            ),
          ],
        };
      });

      addToast('success', `Request ${decision}`, `${apr.requestCode} has been ${decision.toLowerCase()}.`);
      return true;
    },
    [state.approvals, state.session.role, addToast]
  );

  const addBranch = useCallback(
    (input: Omit<Branch, 'id' | 'openedAt' | 'status' | 'monthlyExpenses' | 'employeeCount'>): Branch | null => {
      if (!guardPermission('branch:manage', 'create or edit branches')) return null;
      const newBranch: Branch = {
        ...input,
        id: `br_${Date.now()}`,
        openedAt: new Date().toISOString().slice(0, 10),
        monthlyExpenses: 85000,
        employeeCount: 4,
        status: 'Active',
      };
      setState((prev) => ({
        ...prev,
        branches: [...prev.branches, newBranch],
        auditLogs: [
          ...prev.auditLogs,
          makeAuditEntry(
            prev.auditLogs,
            'BRANCH_CREATED',
            'Branch',
            newBranch.id,
            newBranch.id,
            `Added new branch ${newBranch.name} (${newBranch.code}) in ${newBranch.city}.`,
            prev.session
          ),
        ],
      }));
      addToast('success', 'Branch Added', `${newBranch.name} (${newBranch.code}) is now active.`);
      return newBranch;
    },
    [state.session.role, addToast]
  );

  const addAgent = useCallback(
    (input: Omit<Agent, 'id' | 'agentCode' | 'joinedAt' | 'status'>): Agent | null => {
      if (!guardPermission('branch:manage', 'add collection agents')) return null;
      const newAgent: Agent = {
        ...input,
        id: `agt_${Date.now()}`,
        agentCode: `AGT-${101 + state.agents.length}`,
        joinedAt: new Date().toISOString().slice(0, 10),
        status: 'Active',
      };
      setState((prev) => ({
        ...prev,
        agents: [...prev.agents, newAgent],
      }));
      addToast('success', 'Agent Added', `${newAgent.name} (${newAgent.agentCode}) onboarded.`);
      return newAgent;
    },
    [state.agents.length, state.session.role, addToast]
  );

  const addEmployee = useCallback(
    (input: Omit<EmployeeAccount, 'id' | 'lastActiveAt' | 'status'>): EmployeeAccount | null => {
      if (!guardPermission('settings:manage', 'add staff accounts')) return null;
      const newEmployee: EmployeeAccount = {
        ...input,
        id: `emp_${Date.now()}`,
        status: 'Active',
        lastActiveAt: new Date().toISOString().slice(0, 10),
      };
      setState((prev) => ({
        ...prev,
        employees: [...prev.employees, newEmployee],
        auditLogs: [
          ...prev.auditLogs,
          makeAuditEntry(
            prev.auditLogs,
            'EMPLOYEE_ADDED',
            'Employee',
            newEmployee.id,
            newEmployee.branchId,
            `Added staff account ${newEmployee.name} (${newEmployee.role}).`,
            prev.session
          ),
        ],
      }));
      addToast('success', 'Employee Added', `${newEmployee.name} (${newEmployee.role}) activated.`);
      return newEmployee;
    },
    [state.session.role, addToast]
  );

  const toggleEmployeeStatus = useCallback(
    (employeeId: string): boolean => {
      if (!guardPermission('settings:manage', 'update staff account status')) return false;
      const target = state.employees.find((e) => e.id === employeeId);
      if (!target) return false;
      const nextStatus: EmployeeAccount['status'] = target.status === 'Active' ? 'Disabled' : 'Active';
      setState((prev) => ({
        ...prev,
        employees: prev.employees.map((e) =>
          e.id === employeeId ? { ...e, status: nextStatus } : e
        ),
        auditLogs: [
          ...prev.auditLogs,
          makeAuditEntry(
            prev.auditLogs,
            'EMPLOYEE_UPDATED',
            'Employee',
            employeeId,
            target.branchId,
            `Marked staff account ${target.name} as ${nextStatus}.`,
            prev.session
          ),
        ],
      }));
      addToast('success', 'Account Updated', `${target.name} is now ${nextStatus}.`);
      return true;
    },
    [state.employees, state.session.role, addToast]
  );

  const recordExpense = useCallback(
    (input: Omit<ExpenseEntry, 'id' | 'voucherNo' | 'recordedBy'>): ExpenseEntry | null => {
      if (!guardPermission('accounting:manage', 'record expense vouchers')) return null;
      const voucherNo = `VCH-${new Date().getFullYear()}-${String(101 + state.expenses.length)}`;
      const entry: ExpenseEntry = {
        ...input,
        id: `exp_${Date.now()}`,
        voucherNo,
        recordedBy: state.session.name,
      };
      setState((prev) => ({
        ...prev,
        expenses: [entry, ...prev.expenses],
        auditLogs: [
          ...prev.auditLogs,
          makeAuditEntry(
            prev.auditLogs,
            'EXPENSE_RECORDED',
            'Expense',
            entry.id,
            entry.branchId,
            `Recorded expense voucher ${voucherNo} (${entry.category}) — ₹${entry.amount.toLocaleString('en-IN')}.`,
            prev.session
          ),
        ],
      }));
      addToast('success', 'Expense Posted', `Voucher ${voucherNo} added to ledger.`);
      return entry;
    },
    [state.expenses.length, state.session, addToast]
  );

  const updatePlatformSettings = useCallback(
    (patch: Partial<PlatformSettings>): boolean => {
      if (!guardPermission('settings:manage', 'update platform settings')) return false;
      setState((prev) => ({
        ...prev,
        platformSettings: { ...prev.platformSettings, ...patch },
        auditLogs: [
          ...prev.auditLogs,
          makeAuditEntry(
            prev.auditLogs,
            'SETTINGS_UPDATED',
            'Settings',
            'platform_settings',
            'ALL',
            `Updated system configuration (${Object.keys(patch).join(', ')}).`,
            prev.session
          ),
        ],
      }));
      addToast('success', 'Configuration Saved', 'System settings updated and audited.');
      return true;
    },
    [state.session.role, addToast]
  );

  const markNotificationRead = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
    }));
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, read: true })),
    }));
    addToast('info', 'All Notifications Marked Read');
  }, [addToast]);

  const updateNotificationPrefs = useCallback(
    (prefs: NotificationPreferences) => {
      setState((prev) => ({ ...prev, notificationPrefs: prefs }));
      addToast('success', 'Preferences Saved', 'Notification thresholds and channels updated.');
    },
    [addToast]
  );

  const logExportAudit = useCallback(
    (summary: string, entityType: AuditLogEntry['entityType'] = 'Report') => {
      setState((prev) => ({
        ...prev,
        auditLogs: [
          ...prev.auditLogs,
          makeAuditEntry(
            prev.auditLogs,
            'EXPORT_GENERATED',
            entityType,
            `exp_${Date.now()}`,
            prev.session.assignedBranchId,
            summary,
            prev.session
          ),
        ],
      }));
    },
    []
  );

  const resetWorkspaceData = useCallback(() => {
    if (!guardPermission('settings:manage', 'reset workspace data')) return;
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem('arthachit_platform_state_v1');
    setState(getDefaultState());
    addToast('info', 'Workspace Restored', 'Financial ledger and operational records restored to baseline.');
  }, [state.session.role, addToast]);

  return (
    <AppContext.Provider
      value={{
        ...state,
        theme,
        setTheme,
        toggleTheme,
        activeRoute,
        selectedCustomerId,
        selectedGroupId,
        selectedAgentId,
        selectedBranchId,
        navigate,
        isLoadingView,
        triggerViewSkeleton,
        toasts,
        addToast,
        dismissToast,
        can,
        switchRole,
        addCustomer,
        updateCustomer,
        addCustomerDocument,
        verifyCustomerDocument,
        bulkUpdateCustomerStatus,
        sendBulkPaymentReminders,
        createChitGroup,
        updateChitGroup,
        enrollMemberInGroup,
        removeMemberFromGroup,
        recordPayment,
        requestTransactionCorrection,
        scheduleAuction,
        logAuctionBid,
        conductAuction,
        processApproval,
        addBranch,
        addAgent,
        addEmployee,
        toggleEmployeeStatus,
        recordExpense,
        updatePlatformSettings,
        markNotificationRead,
        markAllNotificationsRead,
        updateNotificationPrefs,
        logExportAudit,
        resetWorkspaceData,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
