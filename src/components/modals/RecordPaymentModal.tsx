import React, { useEffect, useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { PaymentMode, Transaction } from '../../types/chitfund';
import { formatINR } from '../../utils/formatters';
import { FormField, INPUT_CLASS, SELECT_CLASS } from '../ui/FormField';
import { Modal } from '../ui/Modal';

interface RecordPaymentModalProps {
  open: boolean;
  prefillCustomerId?: string;
  prefillMembershipId?: string;
  onClose: () => void;
  onSuccessReceipt?: (tx: Transaction) => void;
}

export const RecordPaymentModal: React.FC<RecordPaymentModalProps> = ({
  open,
  prefillCustomerId,
  prefillMembershipId,
  onClose,
  onSuccessReceipt,
}) => {
  const { customers, memberships, groups, auctions, agents, notificationPrefs, recordPayment } =
    useApp();

  const [customerId, setCustomerId] = useState('');
  const [membershipId, setMembershipId] = useState('');
  const [collectorAgentId, setCollectorAgentId] = useState('');
  const [installmentNumber, setInstallmentNumber] = useState('1');
  const [grossAmount, setGrossAmount] = useState('0');
  const [dividendAdjusted, setDividendAdjusted] = useState('0');
  const [lateFee, setLateFee] = useState('0');
  const [paymentMode, setPaymentMode] = useState<PaymentMode>('UPI');
  const [referenceNo, setReferenceNo] = useState('');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [remarks, setRemarks] = useState('');
  const [error, setError] = useState('');

  const activeCustomers = useMemo(
    () =>
      customers.filter(
        (c) => c.status === 'Active' && memberships.some((m) => m.customerId === c.id)
      ),
    [customers, memberships]
  );

  const customerMemberships = useMemo(
    () => memberships.filter((m) => m.customerId === customerId && m.status === 'Active'),
    [memberships, customerId]
  );

  useEffect(() => {
    if (!open) return;
    const initCust = prefillCustomerId || activeCustomers[0]?.id || '';
    setCustomerId(initCust);
    const cObj = customers.find((c) => c.id === initCust);
    setCollectorAgentId(cObj?.assignedAgentId ?? agents[0]?.id ?? '');
    setDate(new Date().toISOString().slice(0, 10));
    setPaymentMode('UPI');
    setReferenceNo('');
    setLateFee('0');
    setRemarks('');
    setError('');
  }, [open, prefillCustomerId, activeCustomers, customers, agents]);

  useEffect(() => {
    if (!open || !customerId) return;
    const memList = memberships.filter((m) => m.customerId === customerId && m.status === 'Active');
    const chosenMem =
      (prefillMembershipId && memList.find((m) => m.id === prefillMembershipId)) || memList[0];
    setMembershipId(chosenMem ? chosenMem.id : '');
    const cObj = customers.find((c) => c.id === customerId);
    if (cObj?.assignedAgentId) setCollectorAgentId(cObj.assignedAgentId);
  }, [open, customerId, prefillMembershipId, memberships, customers]);

  useEffect(() => {
    if (!membershipId) return;
    const mem = memberships.find((m) => m.id === membershipId);
    const grp = mem ? groups.find((g) => g.id === mem.groupId) : undefined;
    if (mem && grp) {
      setInstallmentNumber(String(Math.min(grp.durationMonths, mem.paidInstallments + 1)));
      setGrossAmount(String(grp.monthlyInstallment));
      const latestAuction = auctions
        .filter((a) => a.groupId === grp.id && a.status === 'Completed')
        .sort((a, b) => b.installmentNumber - a.installmentNumber)[0];
      setDividendAdjusted(String(latestAuction?.dividendPerMember ?? 0));
    }
  }, [membershipId, memberships, groups, auctions]);

  const selectedMem = memberships.find((m) => m.id === membershipId);
  const selectedGrp = selectedMem ? groups.find((g) => g.id === selectedMem.groupId) : undefined;

  const grossNum = Number(grossAmount) || 0;
  const divNum = Number(dividendAdjusted) || 0;
  const lateNum = Number(lateFee) || 0;
  const netPayable = Math.max(0, grossNum - divNum + lateNum);

  const requiresVerification =
    paymentMode === 'Cheque' || netPayable >= notificationPrefs.highValueApprovalThreshold;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMem || !selectedGrp) {
      setError('Please select a subscriber with an active chit membership.');
      return;
    }
    if (netPayable <= 0) {
      setError('Net payable amount must be greater than ₹0.');
      return;
    }
    if (
      (paymentMode === 'UPI' || paymentMode === 'NEFT/RTGS' || paymentMode === 'Cheque') &&
      !referenceNo.trim()
    ) {
      setError(`Please enter a ${paymentMode} reference / cheque number for audit traceability.`);
      return;
    }

    const tx = recordPayment({
      customerId,
      groupId: selectedGrp.id,
      membershipId: selectedMem.id,
      installmentNumber: Math.max(1, Number(installmentNumber) || 1),
      grossAmount: grossNum,
      dividendAdjusted: divNum,
      lateFee: lateNum,
      paymentMode,
      referenceNo: referenceNo.trim(),
      date,
      collectorAgentId: collectorAgentId || undefined,
      remarks: remarks.trim(),
    });

    if (tx) {
      onClose();
      onSuccessReceipt?.(tx);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      maxWidthClass="max-w-xl"
      title="Record Chit Installment Collection"
      subtitle="Auto-applies latest auction dividend and issues an immutable financial receipt."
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
            form="record-payment-modal-form"
            className="inline-flex h-[38px] items-center rounded-[7px] bg-[var(--color-primary)] px-4 text-[13px] font-medium text-white hover:bg-[var(--color-primary-hover)]"
          >
            Post Payment & Preview Receipt
          </button>
        </>
      }
    >
      <form id="record-payment-modal-form" onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-[7px] bg-[var(--color-danger-bg)] px-3 py-2 text-[12px] text-[var(--color-danger)]">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField label="Subscriber" required>
            <select
              value={customerId}
              onChange={(e) => setCustomerId(e.target.value)}
              className={SELECT_CLASS}
            >
              {activeCustomers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.fullName} ({c.customerCode})
                </option>
              ))}
            </select>
          </FormField>

          <FormField label="Chit Membership Ticket" required>
            <select
              value={membershipId}
              onChange={(e) => setMembershipId(e.target.value)}
              className={SELECT_CLASS}
            >
              {customerMemberships.map((m) => {
                const g = groups.find((grp) => grp.id === m.groupId);
                return (
                  <option key={m.id} value={m.id}>
                    {g?.groupCode} · Ticket #{m.ticketNumber}
                  </option>
                );
              })}
            </select>
          </FormField>

          <FormField label="Installment #">
            <input
              type="number"
              min={1}
              value={installmentNumber}
              onChange={(e) => setInstallmentNumber(e.target.value)}
              className={`${INPUT_CLASS} font-mono tabular-nums`}
            />
          </FormField>

          <FormField label="Collection Date">
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className={INPUT_CLASS}
            />
          </FormField>

          <FormField label="Gross Installment (INR)">
            <input
              type="number"
              min={0}
              value={grossAmount}
              onChange={(e) => setGrossAmount(e.target.value)}
              className={`${INPUT_CLASS} font-mono tabular-nums`}
            />
          </FormField>

          <FormField label="Dividend Adjusted (INR)">
            <input
              type="number"
              min={0}
              value={dividendAdjusted}
              onChange={(e) => setDividendAdjusted(e.target.value)}
              className={`${INPUT_CLASS} font-mono tabular-nums`}
            />
          </FormField>

          <FormField label="Late Fee (INR)">
            <input
              type="number"
              min={0}
              value={lateFee}
              onChange={(e) => setLateFee(e.target.value)}
              className={`${INPUT_CLASS} font-mono tabular-nums`}
            />
          </FormField>

          <FormField label="Payment Mode">
            <select
              value={paymentMode}
              onChange={(e) => setPaymentMode(e.target.value as PaymentMode)}
              className={SELECT_CLASS}
            >
              <option value="UPI">UPI</option>
              <option value="NEFT/RTGS">NEFT / RTGS</option>
              <option value="Cash">Cash</option>
              <option value="Cheque">Cheque</option>
            </select>
          </FormField>

          <FormField label="Collection Agent">
            <select
              value={collectorAgentId}
              onChange={(e) => setCollectorAgentId(e.target.value)}
              className={SELECT_CLASS}
            >
              <option value="">Direct Branch Office</option>
              {agents.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} ({a.agentCode})
                </option>
              ))}
            </select>
          </FormField>

          <FormField
            label={`UTR / Cheque / Ref # ${paymentMode !== 'Cash' ? '' : '(Optional)'}`}
            required={paymentMode !== 'Cash'}
          >
            <input
              type="text"
              value={referenceNo}
              onChange={(e) => setReferenceNo(e.target.value)}
              placeholder={
                paymentMode === 'Cheque'
                  ? 'e.g. CHQ-482190'
                  : paymentMode === 'Cash'
                  ? 'Cash slip # (optional)'
                  : 'e.g. UTR / UPI Ref No.'
              }
              className={`${INPUT_CLASS} font-mono`}
            />
          </FormField>

          <FormField label="Remarks (Optional)" className="sm:col-span-2">
            <input
              type="text"
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="Collection agent note or remittance detail"
              className={INPUT_CLASS}
            />
          </FormField>
        </div>

        <div className="space-y-2 rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-subtle)] p-4 text-[12px]">
          <div className="flex justify-between">
            <span className="text-[var(--text-secondary)]">Net Payable Amount</span>
            <span className="font-mono text-[16px] font-semibold tabular-nums text-[var(--color-primary)]">
              {formatINR(netPayable)}
            </span>
          </div>
          {requiresVerification && (
            <p className="text-[var(--color-warning)]">
              Note: Logged as Pending Verification (Cheque clearing or ≥{' '}
              {formatINR(notificationPrefs.highValueApprovalThreshold)} threshold) and queued in
              Approvals.
            </p>
          )}
        </div>
      </form>
    </Modal>
  );
};
