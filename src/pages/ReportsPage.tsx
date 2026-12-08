import React, { useMemo, useState } from 'react';
import { BarChart3, Download, FileSpreadsheet } from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  exportBranchSummaryToPDF,
  exportGenericSheetToExcel,
  exportTransactionsToExcel,
  exportTransactionsToPDF,
} from '../utils/exporters';
import { formatDate, formatINR } from '../utils/formatters';
import { PageHeader } from '../components/ui/PageHeader';

type PreviewTab = 'branch' | 'collection' | 'outstanding' | 'agent' | 'auction';

export const ReportsPage: React.FC = () => {
  const {
    branches,
    groups,
    memberships,
    transactions,
    customers,
    agents,
    auctions,
    can,
    logExportAudit,
  } = useApp();

  const [previewTab, setPreviewTab] = useState<PreviewTab>('branch');

  const branchRows = useMemo(() => {
    const now = new Date();
    const curYm = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    return branches.map((br) => {
      const brGroups = groups.filter((g) => g.branchId === br.id && g.status === 'Active');
      const brGroupIds = new Set(brGroups.map((g) => g.id));
      const brMembers = memberships.filter((m) => brGroupIds.has(m.groupId));
      const collected = transactions
        .filter(
          (t) =>
            t.branchId === br.id &&
            t.date.startsWith(curYm) &&
            t.type === 'Collection' &&
            t.status === 'Settled'
        )
        .reduce((acc, t) => acc + t.netAmount, 0);
      const overdue = brMembers.reduce((acc, m) => acc + m.overdueAmount, 0);
      const ratePct = br.monthlyTarget > 0 ? Math.min(100, (collected / br.monthlyTarget) * 100) : 0;

      return {
        branchId: br.id,
        branchName: br.name,
        code: br.code,
        activeGroups: brGroups.length,
        subscribers: new Set(brMembers.map((m) => m.customerId)).size,
        collected,
        target: br.monthlyTarget,
        overdue,
        ratePct,
      };
    });
  }, [branches, groups, memberships, transactions]);

  const outstandingRows = useMemo(() => {
    return memberships
      .filter((m) => m.overdueAmount > 0)
      .map((m) => {
        const cust = customers.find((c) => c.id === m.customerId);
        const grp = groups.find((g) => g.id === m.groupId);
        const br = grp ? branches.find((b) => b.id === grp.branchId) : undefined;
        return {
          membershipId: m.id,
          customerName: cust?.fullName ?? m.customerId,
          customerCode: cust?.customerCode ?? '',
          phone: cust?.phone ?? '',
          groupCode: grp?.groupCode ?? m.groupId,
          branchName: br?.name ?? '',
          overdueMonths: m.overdueMonths,
          overdueAmount: m.overdueAmount,
        };
      })
      .sort((a, b) => b.overdueAmount - a.overdueAmount);
  }, [memberships, customers, groups, branches]);

  const agentCommissionRows = useMemo(() => {
    return agents.map((ag) => {
      const br = branches.find((b) => b.id === ag.branchId);
      const custIds = new Set(
        customers.filter((c) => c.assignedAgentId === ag.id).map((c) => c.id)
      );
      const collected = transactions
        .filter(
          (t) =>
            t.type === 'Collection' &&
            t.status === 'Settled' &&
            (t.collectorAgentId === ag.id || (!t.collectorAgentId && custIds.has(t.customerId)))
        )
        .reduce((acc, t) => acc + t.netAmount, 0);
      const commissionEarned = Math.round((collected * ag.commissionRatePct) / 100);
      return {
        agentId: ag.id,
        agentCode: ag.agentCode,
        name: ag.name,
        branchName: br?.name ?? ag.branchId,
        target: ag.monthlyTarget,
        collected,
        ratePct: ag.commissionRatePct,
        commissionEarned,
      };
    });
  }, [agents, branches, customers, transactions]);

  const collectionRows = useMemo(
    () => transactions.filter((t) => t.type === 'Collection'),
    [transactions]
  );

  const exportAllowed = can('report:export');

  const handleBranchPDF = () => {
    exportBranchSummaryToPDF(branchRows);
    logExportAudit('Exported Branch Performance Summary Report (PDF).', 'Report');
  };

  const handleBranchExcel = () => {
    exportGenericSheetToExcel(
      'BranchSummary',
      branchRows.map((r) => ({
        Branch: r.branchName,
        Code: r.code,
        'Active Groups': r.activeGroups,
        Subscribers: r.subscribers,
        'Month Collected (INR)': r.collected,
        'Monthly Target (INR)': r.target,
        'Achievement %': Number(r.ratePct.toFixed(1)),
        'Overdue Balance (INR)': r.overdue,
      })),
      'ArthaChit_Branch_Performance.xlsx'
    );
    logExportAudit('Exported Branch Performance Summary Report (Excel).', 'Report');
  };

  const handleOutstandingExcel = () => {
    exportGenericSheetToExcel(
      'OutstandingReport',
      outstandingRows.map((r) => ({
        'Customer Code': r.customerCode,
        Subscriber: r.customerName,
        Phone: r.phone,
        'Chit Group': r.groupCode,
        Branch: r.branchName,
        'Overdue Months': r.overdueMonths,
        'Overdue Amount (INR)': r.overdueAmount,
      })),
      'ArthaChit_Outstanding_Report.xlsx'
    );
    logExportAudit('Exported Subscriber Outstanding Report (Excel).', 'Report');
  };

  const handleAgentCommissionExcel = () => {
    exportGenericSheetToExcel(
      'AgentCommissions',
      agentCommissionRows.map((r) => ({
        'Agent Code': r.agentCode,
        'Agent Name': r.name,
        Branch: r.branchName,
        'Monthly Target (INR)': r.target,
        'Collected (INR)': r.collected,
        'Commission Rate %': r.ratePct,
        'Earned Commission (INR)': r.commissionEarned,
      })),
      'ArthaChit_Agent_Commission_Report.xlsx'
    );
    logExportAudit('Exported Agent Commission Report (Excel).', 'Report');
  };

  const handleAuctionRegisterExcel = () => {
    exportGenericSheetToExcel(
      'Auctions',
      auctions.map((a) => ({
        'Auction Code': a.auctionCode,
        'Chit Group': groups.find((g) => g.id === a.groupId)?.groupCode ?? a.groupId,
        'Installment #': a.installmentNumber,
        Date: a.conductedAt ?? a.scheduledDate,
        'Pool Value (INR)': a.chitValue,
        Winner: customers.find((c) => c.id === a.winnerCustomerId)?.fullName ?? 'Scheduled',
        'Bid Discount (INR)': a.bidDiscountAmount,
        'Foreman Commission (INR)': a.foremanCommission,
        'Dividend Per Ticket (INR)': a.dividendPerMember,
        'Prize Payable (INR)': a.prizePayable,
        Status: a.status,
      })),
      'ArthaChit_Auction_Register.xlsx'
    );
    logExportAudit('Exported Statutory Auction Register (Excel).', 'Report');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reports & Regulatory Exports"
        subtitle="Generate audit-ready PDF statements and Excel workbooks computed directly from live ledger data."
      />

      {/* 6 Report Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        <div className="flex flex-col justify-between rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-card)] p-5 shadow-[var(--shadow-card)]">
          <div>
            <BarChart3 className="h-5 w-5 text-[var(--color-primary)]" strokeWidth={1.75} />
            <h2 className="mt-3 text-[15px] font-semibold text-[var(--text-heading)]">
              Collection Report
            </h2>
            <p className="mt-1 text-[12.5px] leading-relaxed text-[var(--text-secondary)]">
              Settled installment receipts, payment modes, collector attribution, and UTR clearing status.
            </p>
          </div>
          <div className="mt-5 flex items-center gap-2">
            <button
              type="button"
              disabled={!exportAllowed}
              onClick={() => {
                exportTransactionsToPDF(
                  collectionRows,
                  customers,
                  groups,
                  branches,
                  'Collection Report'
                );
                logExportAudit('Exported Collection Report (PDF).', 'Report');
              }}
              className="inline-flex h-[38px] flex-1 items-center justify-center gap-1.5 rounded-[7px] bg-[var(--color-primary)] px-3 text-[12.5px] font-medium text-white hover:bg-[var(--color-primary-hover)] disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" strokeWidth={1.75} />
              PDF
            </button>
            <button
              type="button"
              disabled={!exportAllowed}
              onClick={() => {
                exportTransactionsToExcel(
                  collectionRows,
                  customers,
                  groups,
                  branches,
                  'ArthaChit_Collection_Report.xlsx'
                );
                logExportAudit('Exported Collection Report (Excel).', 'Report');
              }}
              className="inline-flex h-[38px] flex-1 items-center justify-center gap-1.5 rounded-[7px] border border-[var(--border-default)] px-3 text-[12.5px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] disabled:opacity-50"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" strokeWidth={1.75} />
              Excel
            </button>
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-card)] p-5 shadow-[var(--shadow-card)]">
          <div>
            <BarChart3 className="h-5 w-5 text-[var(--color-danger)]" strokeWidth={1.75} />
            <h2 className="mt-3 text-[15px] font-semibold text-[var(--text-primary)]">
              Outstanding Report
            </h2>
            <p className="mt-1 text-[12.5px] leading-relaxed text-[var(--text-secondary)]">
              Subscriber-wise arrears aging, overdue months, phone contacts, and pool exposure.
            </p>
          </div>
          <div className="mt-5">
            <button
              type="button"
              disabled={!exportAllowed}
              onClick={handleOutstandingExcel}
              className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-[8px] border border-[var(--border-default)] px-3 text-[12.5px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] disabled:opacity-50"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" strokeWidth={1.75} />
              Export Outstanding Workbook (.xlsx)
            </button>
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-card)] p-5 shadow-[var(--shadow-card)]">
          <div>
            <BarChart3 className="h-5 w-5 text-[var(--color-primary)]" strokeWidth={1.75} />
            <h2 className="mt-3 text-[15px] font-semibold text-[var(--text-primary)]">
              Agent Commission Report
            </h2>
            <p className="mt-1 text-[12.5px] leading-relaxed text-[var(--text-secondary)]">
              Field agent targets, attributed recoveries, achievement rate, and accrued commissions.
            </p>
          </div>
          <div className="mt-5">
            <button
              type="button"
              disabled={!exportAllowed}
              onClick={handleAgentCommissionExcel}
              className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-[8px] border border-[var(--border-default)] px-3 text-[12.5px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] disabled:opacity-50"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" strokeWidth={1.75} />
              Export Agent Commission (.xlsx)
            </button>
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-card)] p-5 shadow-[var(--shadow-card)]">
          <div>
            <BarChart3 className="h-5 w-5 text-[var(--color-primary)]" strokeWidth={1.75} />
            <h2 className="mt-3 text-[15px] font-semibold text-[var(--text-primary)]">
              Branch Summary Report
            </h2>
            <p className="mt-1 text-[12.5px] leading-relaxed text-[var(--text-secondary)]">
              Collection targets, attainment percentage, active chit groups, and overdue exposure by branch.
            </p>
          </div>
          <div className="mt-5 flex items-center gap-2">
            <button
              type="button"
              disabled={!exportAllowed}
              onClick={handleBranchPDF}
              className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-[8px] bg-[var(--color-primary)] px-3 text-[12.5px] font-medium text-white hover:bg-[var(--color-primary-hover)] disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" strokeWidth={1.75} />
              PDF
            </button>
            <button
              type="button"
              disabled={!exportAllowed}
              onClick={handleBranchExcel}
              className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-[8px] border border-[var(--border-default)] px-3 text-[12.5px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] disabled:opacity-50"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" strokeWidth={1.75} />
              Excel
            </button>
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-card)] p-5 shadow-[var(--shadow-card)]">
          <div>
            <BarChart3 className="h-5 w-5 text-[var(--color-primary)]" strokeWidth={1.75} />
            <h2 className="mt-3 text-[15px] font-semibold text-[var(--text-primary)]">
              Subscriber Ledger Statement
            </h2>
            <p className="mt-1 text-[12.5px] leading-relaxed text-[var(--text-secondary)]">
              Full chronological statement of collections, payouts, reversals, and dividend adjustments.
            </p>
          </div>
          <div className="mt-5 flex items-center gap-2">
            <button
              type="button"
              disabled={!exportAllowed}
              onClick={() => {
                exportTransactionsToPDF(transactions, customers, groups, branches);
                logExportAudit('Exported Complete Financial Ledger Statement (PDF).', 'Report');
              }}
              className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-[8px] bg-[var(--color-primary)] px-3 text-[12.5px] font-medium text-white hover:bg-[var(--color-primary-hover)] disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" strokeWidth={1.75} />
              PDF
            </button>
            <button
              type="button"
              disabled={!exportAllowed}
              onClick={() => {
                exportTransactionsToExcel(transactions, customers, groups, branches);
                logExportAudit('Exported Complete Financial Ledger Statement (Excel).', 'Report');
              }}
              className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-[8px] border border-[var(--border-default)] px-3 text-[12.5px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] disabled:opacity-50"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" strokeWidth={1.75} />
              Excel
            </button>
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-card)] p-5 shadow-[var(--shadow-card)]">
          <div>
            <BarChart3 className="h-5 w-5 text-[var(--color-primary)]" strokeWidth={1.75} />
            <h2 className="mt-3 text-[15px] font-semibold text-[var(--text-primary)]">
              Statutory Auction Register
            </h2>
            <p className="mt-1 text-[12.5px] leading-relaxed text-[var(--text-secondary)]">
              Prized winners, accepted bid discounts, foreman commission, and per-ticket dividend ledger.
            </p>
          </div>
          <div className="mt-5">
            <button
              type="button"
              disabled={!exportAllowed}
              onClick={handleAuctionRegisterExcel}
              className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-[8px] border border-[var(--border-default)] px-3 text-[12.5px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] disabled:opacity-50"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" strokeWidth={1.75} />
              Download Auction Workbook (.xlsx)
            </button>
          </div>
        </div>
      </div>

      {/* Interactive Live Report Preview */}
      <section className="overflow-hidden rounded-[10px] border border-[var(--border-default)] bg-[var(--bg-card)] shadow-[var(--shadow-card)]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-divider)] px-5 py-3.5">
          <h2 className="text-[15px] font-semibold text-[var(--text-primary)]">
            Live Reconciliation Preview
          </h2>
          <div className="flex flex-wrap items-center gap-1 rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-subtle)] p-1">
            {(
              [
                { id: 'branch', label: 'Branch Summary' },
                { id: 'collection', label: 'Collections' },
                { id: 'outstanding', label: 'Outstanding' },
                { id: 'agent', label: 'Agent Commissions' },
                { id: 'auction', label: 'Auction Register' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setPreviewTab(t.id)}
                className={`rounded-[6px] px-3 py-1 text-[12px] font-medium transition-colors ${
                  previewTab === t.id
                    ? 'bg-[var(--bg-card)] text-[var(--text-primary)] shadow-xs'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          {previewTab === 'branch' && (
            <table className="w-full text-left text-[13.5px]">
              <thead>
                <tr className="border-b border-[var(--border-default)] bg-[var(--bg-table-head)] text-[12px] font-medium text-[var(--text-secondary)]">
                  <th className="px-5 py-3">Branch</th>
                  <th className="px-4 py-3 text-right">Groups</th>
                  <th className="px-4 py-3 text-right">Subscribers</th>
                  <th className="px-4 py-3 text-right">Collected (Month)</th>
                  <th className="px-4 py-3 text-right">Monthly Target</th>
                  <th className="px-4 py-3 text-right">Attainment</th>
                  <th className="px-5 py-3 text-right">Overdue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-divider)]">
                {branchRows.map((r) => (
                  <tr key={r.branchId} className="h-12 hover:bg-[var(--bg-subtle)]">
                    <td className="px-5 py-3 font-medium">
                      {r.branchName} ({r.code})
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">{r.activeGroups}</td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">{r.subscribers}</td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">
                      {formatINR(r.collected)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">
                      {formatINR(r.target)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">
                      {r.ratePct.toFixed(1)}%
                    </td>
                    <td className="px-5 py-3 text-right font-mono tabular-nums text-[var(--color-danger)]">
                      {formatINR(r.overdue)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {previewTab === 'collection' && (
            <table className="w-full text-left text-[13.5px]">
              <thead>
                <tr className="border-b border-[var(--border-default)] bg-[var(--bg-table-head)] text-[12px] font-medium text-[var(--text-secondary)]">
                  <th className="px-5 py-3">Receipt #</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Subscriber</th>
                  <th className="px-4 py-3">Group</th>
                  <th className="px-4 py-3">Mode</th>
                  <th className="px-4 py-3 text-right">Net Amount</th>
                  <th className="px-5 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-divider)]">
                {collectionRows.slice(0, 12).map((tx) => {
                  const cust = customers.find((c) => c.id === tx.customerId);
                  const grp = groups.find((g) => g.id === tx.groupId);
                  return (
                    <tr key={tx.id} className="h-12 hover:bg-[var(--bg-subtle)]">
                      <td className="px-5 py-3 font-mono text-[12.5px]">{tx.receiptNumber}</td>
                      <td className="px-4 py-3 text-[12.5px] text-[var(--text-secondary)]">
                        {formatDate(tx.date)}
                      </td>
                      <td className="px-4 py-3 font-medium">{cust?.fullName ?? tx.customerId}</td>
                      <td className="px-4 py-3 font-mono text-[12.5px]">{grp?.groupCode}</td>
                      <td className="px-4 py-3">{tx.paymentMode}</td>
                      <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums">
                        {formatINR(tx.netAmount)}
                      </td>
                      <td className="px-5 py-3 text-[12.5px] text-[var(--text-secondary)]">
                        {tx.status}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}

          {previewTab === 'outstanding' && (
            <table className="w-full text-left text-[13.5px]">
              <thead>
                <tr className="border-b border-[var(--border-default)] bg-[var(--bg-table-head)] text-[12px] font-medium text-[var(--text-secondary)]">
                  <th className="px-5 py-3">Subscriber</th>
                  <th className="px-4 py-3">Phone</th>
                  <th className="px-4 py-3">Chit Group</th>
                  <th className="px-4 py-3">Branch</th>
                  <th className="px-4 py-3 text-right">Due Months</th>
                  <th className="px-5 py-3 text-right">Overdue Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-divider)]">
                {outstandingRows.map((r) => (
                  <tr key={r.membershipId} className="h-12 hover:bg-[var(--bg-subtle)]">
                    <td className="px-5 py-3 font-medium">
                      {r.customerName}{' '}
                      <span className="font-mono text-[11.5px] text-[var(--text-secondary)]">
                        ({r.customerCode})
                      </span>
                    </td>
                    <td className="px-4 py-3 text-[12.5px] text-[var(--text-secondary)]">
                      {r.phone}
                    </td>
                    <td className="px-4 py-3 font-mono text-[12.5px]">{r.groupCode}</td>
                    <td className="px-4 py-3 text-[13px] text-[var(--text-secondary)]">
                      {r.branchName}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">
                      {r.overdueMonths} mo
                    </td>
                    <td className="px-5 py-3 text-right font-mono font-semibold tabular-nums text-[var(--color-danger)]">
                      {formatINR(r.overdueAmount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {previewTab === 'agent' && (
            <table className="w-full text-left text-[13.5px]">
              <thead>
                <tr className="border-b border-[var(--border-default)] bg-[var(--bg-table-head)] text-[12px] font-medium text-[var(--text-secondary)]">
                  <th className="px-5 py-3">Agent</th>
                  <th className="px-4 py-3">Branch</th>
                  <th className="px-4 py-3 text-right">Monthly Target</th>
                  <th className="px-4 py-3 text-right">Collected</th>
                  <th className="px-4 py-3 text-right">Rate</th>
                  <th className="px-5 py-3 text-right">Earned Commission</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-divider)]">
                {agentCommissionRows.map((r) => (
                  <tr key={r.agentId} className="h-12 hover:bg-[var(--bg-subtle)]">
                    <td className="px-5 py-3 font-medium">
                      {r.name}{' '}
                      <span className="font-mono text-[11.5px] text-[var(--text-secondary)]">
                        ({r.agentCode})
                      </span>
                    </td>
                    <td className="px-4 py-3 text-[var(--text-secondary)]">{r.branchName}</td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">
                      {formatINR(r.target)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-[var(--color-success)]">
                      {formatINR(r.collected)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">{r.ratePct}%</td>
                    <td className="px-5 py-3 text-right font-mono font-semibold tabular-nums text-[var(--color-primary)]">
                      {formatINR(r.commissionEarned)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {previewTab === 'auction' && (
            <table className="w-full text-left text-[13.5px]">
              <thead>
                <tr className="border-b border-[var(--border-default)] bg-[var(--bg-table-head)] text-[12px] font-medium text-[var(--text-secondary)]">
                  <th className="px-5 py-3">Auction</th>
                  <th className="px-4 py-3">Group</th>
                  <th className="px-4 py-3">Winner</th>
                  <th className="px-4 py-3 text-right">Bid Discount</th>
                  <th className="px-4 py-3 text-right">Foreman Comm</th>
                  <th className="px-5 py-3 text-right">Prize Payable</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-divider)]">
                {auctions.map((a) => {
                  const grp = groups.find((g) => g.id === a.groupId);
                  const win = customers.find((c) => c.id === a.winnerCustomerId);
                  return (
                    <tr key={a.id} className="h-12 hover:bg-[var(--bg-subtle)]">
                      <td className="px-5 py-3 font-mono text-[12.5px] font-medium">
                        {a.auctionCode} (Inst #{a.installmentNumber})
                      </td>
                      <td className="px-4 py-3 font-mono text-[12.5px]">{grp?.groupCode}</td>
                      <td className="px-4 py-3 font-medium">{win?.fullName ?? 'Scheduled'}</td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">
                        {a.bidDiscountAmount ? formatINR(a.bidDiscountAmount) : '—'}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">
                        {formatINR(a.foremanCommission)}
                      </td>
                      <td className="px-5 py-3 text-right font-mono font-semibold tabular-nums text-[var(--color-primary)]">
                        {a.prizePayable ? formatINR(a.prizePayable) : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </section>
    </div>
  );
};
