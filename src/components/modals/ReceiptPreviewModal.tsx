import React from 'react';
import { Download, Printer, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Transaction } from '../../types/chitfund';
import { exportReceiptToPDF } from '../../utils/exporters';
import { formatDate, formatINR, numberToIndianWords } from '../../utils/formatters';
import { StatusBadge } from '../ui/StatusBadge';

interface ReceiptPreviewModalProps {
  transaction: Transaction | null;
  onClose: () => void;
}

export const ReceiptPreviewModal: React.FC<ReceiptPreviewModalProps> = ({
  transaction,
  onClose,
}) => {
  const { customers, groups, branches, platformSettings, logExportAudit } = useApp();

  React.useEffect(() => {
    if (!transaction) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [transaction, onClose]);

  if (!transaction) return null;

  const customer = customers.find((c) => c.id === transaction.customerId);
  const group = groups.find((g) => g.id === transaction.groupId);
  const branch = branches.find((b) => b.id === transaction.branchId);

  const handleDownloadPDF = () => {
    exportReceiptToPDF(transaction, customer, group, branch);
    logExportAudit(`Downloaded PDF receipt ${transaction.receiptNumber}.`, 'Transaction');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#172B4D]/45 p-4 backdrop-blur-[1.5px]"
      role="dialog"
      aria-modal="true"
      aria-label="Official Payment Receipt Preview"
      onClick={onClose}
    >
      <div
        className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-[12px] border border-[var(--border-default)] bg-white text-[#172B4D] shadow-[var(--shadow-popover)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#E2E8F0] px-6 py-3.5">
          <span className="text-[12px] font-medium text-[#64748B]">
            Official Receipt · {transaction.receiptNumber}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex h-8 items-center gap-1.5 rounded-[7px] border border-[#E2E8F0] bg-white px-3 text-[12px] font-medium text-[#172B4D] hover:bg-[#F8FAFC]"
            >
              <Printer className="h-3.5 w-3.5" strokeWidth={1.75} />
              Print
            </button>
            <button
              type="button"
              onClick={handleDownloadPDF}
              className="inline-flex h-8 items-center gap-1.5 rounded-[7px] bg-[#2563EB] px-3 text-[12px] font-medium text-white hover:bg-[#1D4ED8]"
            >
              <Download className="h-3.5 w-3.5" strokeWidth={1.75} />
              Download PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close receipt preview"
              className="rounded-lg p-1.5 text-[#94A3B8] hover:bg-[#F8FAFC] hover:text-[#172B4D]"
            >
              <X className="h-4 w-4" strokeWidth={1.75} />
            </button>
          </div>
        </div>

        <div className="printable-receipt bg-white p-6 sm:p-8">
          <div className="flex items-start justify-between border-b border-[#E2E8F0] pb-5">
            <div>
              <p className="text-[18px] font-bold tracking-tight text-[#172B4D]">
                {platformSettings.companyName}
              </p>
              <p className="mt-0.5 text-[12px] text-[#64748B]">
                {branch?.name ?? 'Head Office'} ({branch?.code ?? 'HO'}) · {branch?.city ?? ''}
              </p>
              <p className="mt-0.5 font-mono text-[11px] text-[#94A3B8]">
                CIN: {platformSettings.cinNumber} · GSTIN: {platformSettings.gstNumber}
              </p>
            </div>
            <div className="text-right">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[#64748B]">
                Official {transaction.type} Receipt
              </p>
              <p className="mt-0.5 font-mono text-[14px] font-semibold text-[#172B4D]">
                {transaction.receiptNumber}
              </p>
              <p className="mt-0.5 text-[12px] text-[#64748B]">{formatDate(transaction.date)}</p>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-4 text-[12px]">
            <div>
              <p className="text-[#64748B]">Subscriber</p>
              <p className="mt-0.5 font-semibold text-[#172B4D]">
                {customer?.fullName ?? transaction.customerId}
              </p>
              <p className="text-[#64748B]">
                {customer?.customerCode} · {customer?.phone}
              </p>
            </div>
            <div>
              <p className="text-[#64748B]">Chit Group & Installment</p>
              <p className="mt-0.5 font-semibold text-[#172B4D]">
                {group?.name ?? transaction.groupId}
              </p>
              <p className="text-[#64748B]">
                {group?.groupCode} · Installment #{transaction.installmentNumber}
              </p>
            </div>
            <div>
              <p className="text-[#64748B]">Payment Mode & Reference</p>
              <p className="mt-0.5 font-mono text-[#172B4D]">
                {transaction.paymentMode} · {transaction.referenceNo}
              </p>
            </div>
            <div>
              <p className="text-[#64748B]">Ledger Status</p>
              <div className="mt-1">
                <StatusBadge status={transaction.status} />
              </div>
            </div>
          </div>

          <div className="mt-6 overflow-hidden rounded-[8px] border border-[#E2E8F0]">
            <table className="w-full text-[12.5px]">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B]">
                  <th className="px-4 py-2.5 text-left font-medium">Particulars</th>
                  <th className="px-4 py-2.5 text-right font-medium">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF1F5]">
                <tr>
                  <td className="px-4 py-2.5 text-[#172B4D]">
                    Gross Chit {transaction.type} (Inst #{transaction.installmentNumber})
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                    {formatINR(transaction.grossAmount)}
                  </td>
                </tr>
                <tr>
                  <td className="px-4 py-2.5 text-[#172B4D]">Less: Auction Dividend Adjusted</td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[#16A34A]">
                    - {formatINR(transaction.dividendAdjusted)}
                  </td>
                </tr>
                <tr>
                  <td className="px-4 py-2.5 text-[#172B4D]">Add: Late Fee / Charges</td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                    {formatINR(transaction.lateFee)}
                  </td>
                </tr>
                <tr className="bg-[#F8FAFC] font-semibold">
                  <td className="px-4 py-3 text-[#172B4D]">
                    Net Amount {transaction.type === 'Payout' ? 'Disbursed' : 'Received'}
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-[14px] tabular-nums text-[#2563EB]">
                    {formatINR(transaction.netAmount)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="mt-4 rounded-[8px] border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3 text-[12px]">
            <p className="font-medium text-[#172B4D]">
              Amount in Words: {numberToIndianWords(transaction.netAmount)}
            </p>
            {transaction.remarks && (
              <p className="mt-1 text-[#64748B]">Remarks: {transaction.remarks}</p>
            )}
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E8F0] pt-4 text-[11px] text-[#64748B]">
            <span>Recorded by: {transaction.recordedBy}</span>
            <span className="font-mono">Audit Checksum: {transaction.checksum}</span>
          </div>
        </div>
      </div>
    </div>
  );
};
