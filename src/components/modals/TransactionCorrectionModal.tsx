import React, { useState } from 'react';
import { ShieldAlert } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Transaction } from '../../types/chitfund';
import { formatINR } from '../../utils/formatters';
import { FormField, INPUT_CLASS, SELECT_CLASS } from '../ui/FormField';
import { Modal } from '../ui/Modal';

interface TransactionCorrectionModalProps {
  transaction: Transaction | null;
  onClose: () => void;
}

export const TransactionCorrectionModal: React.FC<TransactionCorrectionModalProps> = ({
  transaction,
  onClose,
}) => {
  const { can, requestTransactionCorrection } = useApp();

  const [correctionType, setCorrectionType] = useState<'Reversal' | 'Adjustment'>('Reversal');
  const [adjustmentAmount, setAdjustmentAmount] = useState('0');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');

  const isDirect = can('payment:reverse_direct');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!transaction) return;
    if (reason.trim().length < 6) {
      setError('A clear audit reason (minimum 6 characters) is mandatory for ledger corrections.');
      return;
    }
    const ok = requestTransactionCorrection({
      transactionId: transaction.id,
      correctionType,
      adjustmentAmount: correctionType === 'Adjustment' ? Number(adjustmentAmount) || 0 : undefined,
      reason: reason.trim(),
    });
    if (ok) {
      setReason('');
      setError('');
      onClose();
    }
  };

  return (
    <Modal
      open={Boolean(transaction)}
      onClose={onClose}
      maxWidthClass="max-w-md"
      title="Controlled Ledger Correction"
      subtitle={
        transaction
          ? `Original entry ${transaction.receiptNumber} remains immutable.`
          : undefined
      }
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-[38px] items-center rounded-[7px] border border-[var(--border-default)] bg-[var(--bg-card)] px-4 text-[13px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="transaction-correction-form"
            className="inline-flex h-[38px] items-center rounded-[7px] bg-[var(--color-danger)] px-4 text-[13px] font-medium text-white hover:opacity-90"
          >
            {isDirect ? 'Post Compensating Entry' : 'Submit for Approval'}
          </button>
        </>
      }
    >
      {transaction && (
        <form id="transaction-correction-form" onSubmit={handleSubmit} className="space-y-4">
          <div className="flex items-start gap-2.5 rounded-[8px] bg-[var(--color-warning-bg)] p-3 text-[12px] text-[var(--color-warning)]">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} />
            <p>
              Posted entries cannot be deleted or overwritten.{' '}
              {isDirect
                ? 'As Super Admin, this posts a linked compensating entry immediately.'
                : 'Your role will submit this correction to the Approvals Queue for Super Admin authorization.'}
            </p>
          </div>

          {error && (
            <div className="rounded-[7px] bg-[var(--color-danger-bg)] px-3 py-2 text-[12px] text-[var(--color-danger)]">
              {error}
            </div>
          )}

          <div className="rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-[12px]">
            <div className="flex justify-between">
              <span className="text-[var(--text-secondary)]">Target Receipt</span>
              <span className="font-mono font-medium text-[var(--text-primary)]">
                {transaction.receiptNumber}
              </span>
            </div>
            <div className="mt-1 flex justify-between">
              <span className="text-[var(--text-secondary)]">Posted Net Amount</span>
              <span className="font-mono font-semibold tabular-nums text-[var(--text-primary)]">
                {formatINR(transaction.netAmount)}
              </span>
            </div>
          </div>

          <FormField label="Correction Workflow Type">
            <select
              value={correctionType}
              onChange={(e) => setCorrectionType(e.target.value as 'Reversal' | 'Adjustment')}
              className={SELECT_CLASS}
            >
              <option value="Reversal">
                Full Reversal (Compensating -{formatINR(transaction.netAmount)})
              </option>
              <option value="Adjustment">Manual Amount Adjustment (+/- Delta)</option>
            </select>
          </FormField>

          {correctionType === 'Adjustment' && (
            <FormField label="Adjustment Delta (INR, negative to reduce / positive to add)">
              <input
                type="number"
                value={adjustmentAmount}
                onChange={(e) => setAdjustmentAmount(e.target.value)}
                className={`${INPUT_CLASS} font-mono tabular-nums`}
              />
            </FormField>
          )}

          <FormField label="Mandatory Audit Reason" required>
            <textarea
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Cheque dishonored / Duplicate UPI entry / Dividend recalculation"
              className="w-full rounded-[7px] border border-[var(--border-default)] bg-[var(--bg-input)] px-3 py-2 text-[13.5px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--color-primary)] focus:outline-none"
            />
          </FormField>
        </form>
      )}
    </Modal>
  );
};
