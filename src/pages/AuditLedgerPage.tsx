import React, { useMemo, useState } from 'react';
import { Download, ShieldCheck } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { exportGenericSheetToExcel } from '../utils/exporters';
import { formatDateTime } from '../utils/formatters';
import { EmptyState } from '../components/ui/EmptyState';
import { FilterBar } from '../components/ui/FilterBar';
import { PageHeader } from '../components/ui/PageHeader';
import { Pagination } from '../components/ui/Pagination';
import { StatusBadge } from '../components/ui/StatusBadge';

const PAGE_SIZE = 15;

export const AuditLedgerPage: React.FC = () => {
  const { auditLogs, branches, can, logExportAudit } = useApp();
  const [search, setSearch] = useState('');
  const [entityFilter, setEntityFilter] = useState('ALL');
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...auditLogs]
      .reverse()
      .filter((log) => {
        if (entityFilter !== 'ALL' && log.entityType !== entityFilter) return false;
        if (q) {
          const match =
            log.summary.toLowerCase().includes(q) ||
            log.actorName.toLowerCase().includes(q) ||
            log.action.toLowerCase().includes(q) ||
            log.hash.toLowerCase().includes(q);
          if (!match) return false;
        }
        return true;
      });
  }, [auditLogs, search, entityFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginated = useMemo(
    () => filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [filtered, safePage]
  );

  const hasActiveFilters = search.trim() !== '' || entityFilter !== 'ALL';

  const clearFilters = () => {
    setSearch('');
    setEntityFilter('ALL');
    setPage(1);
  };

  const handleExport = () => {
    const rows = filtered.map((l) => ({
      Seq: l.seq,
      Timestamp: formatDateTime(l.timestamp),
      Actor: `${l.actorName} (${l.actorRole})`,
      Action: l.action,
      Entity: `${l.entityType} (${l.entityId})`,
      Summary: l.summary,
      'Prev Hash': l.prevHash,
      'Entry Hash': l.hash,
    }));
    exportGenericSheetToExcel('AuditLog', rows, 'ArthaChit_Immutable_Audit_Log.xlsx');
    logExportAudit(`Exported ${rows.length} immutable audit log entries to Excel.`, 'Report');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Immutable Financial Audit Log"
        subtitle="Append-only, hash-chained governance trail covering all ledger mutations, approvals, and auctions."
        actions={
          can('report:export') && (
            <button
              type="button"
              onClick={handleExport}
              className="inline-flex h-[38px] items-center gap-2 whitespace-nowrap rounded-[7px] border border-[var(--border-default)] bg-[var(--bg-card)] px-3.5 text-[13px] font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
            >
              <Download className="h-4 w-4 text-[var(--text-secondary)]" strokeWidth={1.75} />
              <span>Export Audit Trail (.xlsx)</span>
            </button>
          )
        }
      />

      <FilterBar
        searchValue={search}
        onSearchChange={(val) => {
          setSearch(val);
          setPage(1);
        }}
        searchPlaceholder="Search actor, action, summary, or hash..."
        hasActiveFilters={hasActiveFilters}
        onClearFilters={clearFilters}
      >
        <select
          aria-label="Filter audit logs by entity"
          value={entityFilter}
          onChange={(e) => {
            setEntityFilter(e.target.value);
            setPage(1);
          }}
          className="h-[38px] rounded-[7px] border border-[var(--border-default)] bg-[var(--bg-input)] px-3 text-[13px] font-medium text-[var(--text-primary)] focus:border-[var(--color-primary)] focus:outline-none"
        >
          <option value="ALL">All Entity Types</option>
          <option value="Transaction">Transaction</option>
          <option value="Approval">Approval</option>
          <option value="Auction">Auction</option>
          <option value="Customer">Customer</option>
          <option value="ChitGroup">ChitGroup</option>
          <option value="Membership">Membership</option>
          <option value="Employee">Employee</option>
          <option value="Expense">Expense</option>
          <option value="Branch">Branch</option>
          <option value="Settings">Settings</option>
          <option value="Report">Report</option>
        </select>
      </FilterBar>

      <div className="overflow-hidden rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-card)] shadow-[var(--shadow-card)]">
        {filtered.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={ShieldCheck}
              title="No Audit Entries Match Filters"
              description="Try clearing your search query or entity filter."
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
                    <th className="px-4 py-3">Seq</th>
                    <th className="px-4 py-3">Timestamp</th>
                    <th className="px-4 py-3">Actor & Role</th>
                    <th className="px-4 py-3">Entity</th>
                    <th className="px-4 py-3">Event Summary</th>
                    <th className="px-5 py-3 text-right">Chain Hash</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-divider)]">
                  {paginated.map((entry) => {
                    const br = branches.find((b) => b.id === entry.branchId);
                    return (
                      <tr key={entry.id} className="h-[52px] hover:bg-[var(--bg-subtle)]">
                        <td className="px-4 py-3 font-mono text-[12px] tabular-nums text-[var(--text-secondary)]">
                          #{entry.seq}
                        </td>
                        <td className="px-4 py-3 text-[12px] text-[var(--text-secondary)] tabular-nums">
                          {formatDateTime(entry.timestamp)}
                        </td>
                        <td className="px-4 py-3">
                          <p className="text-[13px] font-medium text-[var(--text-heading)]">
                            {entry.actorName}
                          </p>
                          <p className="text-[11.5px] text-[var(--text-secondary)]">
                            {entry.actorRole} · {br?.code ?? 'ALL'}
                          </p>
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge status={entry.entityType} />
                        </td>
                        <td className="max-w-md px-4 py-3 text-[12.5px] leading-relaxed text-[var(--text-primary)]">
                          {entry.summary}
                        </td>
                        <td className="px-5 py-3 text-right">
                          <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[var(--text-secondary)]">
                            <ShieldCheck
                              className="h-3.5 w-3.5 text-[var(--color-success)]"
                              strokeWidth={1.75}
                            />
                            {entry.hash}
                          </span>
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
              itemLabel="audit entries"
            />
          </>
        )}
      </div>
    </div>
  );
};
