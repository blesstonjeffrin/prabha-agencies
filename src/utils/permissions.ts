import { UserRole } from '../types/chitfund';

export type Permission =
  | 'customer:create'
  | 'customer:edit'
  | 'customer:bulk_action'
  | 'kyc:verify'
  | 'group:create'
  | 'group:edit'
  | 'group:enroll'
  | 'group:remove_member'
  | 'payment:record'
  | 'payment:request_correction'
  | 'payment:reverse_direct'
  | 'auction:schedule'
  | 'auction:conduct'
  | 'approval:review'
  | 'branch:manage'
  | 'accounting:manage'
  | 'report:export'
  | 'settings:manage';

export const ROLE_PERMISSIONS: Record<UserRole, Permission[]> = {
  'Super Admin': [
    'customer:create',
    'customer:edit',
    'customer:bulk_action',
    'kyc:verify',
    'group:create',
    'group:edit',
    'group:enroll',
    'group:remove_member',
    'payment:record',
    'payment:request_correction',
    'payment:reverse_direct',
    'auction:schedule',
    'auction:conduct',
    'approval:review',
    'branch:manage',
    'accounting:manage',
    'report:export',
    'settings:manage',
  ],
  'Branch Manager': [
    'customer:create',
    'customer:edit',
    'customer:bulk_action',
    'kyc:verify',
    'group:create',
    'group:edit',
    'group:enroll',
    'group:remove_member',
    'payment:record',
    'payment:request_correction',
    'auction:schedule',
    'auction:conduct',
    'approval:review',
    'accounting:manage',
    'report:export',
  ],
  'Collection Agent': [
    'customer:create',
    'payment:record',
    'payment:request_correction',
    'report:export',
  ],
  Auditor: ['report:export'],
};

export const ROLE_DESCRIPTIONS: Record<UserRole, string> = {
  'Super Admin': 'Full operational governance across all branches, approvals, ledger corrections, accounting, and RBAC settings.',
  'Branch Manager': 'Manages branch subscribers, chit groups, auctions, collections, expenses, and branch-level approvals.',
  'Collection Agent': 'Records subscriber installments, views overdue queues, issues receipts, and requests corrections.',
  Auditor: 'Read-only financial compliance role with full access to immutable audit logs, ledgers, accounting statements, and regulatory exports.',
};

export function canPerform(role: UserRole, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role]?.includes(permission) ?? false;
}
