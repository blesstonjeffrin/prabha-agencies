export type UserRole = 'Super Admin' | 'Branch Manager' | 'Collection Agent' | 'Auditor';

export type NavRoute =
  | 'dashboard'
  | 'customers'
  | 'customer-360'
  | 'chit-groups'
  | 'auctions'
  | 'collections'
  | 'payments'
  | 'approvals'
  | 'agents'
  | 'branches'
  | 'employees'
  | 'accounting'
  | 'expenses'
  | 'reports'
  | 'notifications'
  | 'documents'
  | 'audit-ledger'
  | 'settings';

export type ThemeMode = 'light' | 'dark';

export interface UserSession {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  assignedBranchId: string | 'ALL';
}

export interface Agent {
  id: string;
  agentCode: string;
  name: string;
  phone: string;
  email: string;
  branchId: string;
  monthlyTarget: number;
  commissionRatePct: number;
  status: 'Active' | 'Inactive';
  joinedAt: string;
}

export interface EmployeeAccount {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  branchId: string | 'ALL';
  status: 'Active' | 'Disabled';
  lastActiveAt: string;
}

export interface Branch {
  id: string;
  code: string;
  name: string;
  city: string;
  state: string;
  managerName: string;
  phone: string;
  monthlyTarget: number;
  monthlyExpenses: number;
  employeeCount: number;
  status: 'Active' | 'Inactive';
  openedAt: string;
}

export type KycStatus = 'Verified' | 'Pending' | 'Incomplete';
export type CustomerStanding = 'Regular' | 'Watchlist' | 'Overdue';

export interface CustomerDocument {
  id: string;
  title: string;
  type: 'PAN Card' | 'Aadhaar Card' | 'Address Proof' | 'Chit Agreement' | 'Bank Mandate' | 'Customer Agreement' | 'Supporting Document';
  referenceNumber: string;
  uploadedAt: string;
  status: 'Verified' | 'Pending Review' | 'Rejected';
  verifiedBy?: string;
}

export interface Customer {
  id: string;
  customerCode: string;
  fullName: string;
  phone: string;
  email: string;
  panNumber: string;
  aadhaarMasked: string;
  address: string;
  city: string;
  branchId: string;
  assignedAgentId?: string;
  occupation: string;
  monthlyIncome: number;
  nomineeName: string;
  nomineeRelation: string;
  guarantorName: string;
  guarantorPhone: string;
  kycStatus: KycStatus;
  standing: CustomerStanding;
  status: 'Active' | 'Suspended';
  joinedAt: string;
  documents: CustomerDocument[];
}

export type ChitGroupStatus = 'Active' | 'Forming' | 'Completed';

export interface ChitGroup {
  id: string;
  groupCode: string;
  name: string;
  branchId: string;
  chitValue: number;
  durationMonths: number;
  memberCapacity: number;
  monthlyInstallment: number;
  foremanCommissionPct: number;
  maxDiscountPct: number;
  currentInstallment: number;
  startDate: string;
  endDate: string;
  nextAuctionDate: string;
  status: ChitGroupStatus;
}

export interface ChitMembership {
  id: string;
  customerId: string;
  groupId: string;
  ticketNumber: number;
  joinedAt: string;
  isPrized: boolean;
  prizedInstallment?: number;
  paidInstallments: number;
  overdueMonths: number;
  overdueAmount: number;
  totalPaid: number;
  totalDividendEarned: number;
  status: 'Active' | 'Defaulted' | 'Closed';
}

export type PaymentMode = 'UPI' | 'NEFT/RTGS' | 'Cash' | 'Cheque';
export type TransactionStatus = 'Settled' | 'Pending Verification' | 'Failed' | 'Reversed' | 'Adjustment';
export type TransactionType = 'Collection' | 'Payout' | 'Reversal' | 'Adjustment';

export interface Transaction {
  id: string;
  receiptNumber: string;
  customerId: string;
  groupId: string;
  membershipId: string;
  branchId: string;
  collectorAgentId?: string;
  installmentNumber: number;
  grossAmount: number;
  dividendAdjusted: number;
  lateFee: number;
  netAmount: number;
  paymentMode: PaymentMode;
  referenceNo: string;
  date: string;
  status: TransactionStatus;
  type: TransactionType;
  linkedTransactionId?: string;
  correctionReason?: string;
  remarks?: string;
  recordedBy: string;
  createdAt: string;
  checksum: string;
}

export interface AuctionBid {
  id: string;
  membershipId: string;
  customerId: string;
  bidDiscountAmount: number;
  timestamp: string;
}

export type AuctionStatus = 'Scheduled' | 'Completed' | 'Cancelled';

export interface AuctionRecord {
  id: string;
  auctionCode: string;
  groupId: string;
  branchId: string;
  installmentNumber: number;
  scheduledDate: string;
  conductedAt?: string;
  chitValue: number;
  winnerCustomerId?: string;
  winnerMembershipId?: string;
  bidDiscountAmount: number;
  foremanCommission: number;
  distributableDividend: number;
  dividendPerMember: number;
  prizePayable: number;
  bids?: AuctionBid[];
  status: AuctionStatus;
  conductedBy?: string;
}

export type ApprovalType = 'Auction Payout' | 'Payment Reversal' | 'Payment Adjustment' | 'High-Value Collection';
export type ApprovalStatus = 'Pending' | 'Approved' | 'Rejected';

export interface ApprovalRequest {
  id: string;
  requestCode: string;
  type: ApprovalType;
  branchId: string;
  entityId: string;
  customerId?: string;
  groupId?: string;
  amount: number;
  reason: string;
  requestedBy: string;
  requestedAt: string;
  status: ApprovalStatus;
  reviewedBy?: string;
  reviewedAt?: string;
  reviewNotes?: string;
}

export interface ExpenseEntry {
  id: string;
  voucherNo: string;
  date: string;
  branchId: string;
  category: 'Branch Rent & Utilities' | 'Staff Salaries' | 'Agent Commission' | 'Legal & Stamp Duty' | 'Operations';
  description: string;
  amount: number;
  recordedBy: string;
}

export interface AuditLogEntry {
  id: string;
  seq: number;
  timestamp: string;
  actorName: string;
  actorRole: UserRole;
  branchId: string;
  action:
    | 'CUSTOMER_CREATED'
    | 'CUSTOMER_UPDATED'
    | 'KYC_VERIFIED'
    | 'GROUP_CREATED'
    | 'GROUP_UPDATED'
    | 'MEMBER_ENROLLED'
    | 'MEMBER_REMOVED'
    | 'PAYMENT_RECORDED'
    | 'CORRECTION_REQUESTED'
    | 'TRANSACTION_REVERSED'
    | 'TRANSACTION_ADJUSTED'
    | 'AUCTION_SCHEDULED'
    | 'AUCTION_BID_LOGGED'
    | 'AUCTION_FINALIZED'
    | 'APPROVAL_GRANTED'
    | 'APPROVAL_REJECTED'
    | 'BRANCH_CREATED'
    | 'EMPLOYEE_ADDED'
    | 'EMPLOYEE_UPDATED'
    | 'EXPENSE_RECORDED'
    | 'SETTINGS_UPDATED'
    | 'EXPORT_GENERATED';
  entityType: 'Customer' | 'ChitGroup' | 'Membership' | 'Transaction' | 'Auction' | 'Approval' | 'Branch' | 'Employee' | 'Expense' | 'Settings' | 'Report';
  entityId: string;
  summary: string;
  prevHash: string;
  hash: string;
}

export type NotificationCategory = 'Payments' | 'Auctions' | 'Approvals' | 'System';

export interface AppNotification {
  id: string;
  category: NotificationCategory;
  title: string;
  message: string;
  createdAt: string;
  read: boolean;
  targetRoute?: NavRoute;
  targetId?: string;
  priority: 'Normal' | 'High' | 'Urgent';
}

export interface NotificationPreferences {
  inAppPayments: boolean;
  inAppAuctions: boolean;
  inAppApprovals: boolean;
  inAppSystem: boolean;
  overdueThresholdDays: number;
  auctionLeadHours: number;
  highValueApprovalThreshold: number;
  digestFrequency: 'Realtime' | 'Daily' | 'Weekly';
}

export interface PlatformSettings {
  companyName: string;
  cinNumber: string;
  gstNumber: string;
  registeredAddress: string;
  supportEmail: string;
  defaultForemanCommissionPct: number;
  defaultMaxDiscountPct: number;
  lateFeeGraceDays: number;
  lateFeePenaltyPct: number;
  enabledModes: PaymentMode[];
  require2FAForPayouts: boolean;
  sessionTimeoutMinutes: number;
  autoBackupEnabled: boolean;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  title: string;
  description?: string;
}
