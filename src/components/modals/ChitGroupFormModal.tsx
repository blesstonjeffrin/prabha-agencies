import React, { useEffect, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { ChitGroup, ChitGroupStatus } from '../../types/chitfund';
import { formatINR } from '../../utils/formatters';
import { FormField, INPUT_CLASS, SELECT_CLASS } from '../ui/FormField';
import { Modal } from '../ui/Modal';

interface ChitGroupFormModalProps {
  open: boolean;
  initialGroup?: ChitGroup | null;
  onClose: () => void;
}

export const ChitGroupFormModal: React.FC<ChitGroupFormModalProps> = ({
  open,
  initialGroup,
  onClose,
}) => {
  const { branches, createChitGroup, updateChitGroup } = useApp();

  const [name, setName] = useState('');
  const [branchId, setBranchId] = useState(branches[0]?.id ?? 'br_chn');
  const [chitValue, setChitValue] = useState('1000000');
  const [durationMonths, setDurationMonths] = useState('20');
  const [foremanCommissionPct, setForemanCommissionPct] = useState('5');
  const [maxDiscountPct, setMaxDiscountPct] = useState('30');
  const [startDate, setStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [nextAuctionDate, setNextAuctionDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 14);
    return d.toISOString().slice(0, 10);
  });
  const [status, setStatus] = useState<ChitGroupStatus>('Active');
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      if (initialGroup) {
        setName(initialGroup.name);
        setBranchId(initialGroup.branchId);
        setChitValue(String(initialGroup.chitValue));
        setDurationMonths(String(initialGroup.durationMonths));
        setForemanCommissionPct(String(initialGroup.foremanCommissionPct));
        setMaxDiscountPct(String(initialGroup.maxDiscountPct));
        setStartDate(initialGroup.startDate);
        setNextAuctionDate(initialGroup.nextAuctionDate);
        setStatus(initialGroup.status);
      } else {
        setName('');
        setBranchId(branches[0]?.id ?? 'br_chn');
        setChitValue('1000000');
        setDurationMonths('20');
        setForemanCommissionPct('5');
        setMaxDiscountPct('30');
        setStartDate(new Date().toISOString().slice(0, 10));
        const d = new Date();
        d.setDate(d.getDate() + 14);
        setNextAuctionDate(d.toISOString().slice(0, 10));
        setStatus('Active');
      }
      setError('');
    }
  }, [open, initialGroup, branches]);

  const valNum = Number(chitValue) || 0;
  const durNum = Math.max(1, Number(durationMonths) || 1);
  const monthlyInstallment = Math.round(valNum / durNum);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 3) {
      setError('Group series name must be at least 3 characters.');
      return;
    }
    if (valNum < 100000) {
      setError('Chit pool value must be at least ₹1,00,000.');
      return;
    }
    if (durNum < 5 || durNum > 60) {
      setError('Duration must be between 5 and 60 months.');
      return;
    }

    if (initialGroup) {
      const ok = updateChitGroup(initialGroup.id, {
        name: name.trim(),
        branchId,
        foremanCommissionPct: Number(foremanCommissionPct) || 5,
        maxDiscountPct: Number(maxDiscountPct) || 30,
        nextAuctionDate,
        status,
      });
      if (ok) onClose();
    } else {
      const created = createChitGroup({
        name: name.trim(),
        branchId,
        chitValue: valNum,
        durationMonths: durNum,
        memberCapacity: durNum,
        foremanCommissionPct: Number(foremanCommissionPct) || 5,
        maxDiscountPct: Number(maxDiscountPct) || 30,
        startDate,
        nextAuctionDate,
      });
      if (created) onClose();
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      maxWidthClass="max-w-lg"
      title={initialGroup ? `Edit Group · ${initialGroup.groupCode}` : 'Create New Chit Group'}
      subtitle="Configure pool denomination, duration, and statutory auction rules."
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
            form="chit-group-form-modal"
            className="inline-flex h-[38px] items-center rounded-[7px] bg-[var(--color-primary)] px-4 text-[13px] font-medium text-white hover:bg-[var(--color-primary-hover)]"
          >
            {initialGroup ? 'Save Group Changes' : 'Launch Chit Group'}
          </button>
        </>
      }
    >
      <form id="chit-group-form-modal" onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-[7px] bg-[var(--color-danger-bg)] px-3 py-2 text-[12px] text-[var(--color-danger)]">
            {error}
          </div>
        )}

        <FormField label="Group Series Name" required>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Sapphire Business Series C"
            className={INPUT_CLASS}
          />
        </FormField>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField label="Branch">
            <select
              value={branchId}
              onChange={(e) => setBranchId(e.target.value)}
              className={SELECT_CLASS}
            >
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name} ({b.code})
                </option>
              ))}
            </select>
          </FormField>

          <FormField label="Chit Pool Value (INR)" required>
            <input
              type="number"
              step={50000}
              disabled={Boolean(initialGroup)}
              value={chitValue}
              onChange={(e) => setChitValue(e.target.value)}
              className={`${INPUT_CLASS} font-mono tabular-nums`}
            />
          </FormField>

          <FormField label="Duration / Capacity (Months)" required>
            <input
              type="number"
              min={5}
              max={60}
              disabled={Boolean(initialGroup)}
              value={durationMonths}
              onChange={(e) => setDurationMonths(e.target.value)}
              className={`${INPUT_CLASS} font-mono tabular-nums`}
            />
          </FormField>

          <FormField label="Foreman Commission (%)">
            <input
              type="number"
              step="0.5"
              min={1}
              max={10}
              value={foremanCommissionPct}
              onChange={(e) => setForemanCommissionPct(e.target.value)}
              className={`${INPUT_CLASS} font-mono tabular-nums`}
            />
          </FormField>

          <FormField label="Max Auction Discount (%)">
            <input
              type="number"
              min={10}
              max={45}
              value={maxDiscountPct}
              onChange={(e) => setMaxDiscountPct(e.target.value)}
              className={`${INPUT_CLASS} font-mono tabular-nums`}
            />
          </FormField>

          <FormField label="Next Auction Date">
            <input
              type="date"
              value={nextAuctionDate}
              onChange={(e) => setNextAuctionDate(e.target.value)}
              className={INPUT_CLASS}
            />
          </FormField>

          <FormField label="Commencement Date">
            <input
              type="date"
              disabled={Boolean(initialGroup)}
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className={INPUT_CLASS}
            />
          </FormField>

          {initialGroup && (
            <FormField label="Group Status">
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as ChitGroupStatus)}
                className={SELECT_CLASS}
              >
                <option value="Active">Active</option>
                <option value="Forming">Forming</option>
                <option value="Completed">Completed</option>
              </select>
            </FormField>
          )}
        </div>

        <div className="rounded-[8px] border border-[var(--border-default)] bg-[var(--bg-subtle)] px-4 py-3 text-[12px]">
          <div className="flex items-center justify-between">
            <span className="text-[var(--text-secondary)]">
              Calculated Base Monthly Installment
            </span>
            <span className="font-mono text-[14px] font-semibold tabular-nums text-[var(--text-heading)]">
              {formatINR(monthlyInstallment)} / ticket
            </span>
          </div>
        </div>
      </form>
    </Modal>
  );
};
