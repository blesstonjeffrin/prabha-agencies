/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { ChitGroup, Customer, Transaction } from './types/chitfund';
import { Sidebar } from './components/layout/Sidebar';
import { TopBar } from './components/layout/TopBar';
import { GlobalSearchModal } from './components/ui/GlobalSearchModal';
import { ToastContainer } from './components/ui/ToastContainer';
import { CustomerFormModal } from './components/modals/CustomerFormModal';
import { ChitGroupFormModal } from './components/modals/ChitGroupFormModal';
import { EnrollMemberModal } from './components/modals/EnrollMemberModal';
import { RecordPaymentModal } from './components/modals/RecordPaymentModal';
import { ReceiptPreviewModal } from './components/modals/ReceiptPreviewModal';
import { ConductAuctionModal } from './components/modals/ConductAuctionModal';
import { TransactionCorrectionModal } from './components/modals/TransactionCorrectionModal';
import { DashboardPage } from './pages/DashboardPage';
import { CustomersPage } from './pages/CustomersPage';
import { Customer360Page } from './pages/Customer360Page';
import { ChitGroupsPage } from './pages/ChitGroupsPage';
import { AuctionsPage } from './pages/AuctionsPage';
import { CollectionsPage } from './pages/CollectionsPage';
import { PaymentsPage } from './pages/PaymentsPage';
import { ApprovalsPage } from './pages/ApprovalsPage';
import { AgentsPage } from './pages/AgentsPage';
import { BranchesPage } from './pages/BranchesPage';
import { EmployeesPage } from './pages/EmployeesPage';
import { AccountingPage } from './pages/AccountingPage';
import { ExpensesPage } from './pages/ExpensesPage';
import { ReportsPage } from './pages/ReportsPage';
import { NotificationsPage } from './pages/NotificationsPage';
import { DocumentsPage } from './pages/DocumentsPage';
import { AuditLedgerPage } from './pages/AuditLedgerPage';
import { SettingsPage } from './pages/SettingsPage';

const PlatformShell: React.FC = () => {
  const { activeRoute, navigate } = useApp();

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  // Modals state
  const [customerModalOpen, setCustomerModalOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const [groupModalOpen, setGroupModalOpen] = useState(false);
  const [editingGroup, setEditingGroup] = useState<ChitGroup | null>(null);
  const [enrollGroupId, setEnrollGroupId] = useState<string | null>(null);
  const [paymentModalState, setPaymentModalState] = useState<{
    open: boolean;
    customerId?: string;
    membershipId?: string;
  }>({ open: false });
  const [receiptTx, setReceiptTx] = useState<Transaction | null>(null);
  const [conductAuctionId, setConductAuctionId] = useState<string | null>(null);
  const [correctionTx, setCorrectionTx] = useState<Transaction | null>(null);

  // Global Ctrl+K / Cmd+K shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((open) => !open);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleQuickAction = (action: 'payment' | 'customer' | 'group' | 'expense') => {
    if (action === 'payment') {
      setPaymentModalState({ open: true });
    } else if (action === 'customer') {
      setEditingCustomer(null);
      setCustomerModalOpen(true);
    } else if (action === 'group') {
      setEditingGroup(null);
      setGroupModalOpen(true);
    } else if (action === 'expense') {
      navigate('expenses');
    }
  };

  return (
    <div className="flex min-h-screen bg-[var(--bg-page)] text-[var(--text-primary)] transition-colors duration-200">
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onOpenSearch={() => setSearchOpen(true)}
          onQuickAction={handleQuickAction}
        />

        <main className="mx-auto w-full max-w-[1440px] flex-1 p-4 sm:p-7">
          {activeRoute === 'dashboard' && (
            <DashboardPage
              onOpenPaymentModal={(customerId, membershipId) =>
                setPaymentModalState({ open: true, customerId, membershipId })
              }
              onOpenAuctionModal={(auctionId) => setConductAuctionId(auctionId)}
            />
          )}
          {activeRoute === 'customers' && (
            <CustomersPage
              onAddCustomer={() => {
                setEditingCustomer(null);
                setCustomerModalOpen(true);
              }}
              onEditCustomer={(cust) => {
                setEditingCustomer(cust);
                setCustomerModalOpen(true);
              }}
            />
          )}
          {activeRoute === 'customer-360' && (
            <Customer360Page
              onEditCustomer={(cust) => {
                setEditingCustomer(cust);
                setCustomerModalOpen(true);
              }}
              onRecordPayment={(customerId, membershipId) =>
                setPaymentModalState({ open: true, customerId, membershipId })
              }
              onPreviewReceipt={(tx) => setReceiptTx(tx)}
            />
          )}
          {activeRoute === 'chit-groups' && (
            <ChitGroupsPage
              onCreateGroup={() => {
                setEditingGroup(null);
                setGroupModalOpen(true);
              }}
              onEditGroup={(grp) => {
                setEditingGroup(grp);
                setGroupModalOpen(true);
              }}
              onEnrollMember={(groupId) => setEnrollGroupId(groupId)}
              onRecordPayment={(customerId, membershipId) =>
                setPaymentModalState({ open: true, customerId, membershipId })
              }
            />
          )}
          {activeRoute === 'auctions' && (
            <AuctionsPage onConductAuction={(auctionId) => setConductAuctionId(auctionId)} />
          )}
          {activeRoute === 'collections' && (
            <CollectionsPage
              onRecordPayment={(customerId, membershipId) =>
                setPaymentModalState({ open: true, customerId, membershipId })
              }
              onPreviewReceipt={(tx) => setReceiptTx(tx)}
              onRequestCorrection={(tx) => setCorrectionTx(tx)}
            />
          )}
          {activeRoute === 'payments' && (
            <PaymentsPage
              onRecordPayment={() => setPaymentModalState({ open: true })}
              onPreviewReceipt={(tx) => setReceiptTx(tx)}
              onRequestCorrection={(tx) => setCorrectionTx(tx)}
            />
          )}
          {activeRoute === 'approvals' && <ApprovalsPage />}
          {activeRoute === 'agents' && <AgentsPage />}
          {activeRoute === 'branches' && <BranchesPage />}
          {activeRoute === 'employees' && <EmployeesPage />}
          {activeRoute === 'accounting' && <AccountingPage />}
          {activeRoute === 'expenses' && <ExpensesPage />}
          {activeRoute === 'reports' && <ReportsPage />}
          {activeRoute === 'notifications' && <NotificationsPage />}
          {activeRoute === 'documents' && <DocumentsPage />}
          {activeRoute === 'audit-ledger' && <AuditLedgerPage />}
          {activeRoute === 'settings' && <SettingsPage />}
        </main>
      </div>

      {/* Global Overlays */}
      <GlobalSearchModal
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        onQuickAction={handleQuickAction}
      />

      <CustomerFormModal
        open={customerModalOpen}
        initialCustomer={editingCustomer}
        onClose={() => setCustomerModalOpen(false)}
        onSaved={(created) => navigate('customer-360', { customerId: created.id })}
      />

      <ChitGroupFormModal
        open={groupModalOpen}
        initialGroup={editingGroup}
        onClose={() => {
          setGroupModalOpen(false);
          setEditingGroup(null);
        }}
      />

      <EnrollMemberModal groupId={enrollGroupId} onClose={() => setEnrollGroupId(null)} />

      <RecordPaymentModal
        open={paymentModalState.open}
        prefillCustomerId={paymentModalState.customerId}
        prefillMembershipId={paymentModalState.membershipId}
        onClose={() => setPaymentModalState({ open: false })}
        onSuccessReceipt={(tx) => setReceiptTx(tx)}
      />

      <ReceiptPreviewModal transaction={receiptTx} onClose={() => setReceiptTx(null)} />

      <ConductAuctionModal
        auctionId={conductAuctionId}
        onClose={() => setConductAuctionId(null)}
      />

      <TransactionCorrectionModal
        transaction={correctionTx}
        onClose={() => setCorrectionTx(null)}
      />

      <ToastContainer />
    </div>
  );
};

export default function App() {
  return (
    <AppProvider>
      <PlatformShell />
    </AppProvider>
  );
}
