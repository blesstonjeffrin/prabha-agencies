import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  Check,
  CreditCard,
  Download,
  Edit3,
  FileText,
  Layers,
  Plus,
  Receipt,
  User,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Customer, CustomerDocument, Transaction } from '../types/chitfund';
import { exportReceiptToPDF } from '../utils/exporters';
import { formatDate, formatDateTime, formatINR } from '../utils/formatters';
import { EmptyState } from '../components/ui/EmptyState';
import { StatusBadge } from '../components/ui/StatusBadge';

interface Customer360PageProps {
  onEditCustomer: (customer: Customer) => void;
  onRecordPayment: (customerId: string, membershipId?: string) => void;
  onPreviewReceipt: (tx: Transaction) => void;
}

type ProfileTab =
  | 'overview'
  | 'personal'
  | 'kyc'
  | 'memberships'
  | 'payments'
  | 'receipts'
  | 'outstanding'
  | 'timeline';

export const Customer360Page: React.FC<Customer360PageProps> = ({
  onEditCustomer,
  onRecordPayment,
  onPreviewReceipt,
}) => {
  const {
    selectedCustomerId,
    customers,
    branches,
    agents,
    groups,
    memberships,
    transactions,
    auctions,
    auditLogs,
    navigate,
    can,
    addCustomerDocument,
    verifyCustomerDocument,
    logExportAudit,
  } = useApp();

  const [activeTab, setActiveTab] = useState<ProfileTab>('overview');
  const [docTitle, setDocTitle] = useState('');
  const [docType, setDocType] = useState<CustomerDocument['type']>('Address Proof');
  const [docRef, setDocRef] = useState('');

  const customer = customers.find((c) => c.id === selectedCustomerId) ?? customers[0];

  const customerMemberships = useMemo(
    () => (customer ? memberships.filter((m) => m.customerId === customer.id) : []),
    [customer, memberships]
  );

  const customerTransactions = useMemo(
    () =>
      customer
        ? transactions
            .filter((t) => t.customerId === customer.id)
            .sort((a, b) => b.date.localeCompare(a.date))
        : [],
    [customer, transactions]
  );

  const customerAuctions = useMemo(() => {
    if (!customer) return [];
    const groupIds = new Set(customerMemberships.map((m) => m.groupId));
    return auctions
      .filter((a) => groupIds.has(a.groupId))
      .sort((a, b) => b.scheduledDate.localeCompare(a.scheduledDate));
  }, [customer, customerMemberships, auctions]);

  const timelineEvents = useMemo(() => {
    if (!customer) return [];
    const events: Array<{ id: string; timestamp: string; kind: string; title: string; detail: string }> = [];

    customerTransactions.forEach((tx) => {
      events.push({
        id: `ev_tx_${tx.id}`,
        timestamp: tx.createdAt || tx.date,
        kind: tx.status,
        title: `${tx.type} ${tx.receiptNumber} (${formatINR(tx.netAmount)})`,
        detail: `${tx.paymentMode} · Ref ${tx.referenceNo} · Recorded by ${tx.recordedBy}`,
      });
    });

    customer.documents.forEach((doc) => {
      events.push({
        id: `ev_doc_${doc.id}`,
        timestamp: doc.uploadedAt,
        kind: doc.status,
        title: `KYC Document: ${doc.title}`,
        detail: `${doc.type} · Ref ${doc.referenceNumber}${doc.verifiedBy ? ` · Verified by ${doc.verifiedBy}` : ''}`,
      });
    });

    auditLogs
      .filter(
        (l) =>
          l.entityId === customer.id ||
          l.summary.toLowerCase().includes(customer.fullName.toLowerCase()) ||
          l.summary.includes(customer.customerCode)
      )
      .forEach((l) => {
        events.push({
          id: `ev_aud_${l.id}`,
          timestamp: l.timestamp,
          kind: l.entityType,
          title: l.action.replace(/_/g, ' '),
          detail: `${l.summary} (${l.actorName})`,
        });
      });

    return events.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
  }, [customer, customerTransactions, auditLogs]);

  if (!customer) {
    return (
      <EmptyState
        icon={User}
        title="Customer Not Found"
        description="Select a customer from the Customers directory to inspect their 360° profile."
        actionLabel="Back to Customers"
        onAction={() => navigate('customers')}
      />
    );
  }

  const branch = branches.find((b) => b.id === customer.branchId);
  const agent = agents.find((a) => a.id === customer.assignedAgentId);
  const totalPaid = customerMemberships.reduce((acc, m) => acc + m.totalPaid, 0);
  const totalDividend = customerMemberships.reduce((acc, m) => acc + m.totalDividendEarned, 0);
  const totalOverdue = customerMemberships.reduce((acc, m) => acc + m.overdueAmount, 0);
  const overdueMemberships = customerMemberships.filter((m) => m.overdueAmount > 0);

  const tabs: Array<{ id: ProfileTab; label: string; count?: number }> = [
    { id: 'overview', label: 'Overview' },
    { id: 'personal', label: 'Personal Information' },
    { id: 'kyc', label: 'KYC Documents', count: customer.documents.length },
    { id: 'memberships', label: 'Chit Memberships', count: customerMemberships.length },
    { id: 'payments', label: 'Payment History', count: customerTransactions.length },
    { id: 'receipts', label: 'Receipts', count: customerTransactions.length },
    { id: 'outstanding', label: 'Outstanding Balance', count: overdueMemberships.length },
    { id: 'timeline', label: 'Activity Timeline', count: timelineEvents.length },
  ];

  const handleAddDoc = (e: React.FormEvent) => {
    e.preventDefault();
    if (!docTitle.trim() || !docRef.trim()) return;
    addCustomerDocument(customer.id, {
      title: docTitle.trim(),
      type: docType,
      referenceNumber: docRef.trim(),
    });
    setDocTitle('');
    setDocRef('');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex items-start gap-3">
          <button
            type="button"
            onClick={() => navigate('customers')}
            aria-label="Back to Customers"
            className="mt-0.5 rounded-[7px] border border-[var(--border-default)] bg-[var(--bg-card)] p-2 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-heading)]"
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={1.75} />
          </button>
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-[24px] leading-tight font-semibold tracking-[-0.02em] text-[var(--text-heading)] sm:text-[26px]">
                {customer.fullName}
              </h1>
              <StatusBadge status={customer.kycStatus} />
              <StatusBadge status={customer.status === 'Suspended' ? 'Suspended' : customer.standing} />
            </div>
            <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
              {customer.customerCode} · {branch?.name ?? '—'} · Agent: {agent?.name ?? 'Direct'} · Joined{' '}
              {formatDate(customer.joinedAt)}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {can('customer:edit') && (
            <button
              type="button"
              onClick={() => onEditCustomer(customer)}
              className="inline-flex h-[38px] items-center gap-1.5 rounded-[7px] border border-[var(--border-default)] bg-[var(--bg-card)] px-3.5 text-[13px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
            >
              <Edit3 className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span>Edit Profile</span>
            </button>
          )}
          {can('payment:record') && (
            <button
              type="button"
              onClick={() => onRecordPayment(customer.id, customerMemberships[0]?.id)}
              className="inline-flex h-[38px] items-center gap-1.5 rounded-[7px] bg-[var(--color-primary)] px-4 text-[13px] font-medium text-white hover:bg-[var(--color-primary-hover)]"
            >
              <CreditCard className="h-4 w-4" strokeWidth={1.75} />
              <span>Record Payment</span>
            </button>
          )}
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-card)] p-4 shadow-[var(--shadow-card)]">
          <p className="text-[12px] font-medium text-[var(--text-secondary)]">Active Chit Tickets</p>
          <p className="mt-1.5 font-mono text-[22px] font-semibold tabular-nums text-[var(--text-primary)]">
            {customerMemberships.length}
          </p>
        </div>
        <div className="rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-card)] p-4 shadow-[var(--shadow-card)]">
          <p className="text-[12px] font-medium text-[var(--text-secondary)]">Cumulative Paid</p>
          <p className="mt-1.5 font-mono text-[22px] font-semibold tabular-nums text-[var(--text-primary)]">
            {formatINR(totalPaid)}
          </p>
        </div>
        <div className="rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-card)] p-4 shadow-[var(--shadow-card)]">
          <p className="text-[12px] font-medium text-[var(--text-secondary)]">Total Dividend Earned</p>
          <p className="mt-1.5 font-mono text-[22px] font-semibold tabular-nums text-[var(--color-success)]">
            {formatINR(totalDividend)}
          </p>
        </div>
        <div className="rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-card)] p-4 shadow-[var(--shadow-card)]">
          <p className="text-[12px] font-medium text-[var(--text-secondary)]">Outstanding Balance</p>
          <p
            className={`mt-1.5 font-mono text-[22px] font-semibold tabular-nums ${
              totalOverdue > 0 ? 'text-[var(--color-danger)]' : 'text-[var(--text-primary)]'
            }`}
          >
            {formatINR(totalOverdue)}
          </p>
        </div>
      </div>

      {/* 8-Tab Navigation */}
      <div className="flex flex-wrap items-center gap-1 overflow-x-auto border-b border-[var(--border-default)]">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`whitespace-nowrap border-b-2 px-3.5 py-2.5 text-[13px] font-medium transition-colors ${
              activeTab === tab.id
                ? 'border-[var(--color-primary)] text-[var(--color-primary)]'
                : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            {tab.label}
            {tab.count !== undefined && (
              <span className="ml-1.5 font-mono text-[11px] text-[var(--text-muted)]">
                ({tab.count})
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Tab 1: Overview */}
      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <section className="rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-card)] p-5 shadow-[var(--shadow-card)] lg:col-span-2">
            <h2 className="text-[15px] font-semibold text-[var(--text-primary)]">
              Enrolled Chit Pools & Auction Participation
            </h2>
            <div className="mt-4 space-y-3">
              {customerMemberships.map((m) => {
                const grp = groups.find((g) => g.id === m.groupId);
                return (
                  <div
                    key={m.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-[8px] border border-[var(--border-divider)] bg-[var(--bg-subtle)] p-4"
                  >
                    <div>
                      <p className="text-[14px] font-semibold text-[var(--text-primary)]">
                        {grp?.name ?? m.groupId}{' '}
                        <span className="font-mono text-[12px] text-[var(--text-secondary)]">
                          ({grp?.groupCode} · Ticket #{m.ticketNumber})
                        </span>
                      </p>
                      <p className="mt-1 text-[12px] text-[var(--text-secondary)]">
                        Paid {m.paidInstallments}/{grp?.durationMonths} installments · Total Paid{' '}
                        {formatINR(m.totalPaid)} · Dividend Earned {formatINR(m.totalDividendEarned)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge status={m.isPrized ? 'Completed' : 'Active'} />
                      {can('payment:record') && (
                        <button
                          type="button"
                          onClick={() => onRecordPayment(customer.id, m.id)}
                          className="h-8 rounded-[7px] bg-[var(--color-primary)] px-3 text-[12px] font-medium text-white hover:bg-[var(--color-primary-hover)]"
                        >
                          Collect
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
              {customerAuctions.length > 0 && (
                <div className="pt-2">
                  <p className="text-[12px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                    Recent Group Auctions
                  </p>
                  <div className="mt-2 divide-y divide-[var(--border-divider)] rounded-[8px] border border-[var(--border-divider)]">
                    {customerAuctions.slice(0, 3).map((auc) => (
                      <div key={auc.id} className="flex items-center justify-between px-3.5 py-2.5 text-[12.5px]">
                        <span>
                          <strong className="font-mono">{auc.auctionCode}</strong> · Inst #{auc.installmentNumber} ·{' '}
                          {formatDate(auc.conductedAt ?? auc.scheduledDate)}
                        </span>
                        <span className="font-mono tabular-nums text-[var(--color-success)]">
                          {auc.dividendPerMember ? `Dividend ${formatINR(auc.dividendPerMember)}` : 'Scheduled'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </section>

          <section className="rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-card)] p-5 shadow-[var(--shadow-card)]">
            <h2 className="text-[15px] font-semibold text-[var(--text-primary)]">
              Subscriber Quick Summary
            </h2>
            <dl className="mt-4 space-y-3 text-[13px]">
              <div className="flex justify-between">
                <dt className="text-[var(--text-secondary)]">Mobile</dt>
                <dd className="font-medium text-[var(--text-primary)]">{customer.phone}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[var(--text-secondary)]">Email</dt>
                <dd className="truncate pl-4 font-medium text-[var(--text-primary)]">{customer.email}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[var(--text-secondary)]">PAN</dt>
                <dd className="font-mono font-medium text-[var(--text-primary)]">{customer.panNumber}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[var(--text-secondary)]">Nominee</dt>
                <dd className="font-medium text-[var(--text-primary)]">{customer.nomineeName}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[var(--text-secondary)]">Guarantor</dt>
                <dd className="font-medium text-[var(--text-primary)]">{customer.guarantorName}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[var(--text-secondary)]">Assigned Agent</dt>
                <dd className="font-medium text-[var(--text-primary)]">{agent?.name ?? 'Branch Direct'}</dd>
              </div>
            </dl>
          </section>
        </div>
      )}

      {/* Tab 2: Personal Information */}
      {activeTab === 'personal' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <section className="rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-card)] p-5 shadow-[var(--shadow-card)]">
            <h2 className="text-[15px] font-semibold text-[var(--text-primary)]">
              Identity & Contact Information
            </h2>
            <dl className="mt-4 grid grid-cols-1 gap-4 text-[13.5px] sm:grid-cols-2">
              <div>
                <dt className="text-[12px] text-[var(--text-secondary)]">Customer ID</dt>
                <dd className="mt-0.5 font-mono font-medium text-[var(--text-primary)]">{customer.customerCode}</dd>
              </div>
              <div>
                <dt className="text-[12px] text-[var(--text-secondary)]">PAN Number</dt>
                <dd className="mt-0.5 font-mono font-medium text-[var(--text-primary)]">{customer.panNumber}</dd>
              </div>
              <div>
                <dt className="text-[12px] text-[var(--text-secondary)]">Aadhaar Reference</dt>
                <dd className="mt-0.5 font-mono text-[var(--text-primary)]">{customer.aadhaarMasked}</dd>
              </div>
              <div>
                <dt className="text-[12px] text-[var(--text-secondary)]">Email</dt>
                <dd className="mt-0.5 truncate text-[var(--text-primary)]">{customer.email}</dd>
              </div>
              <div>
                <dt className="text-[12px] text-[var(--text-secondary)]">Occupation</dt>
                <dd className="mt-0.5 text-[var(--text-primary)]">{customer.occupation}</dd>
              </div>
              <div>
                <dt className="text-[12px] text-[var(--text-secondary)]">Declared Monthly Income</dt>
                <dd className="mt-0.5 font-mono text-[var(--text-primary)]">{formatINR(customer.monthlyIncome)}</dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-[12px] text-[var(--text-secondary)]">Registered Address</dt>
                <dd className="mt-0.5 text-[var(--text-primary)]">
                  {customer.address}, {customer.city}
                </dd>
              </div>
            </dl>
          </section>

          <section className="rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-card)] p-5 shadow-[var(--shadow-card)]">
            <h2 className="text-[15px] font-semibold text-[var(--text-primary)]">
              Nominee, Guarantor & Branch Coverage
            </h2>
            <dl className="mt-4 grid grid-cols-1 gap-4 text-[13.5px] sm:grid-cols-2">
              <div>
                <dt className="text-[12px] text-[var(--text-secondary)]">Nominee Full Name</dt>
                <dd className="mt-0.5 font-medium text-[var(--text-primary)]">{customer.nomineeName}</dd>
              </div>
              <div>
                <dt className="text-[12px] text-[var(--text-secondary)]">Relationship</dt>
                <dd className="mt-0.5 text-[var(--text-primary)]">{customer.nomineeRelation}</dd>
              </div>
              <div>
                <dt className="text-[12px] text-[var(--text-secondary)]">Surety / Guarantor</dt>
                <dd className="mt-0.5 font-medium text-[var(--text-primary)]">{customer.guarantorName}</dd>
              </div>
              <div>
                <dt className="text-[12px] text-[var(--text-secondary)]">Guarantor Contact</dt>
                <dd className="mt-0.5 font-mono text-[var(--text-primary)]">{customer.guarantorPhone}</dd>
              </div>
              <div>
                <dt className="text-[12px] text-[var(--text-secondary)]">Home Branch</dt>
                <dd className="mt-0.5 text-[var(--text-primary)]">
                  {branch?.name} ({branch?.code})
                </dd>
              </div>
              <div>
                <dt className="text-[12px] text-[var(--text-secondary)]">Assigned Collection Agent</dt>
                <dd className="mt-0.5 text-[var(--text-primary)]">
                  {agent ? `${agent.name} (${agent.agentCode})` : 'Branch Direct'}
                </dd>
              </div>
            </dl>
          </section>
        </div>
      )}

      {/* Tab 3: KYC Documents */}
      {activeTab === 'kyc' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="overflow-hidden rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-card)] shadow-[var(--shadow-card)] lg:col-span-2">
            <div className="border-b border-[var(--border-divider)] px-5 py-4">
              <h2 className="text-[15px] font-semibold text-[var(--text-primary)]">
                KYC & Compliance Documents
              </h2>
            </div>
            <div className="divide-y divide-[var(--border-divider)]">
              {customer.documents.map((doc) => (
                <div key={doc.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
                  <div className="flex items-start gap-3">
                    <FileText className="mt-0.5 h-4 w-4 text-[var(--text-muted)]" strokeWidth={1.75} />
                    <div>
                      <p className="text-[13.5px] font-medium text-[var(--text-primary)]">{doc.title}</p>
                      <p className="text-[12px] text-[var(--text-secondary)]">
                        {doc.type} · Ref {doc.referenceNumber} · Uploaded {formatDate(doc.uploadedAt)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={doc.status} />
                    {can('kyc:verify') && doc.status !== 'Verified' && (
                      <button
                        type="button"
                        onClick={() => verifyCustomerDocument(customer.id, doc.id, 'Verified')}
                        title="Verify document"
                        className="rounded-[7px] bg-[var(--color-success-bg)] p-1.5 text-[var(--color-success)]"
                      >
                        <Check className="h-3.5 w-3.5" strokeWidth={2} />
                      </button>
                    )}
                    {can('kyc:verify') && doc.status === 'Pending Review' && (
                      <button
                        type="button"
                        onClick={() => verifyCustomerDocument(customer.id, doc.id, 'Rejected')}
                        title="Reject document"
                        className="rounded-[7px] bg-[var(--color-danger-bg)] p-1.5 text-[var(--color-danger)]"
                      >
                        <X className="h-3.5 w-3.5" strokeWidth={2} />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {can('customer:create') && (
            <form
              onSubmit={handleAddDoc}
              className="rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-card)] p-5 shadow-[var(--shadow-card)]"
            >
              <h3 className="text-[15px] font-semibold text-[var(--text-primary)]">Log KYC Document</h3>
              <div className="mt-4 space-y-3">
                <div>
                  <label className="block text-[12px] font-medium text-[var(--text-primary)]">
                    Document Type
                  </label>
                  <select
                    value={docType}
                    onChange={(e) => setDocType(e.target.value as CustomerDocument['type'])}
                    className="mt-1 h-10 w-full rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-input)] px-3 text-[13px] text-[var(--text-primary)]"
                  >
                    <option value="PAN Card">PAN Card</option>
                    <option value="Aadhaar Card">Aadhaar Card</option>
                    <option value="Address Proof">Address Proof</option>
                    <option value="Chit Agreement">Chit Agreement</option>
                    <option value="Bank Mandate">Bank Mandate</option>
                    <option value="Customer Agreement">Customer Agreement</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[12px] font-medium text-[var(--text-primary)]">
                    Document Title
                  </label>
                  <input
                    type="text"
                    required
                    value={docTitle}
                    onChange={(e) => setDocTitle(e.target.value)}
                    placeholder="e.g. Utility Bill Oct 2026"
                    className="mt-1 h-10 w-full rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-input)] px-3 text-[13px] text-[var(--text-primary)]"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-medium text-[var(--text-primary)]">
                    Reference Number
                  </label>
                  <input
                    type="text"
                    required
                    value={docRef}
                    onChange={(e) => setDocRef(e.target.value)}
                    placeholder="e.g. DOC-99124"
                    className="mt-1 h-10 w-full rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-input)] px-3 font-mono text-[13px] text-[var(--text-primary)]"
                  />
                </div>
                <button
                  type="submit"
                  className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-[8px] bg-[var(--color-primary)] px-4 text-[13px] font-medium text-white hover:bg-[var(--color-primary-hover)]"
                >
                  <Plus className="h-4 w-4" strokeWidth={2} />
                  Add Document Record
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* Tab 4: Chit Memberships */}
      {activeTab === 'memberships' && (
        <div className="overflow-hidden rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-card)] shadow-[var(--shadow-card)]">
          {customerMemberships.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={Layers}
                title="No Chit Memberships"
                description="Enroll this subscriber into a chit group from the Chit Groups workspace."
                actionLabel="Open Chit Groups"
                onAction={() => navigate('chit-groups')}
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[13.5px]">
                <thead>
                  <tr className="border-b border-[var(--border-default)] bg-[var(--bg-table-head)] text-[12px] font-medium text-[var(--text-secondary)]">
                    <th className="px-5 py-3">Chit Group</th>
                    <th className="px-4 py-3 text-right">Ticket #</th>
                    <th className="px-4 py-3">Prize Status</th>
                    <th className="px-4 py-3 text-right">Installments Paid</th>
                    <th className="px-4 py-3 text-right">Total Paid</th>
                    <th className="px-4 py-3 text-right">Overdue</th>
                    <th className="px-5 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-divider)]">
                  {customerMemberships.map((m) => {
                    const grp = groups.find((g) => g.id === m.groupId);
                    return (
                      <tr key={m.id} className="h-12 hover:bg-[var(--bg-subtle)]">
                        <td className="px-5 py-3">
                          <button
                            type="button"
                            onClick={() => grp && navigate('chit-groups', { groupId: grp.id })}
                            className="font-semibold text-[var(--text-primary)] hover:text-[var(--color-primary)] hover:underline"
                          >
                            {grp?.name ?? m.groupId}
                          </button>
                          <p className="text-[12px] text-[var(--text-secondary)]">
                            {grp?.groupCode} · Pool {formatINR(grp?.chitValue ?? 0)}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums">#{m.ticketNumber}</td>
                        <td className="px-4 py-3">
                          <StatusBadge status={m.isPrized ? 'Completed' : 'Active'} />
                          {m.isPrized && (
                            <span className="ml-2 text-[12px] text-[var(--text-secondary)]">
                              Inst #{m.prizedInstallment}
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums">
                          {m.paidInstallments} / {grp?.durationMonths ?? '—'}
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums">
                          {formatINR(m.totalPaid)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums">
                          <span
                            className={
                              m.overdueAmount > 0
                                ? 'font-semibold text-[var(--color-danger)]'
                                : 'text-[var(--text-muted)]'
                            }
                          >
                            {formatINR(m.overdueAmount)}
                          </span>
                        </td>
                        <td className="px-5 py-3 text-right">
                          {can('payment:record') && (
                            <button
                              type="button"
                              onClick={() => onRecordPayment(customer.id, m.id)}
                              className="h-8 rounded-[7px] bg-[var(--color-primary)] px-3 text-[12px] font-medium text-white hover:bg-[var(--color-primary-hover)]"
                            >
                              Pay Installment
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Tab 5: Payment History */}
      {activeTab === 'payments' && (
        <div className="overflow-hidden rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-card)] shadow-[var(--shadow-card)]">
          {customerTransactions.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={CreditCard}
                title="No Payment History"
                description="No installment collections or payouts have been recorded for this customer yet."
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[13.5px]">
                <thead>
                  <tr className="border-b border-[var(--border-default)] bg-[var(--bg-table-head)] text-[12px] font-medium text-[var(--text-secondary)]">
                    <th className="px-5 py-3">Receipt #</th>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Type</th>
                    <th className="px-4 py-3">Group / Inst</th>
                    <th className="px-4 py-3">Mode</th>
                    <th className="px-4 py-3 text-right">Net Amount</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Receipt</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-divider)]">
                  {customerTransactions.map((tx) => {
                    const grp = groups.find((g) => g.id === tx.groupId);
                    return (
                      <tr key={tx.id} className="h-12 hover:bg-[var(--bg-subtle)]">
                        <td className="px-5 py-3 font-mono text-[12.5px] font-medium text-[var(--text-primary)]">
                          {tx.receiptNumber}
                        </td>
                        <td className="px-4 py-3 text-[12.5px] text-[var(--text-secondary)]">
                          {formatDate(tx.date)}
                        </td>
                        <td className="px-4 py-3 text-[12.5px]">{tx.type}</td>
                        <td className="px-4 py-3 text-[12.5px] text-[var(--text-secondary)]">
                          {grp?.groupCode} · Inst #{tx.installmentNumber}
                        </td>
                        <td className="px-4 py-3 text-[12.5px]">{tx.paymentMode}</td>
                        <td className="px-4 py-3 text-right font-mono font-medium tabular-nums">
                          {formatINR(tx.netAmount)}
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge status={tx.status} />
                        </td>
                        <td className="px-5 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => onPreviewReceipt(tx)}
                            className="inline-flex h-8 items-center gap-1 rounded-[7px] border border-[var(--border-default)] px-2.5 text-[12px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                          >
                            <Receipt className="h-3 w-3" strokeWidth={1.75} />
                            Preview
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Tab 6: Receipts */}
      {activeTab === 'receipts' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {customerTransactions.length === 0 ? (
            <div className="col-span-full">
              <EmptyState
                icon={Receipt}
                title="No Official Receipts"
                description="Official PDF receipts appear here after payments are logged."
              />
            </div>
          ) : (
            customerTransactions.map((tx) => {
              const grp = groups.find((g) => g.id === tx.groupId);
              const br = branches.find((b) => b.id === tx.branchId);
              return (
                <div
                  key={tx.id}
                  className="flex flex-col justify-between rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-card)] p-4 shadow-[var(--shadow-card)]"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-mono text-[13px] font-semibold text-[var(--text-primary)]">
                        {tx.receiptNumber}
                      </span>
                      <StatusBadge status={tx.status} />
                    </div>
                    <p className="mt-2 font-mono text-[18px] font-semibold tabular-nums text-[var(--text-primary)]">
                      {formatINR(tx.netAmount)}
                    </p>
                    <p className="mt-1 text-[12px] text-[var(--text-secondary)]">
                      {grp?.groupCode} · Inst #{tx.installmentNumber} · {formatDate(tx.date)}
                    </p>
                    <p className="mt-0.5 font-mono text-[11px] text-[var(--text-muted)]">
                      {tx.paymentMode} · {tx.referenceNo}
                    </p>
                  </div>
                  <div className="mt-4 flex items-center gap-2 border-t border-[var(--border-divider)] pt-3">
                    <button
                      type="button"
                      onClick={() => onPreviewReceipt(tx)}
                      className="flex-1 rounded-[7px] border border-[var(--border-default)] py-1.5 text-[12px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                    >
                      Preview
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        exportReceiptToPDF(tx, customer, grp, br);
                        logExportAudit(`Downloaded receipt PDF ${tx.receiptNumber}.`, 'Transaction');
                      }}
                      className="inline-flex flex-1 items-center justify-center gap-1 rounded-[7px] bg-[var(--color-primary)] py-1.5 text-[12px] font-medium text-white hover:bg-[var(--color-primary-hover)]"
                    >
                      <Download className="h-3 w-3" strokeWidth={1.75} />
                      PDF
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Tab 7: Outstanding Balance */}
      {activeTab === 'outstanding' && (
        <div className="rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-card)] p-5 shadow-[var(--shadow-card)]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-divider)] pb-4">
            <div>
              <h2 className="text-[15px] font-semibold text-[var(--text-primary)]">
                Group-Wise Outstanding & Overdue Breakdown
              </h2>
              <p className="text-[12px] text-[var(--text-secondary)]">
                Total overdue receivables across active tickets: {formatINR(totalOverdue)}
              </p>
            </div>
          </div>
          {overdueMemberships.length === 0 ? (
            <div className="mt-4">
              <EmptyState
                icon={Check}
                title="No Outstanding Dues"
                description="All chit installments for this customer are fully current."
              />
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              {overdueMemberships.map((m) => {
                const grp = groups.find((g) => g.id === m.groupId);
                return (
                  <div
                    key={m.id}
                    className="flex flex-wrap items-center justify-between gap-4 rounded-[8px] border border-[var(--border-default)] bg-[var(--color-danger-bg)]/50 p-4"
                  >
                    <div className="flex items-start gap-3">
                      <AlertTriangle
                        className="mt-0.5 h-4 w-4 text-[var(--color-danger)]"
                        strokeWidth={1.75}
                      />
                      <div>
                        <p className="text-[14px] font-semibold text-[var(--text-primary)]">
                          {grp?.name} ({grp?.groupCode} · Ticket #{m.ticketNumber})
                        </p>
                        <p className="text-[12px] text-[var(--text-secondary)]">
                          {m.overdueMonths} installment(s) pending · Paid {m.paidInstallments}/
                          {grp?.durationMonths}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-[16px] font-semibold tabular-nums text-[var(--color-danger)]">
                        {formatINR(m.overdueAmount)}
                      </span>
                      {can('payment:record') && (
                        <button
                          type="button"
                          onClick={() => onRecordPayment(customer.id, m.id)}
                          className="h-9 rounded-[8px] bg-[var(--color-primary)] px-3.5 text-[12px] font-medium text-white hover:bg-[var(--color-primary-hover)]"
                        >
                          Collect Now
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Tab 8: Activity Timeline */}
      {activeTab === 'timeline' && (
        <div className="rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-card)] p-5 shadow-[var(--shadow-card)]">
          <div className="mb-4 flex items-center gap-2">
            <Activity className="h-4 w-4 text-[var(--color-primary)]" strokeWidth={1.75} />
            <h2 className="text-[15px] font-semibold text-[var(--text-primary)]">
              Subscriber Chronological Activity Timeline
            </h2>
          </div>
          {timelineEvents.length === 0 ? (
            <EmptyState
              icon={Activity}
              title="No Activity Recorded"
              description="Transactions, KYC actions, and audit logs for this customer appear here."
            />
          ) : (
            <div className="divide-y divide-[var(--border-divider)]">
              {timelineEvents.map((ev) => (
                <div key={ev.id} className="flex flex-wrap items-start justify-between gap-3 py-3.5">
                  <div>
                    <div className="flex items-center gap-2">
                      <StatusBadge status={ev.kind} />
                      <p className="text-[13.5px] font-semibold text-[var(--text-primary)]">
                        {ev.title}
                      </p>
                    </div>
                    <p className="mt-1 text-[12.5px] text-[var(--text-secondary)]">{ev.detail}</p>
                  </div>
                  <span className="font-mono text-[11.5px] tabular-nums text-[var(--text-muted)]">
                    {formatDateTime(ev.timestamp)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
