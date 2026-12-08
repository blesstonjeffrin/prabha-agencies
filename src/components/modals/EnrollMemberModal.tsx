import React, { useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { FormField, SELECT_CLASS } from '../ui/FormField';
import { Modal } from '../ui/Modal';

interface EnrollMemberModalProps {
  groupId: string | null;
  onClose: () => void;
}

export const EnrollMemberModal: React.FC<EnrollMemberModalProps> = ({ groupId, onClose }) => {
  const { groups, customers, memberships, enrollMemberInGroup } = useApp();
  const group = groups.find((g) => g.id === groupId);

  const availableCustomers = useMemo(() => {
    if (!group) return [];
    const enrolledIds = new Set(
      memberships.filter((m) => m.groupId === group.id).map((m) => m.customerId)
    );
    return customers.filter((c) => c.status === 'Active' && !enrolledIds.has(c.id));
  }, [group, customers, memberships]);

  const [customerId, setCustomerId] = useState('');

  React.useEffect(() => {
    if (groupId && availableCustomers.length > 0) {
      setCustomerId(availableCustomers[0].id);
    } else {
      setCustomerId('');
    }
  }, [groupId, availableCustomers]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerId || !group) return;
    const res = enrollMemberInGroup(customerId, group.id);
    if (res) onClose();
  };

  return (
    <Modal
      open={Boolean(groupId && group)}
      onClose={onClose}
      maxWidthClass="max-w-md"
      title="Enroll Subscriber"
      subtitle={group ? `${group.name} (${group.groupCode})` : undefined}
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
            form="enroll-member-form"
            disabled={!customerId}
            className="inline-flex h-[38px] items-center rounded-[7px] bg-[var(--color-primary)] px-4 text-[13px] font-medium text-white hover:bg-[var(--color-primary-hover)] disabled:opacity-50"
          >
            Assign Ticket
          </button>
        </>
      }
    >
      <form id="enroll-member-form" onSubmit={handleSubmit} className="space-y-4">
        {availableCustomers.length === 0 ? (
          <p className="text-[13px] text-[var(--text-secondary)]">
            All active subscribers are already enrolled in this chit group. Register a new
            subscriber first.
          </p>
        ) : (
          <FormField label="Select Subscriber" required>
            <select
              value={customerId}
              onChange={(e) => setCustomerId(e.target.value)}
              className={SELECT_CLASS}
            >
              {availableCustomers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.fullName} ({c.customerCode}) · KYC {c.kycStatus}
                </option>
              ))}
            </select>
          </FormField>
        )}
      </form>
    </Modal>
  );
};
