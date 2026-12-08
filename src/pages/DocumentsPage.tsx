import React, { useMemo, useState } from 'react';
import { Check, CheckCircle2, Clock, FolderLock, Plus, ShieldAlert, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { CustomerDocument } from '../types/chitfund';
import { formatDate } from '../utils/formatters';
import { EmptyState } from '../components/ui/EmptyState';
import { FilterBar } from '../components/ui/FilterBar';
import { FormField, INPUT_CLASS, SELECT_CLASS } from '../components/ui/FormField';
import { PageHeader } from '../components/ui/PageHeader';
import { Pagination } from '../components/ui/Pagination';
import { StatCard } from '../components/ui/StatCard';
import { StatusBadge } from '../components/ui/StatusBadge';

const DOC_TYPES: CustomerDocument['type'][] = [
  'PAN Card',
  'Aadhaar Card',
  'Address Proof',
  'Chit Agreement',
  'Bank Mandate',
  'Customer Agreement',
  'Supporting Document',
];

const PAGE_SIZE = 10;

export const DocumentsPage: React.FC = () => {
  const { customers, branches, addCustomerDocument, verifyCustomerDocument, can, navigate } =
    useApp();

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'ALL' | CustomerDocument['type']>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | CustomerDocument['status']>('ALL');
  const [page, setPage] = useState(1);
  const [showUpload, setShowUpload] = useState(false);

  const [targetCustomerId, setTargetCustomerId] = useState(customers[0]?.id ?? '');
  const [docType, setDocType] = useState<CustomerDocument['type']>('Chit Agreement');
  const [docTitle, setDocTitle] = useState('');
  const [docRef, setDocRef] = useState('');

  const allDocs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return customers
      .flatMap((c) => {
        const br = branches.find((b) => b.id === c.branchId);
        return c.documents.map((d) => ({ doc: d, customer: c, branch: br }));
      })
      .filter(({ doc, customer }) => {
        if (typeFilter !== 'ALL' && doc.type !== typeFilter) return false;
        if (statusFilter !== 'ALL' && doc.status !== statusFilter) return false;
        if (q) {
          const hit =
            doc.title.toLowerCase().includes(q) ||
            doc.referenceNumber.toLowerCase().includes(q) ||
            customer.fullName.toLowerCase().includes(q) ||
            customer.customerCode.toLowerCase().includes(q);
          if (!hit) return false;
        }
        return true;
      });
  }, [customers, branches, search, typeFilter, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(allDocs.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedDocs = useMemo(
    () => allDocs.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [allDocs, safePage]
  );

  const counts = useMemo(() => {
    const flat = customers.flatMap((c) => c.documents);
    return {
      total: flat.length,
      verified: flat.filter((d) => d.status === 'Verified').length,
      pending: flat.filter((d) => d.status === 'Pending Review').length,
      rejected: flat.filter((d) => d.status === 'Rejected').length,
    };
  }, [customers]);

  const hasActiveFilters = search.trim() !== '' || typeFilter !== 'ALL' || statusFilter !== 'ALL';

  const clearFilters = () => {
    setSearch('');
    setTypeFilter('ALL');
    setStatusFilter('ALL');
    setPage(1);
  };

  const handleUpload = (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetCustomerId || !docTitle.trim() || !docRef.trim()) return;
    const ok = addCustomerDocument(targetCustomerId, {
      title: docTitle.trim(),
      type: docType,
      referenceNumber: docRef.trim(),
    });
    if (ok) {
      setShowUpload(false);
      setDocTitle('');
      setDocRef('');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Documents & KYC Vault"
        subtitle="Centralized repository for KYC records, chit fund agreements, NACH bank mandates, and compliance proofs."
        actions={
          can('customer:create') && (
            <button
              type="button"
              onClick={() => setShowUpload((s) => !s)}
              className="inline-flex h-[38px] items-center gap-2 whitespace-nowrap rounded-[7px] bg-[var(--color-primary)] px-4 text-[13px] font-medium text-white transition-colors hover:bg-[var(--color-primary-hover)]"
            >
              <Plus className="h-4 w-4" strokeWidth={1.75} />
              <span>Upload Document</span>
            </button>
          )
        }
      />

      {/* KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Total Vault Documents"
          value={counts.total}
          icon={FolderLock}
          tone="blue"
          helper="KYC & statutory agreements"
        />
        <StatCard
          label="Verified"
          value={counts.verified}
          icon={CheckCircle2}
          tone="success"
          helper="Compliance approved"
        />
        <StatCard
          label="Pending Review"
          value={counts.pending}
          icon={Clock}
          tone="warning"
          helper="Awaiting KYC sign-off"
        />
        <StatCard
          label="Rejected / Re-upload"
          value={counts.rejected}
          icon={ShieldAlert}
          tone="danger"
          helper="Requires subscriber update"
        />
      </div>

      {showUpload && (
        <form
          onSubmit={handleUpload}
          className="rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-card)] p-5 shadow-[var(--shadow-card)]"
        >
          <div className="flex items-center justify-between border-b border-[var(--border-divider)] pb-3">
            <h2 className="text-[15px] font-semibold text-[var(--text-heading)]">
              Register New Subscriber / Agreement Document
            </h2>
            <button
              type="button"
              onClick={() => setShowUpload(false)}
              className="rounded-[7px] p-1 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-4">
            <FormField label="Subscriber" required>
              <select
                value={targetCustomerId}
                onChange={(e) => setTargetCustomerId(e.target.value)}
                className={SELECT_CLASS}
              >
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.fullName} ({c.customerCode})
                  </option>
                ))}
              </select>
            </FormField>
            <FormField label="Document Category" required>
              <select
                value={docType}
                onChange={(e) => setDocType(e.target.value as CustomerDocument['type'])}
                className={SELECT_CLASS}
              >
                {DOC_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </FormField>
            <FormField label="Document Title" required>
              <input
                type="text"
                required
                value={docTitle}
                onChange={(e) => setDocTitle(e.target.value)}
                placeholder="e.g. Executed Chit Agreement"
                className={INPUT_CLASS}
              />
            </FormField>
            <FormField label="Reference / Filing #" required>
              <input
                type="text"
                required
                value={docRef}
                onChange={(e) => setDocRef(e.target.value)}
                placeholder="e.g. AGR-2025-8812"
                className={`${INPUT_CLASS} font-mono`}
              />
            </FormField>
          </div>
          <div className="mt-4 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowUpload(false)}
              className="h-[38px] rounded-[7px] border border-[var(--border-default)] bg-[var(--bg-card)] px-4 text-[13px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="h-[38px] rounded-[7px] bg-[var(--color-primary)] px-4 text-[13px] font-medium text-white hover:bg-[var(--color-primary-hover)]"
            >
              Add to Vault
            </button>
          </div>
        </form>
      )}

      {/* Filter Bar */}
      <FilterBar
        searchValue={search}
        onSearchChange={(val) => {
          setSearch(val);
          setPage(1);
        }}
        searchPlaceholder="Search document title, reference #, or subscriber..."
        hasActiveFilters={hasActiveFilters}
        onClearFilters={clearFilters}
      >
        <select
          aria-label="Filter by document type"
          value={typeFilter}
          onChange={(e) => {
            setTypeFilter(e.target.value as 'ALL' | CustomerDocument['type']);
            setPage(1);
          }}
          className="h-[38px] rounded-[7px] border border-[var(--border-default)] bg-[var(--bg-input)] px-3 text-[13px] text-[var(--text-primary)] focus:border-[var(--color-primary)] focus:outline-none"
        >
          <option value="ALL">All Document Categories</option>
          {DOC_TYPES.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by verification status"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value as 'ALL' | CustomerDocument['status']);
            setPage(1);
          }}
          className="h-[38px] rounded-[7px] border border-[var(--border-default)] bg-[var(--bg-input)] px-3 text-[13px] text-[var(--text-primary)] focus:border-[var(--color-primary)] focus:outline-none"
        >
          <option value="ALL">All Verification States</option>
          <option value="Verified">Verified</option>
          <option value="Pending Review">Pending Review</option>
          <option value="Rejected">Rejected</option>
        </select>
      </FilterBar>

      {/* Documents Table */}
      <section className="overflow-hidden rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-card)] shadow-[var(--shadow-card)]">
        {allDocs.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={FolderLock}
              title="No Documents Match Filters"
              description="Adjust your search or category filter, or upload a new compliance document."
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
                    <th className="px-5 py-3">Document Title</th>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3">Subscriber & Branch</th>
                    <th className="px-4 py-3">Reference #</th>
                    <th className="px-4 py-3">Uploaded</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Verification</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-divider)]">
                  {paginatedDocs.map(({ doc, customer, branch }) => (
                    <tr key={`${customer.id}_${doc.id}`} className="h-[52px] hover:bg-[var(--bg-subtle)]">
                      <td className="px-5 py-3 font-medium text-[var(--text-heading)]">
                        {doc.title}
                      </td>
                      <td className="px-4 py-3 text-[12.5px] text-[var(--text-secondary)]">
                        {doc.type}
                      </td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => navigate('customer-360', { customerId: customer.id })}
                          className="font-semibold text-[var(--text-heading)] hover:text-[var(--color-primary)] hover:underline"
                        >
                          {customer.fullName}
                        </button>
                        <p className="text-[11.5px] text-[var(--text-secondary)]">
                          {customer.customerCode} · {branch?.name ?? customer.branchId}
                        </p>
                      </td>
                      <td className="px-4 py-3 font-mono text-[12px] text-[var(--text-secondary)]">
                        {doc.referenceNumber}
                      </td>
                      <td className="px-4 py-3 text-[12.5px] text-[var(--text-secondary)] tabular-nums">
                        {formatDate(doc.uploadedAt)}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={doc.status} />
                      </td>
                      <td className="px-5 py-3 text-right">
                        {can('kyc:verify') && doc.status !== 'Verified' ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => verifyCustomerDocument(customer.id, doc.id, 'Verified')}
                              className="inline-flex h-8 items-center gap-1 rounded-[7px] bg-[var(--color-success)] px-2.5 text-[12px] font-medium text-white hover:opacity-90"
                            >
                              <Check className="h-3.5 w-3.5" strokeWidth={2} />
                              Verify
                            </button>
                            <button
                              type="button"
                              onClick={() => verifyCustomerDocument(customer.id, doc.id, 'Rejected')}
                              className="inline-flex h-8 items-center rounded-[7px] border border-[var(--border-default)] px-2.5 text-[12px] font-medium text-[var(--color-danger)] hover:bg-[var(--color-danger-bg)]"
                            >
                              Reject
                            </button>
                          </div>
                        ) : (
                          <span className="text-[12px] text-[var(--text-secondary)]">
                            {doc.verifiedBy ? `By ${doc.verifiedBy}` : '—'}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <Pagination
              currentPage={safePage}
              totalItems={allDocs.length}
              pageSize={PAGE_SIZE}
              onPageChange={setPage}
              itemLabel="documents"
            />
          </>
        )}
      </section>
    </div>
  );
};
