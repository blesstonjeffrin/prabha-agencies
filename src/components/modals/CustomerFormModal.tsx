import React, { useEffect, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { Customer, KycStatus } from '../../types/chitfund';
import { isValidEmail, isValidPAN, isValidPhone } from '../../utils/formatters';
import { FormField, INPUT_CLASS, SELECT_CLASS } from '../ui/FormField';
import { Modal } from '../ui/Modal';

interface CustomerFormModalProps {
  open: boolean;
  initialCustomer?: Customer | null;
  onClose: () => void;
  onSaved?: (customer: Customer) => void;
}

export const CustomerFormModal: React.FC<CustomerFormModalProps> = ({
  open,
  initialCustomer,
  onClose,
  onSaved,
}) => {
  const { branches, agents, addCustomer, updateCustomer } = useApp();

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [panNumber, setPanNumber] = useState('');
  const [aadhaarMasked, setAadhaarMasked] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [branchId, setBranchId] = useState(branches[0]?.id ?? 'br_chn');
  const [assignedAgentId, setAssignedAgentId] = useState(agents[0]?.id ?? '');
  const [occupation, setOccupation] = useState('');
  const [monthlyIncome, setMonthlyIncome] = useState('150000');
  const [nomineeName, setNomineeName] = useState('');
  const [nomineeRelation, setNomineeRelation] = useState('Spouse');
  const [guarantorName, setGuarantorName] = useState('');
  const [guarantorPhone, setGuarantorPhone] = useState('');
  const [kycStatus, setKycStatus] = useState<KycStatus>('Pending');
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (open) {
      if (initialCustomer) {
        setFullName(initialCustomer.fullName);
        setPhone(initialCustomer.phone);
        setEmail(initialCustomer.email);
        setPanNumber(initialCustomer.panNumber);
        setAadhaarMasked(initialCustomer.aadhaarMasked);
        setAddress(initialCustomer.address);
        setCity(initialCustomer.city);
        setBranchId(initialCustomer.branchId);
        setAssignedAgentId(initialCustomer.assignedAgentId ?? '');
        setOccupation(initialCustomer.occupation);
        setMonthlyIncome(String(initialCustomer.monthlyIncome));
        setNomineeName(initialCustomer.nomineeName);
        setNomineeRelation(initialCustomer.nomineeRelation);
        setGuarantorName(initialCustomer.guarantorName);
        setGuarantorPhone(initialCustomer.guarantorPhone);
        setKycStatus(initialCustomer.kycStatus);
      } else {
        const defaultBranch = branches[0]?.id ?? 'br_chn';
        setFullName('');
        setPhone('');
        setEmail('');
        setPanNumber('');
        setAadhaarMasked('XXXX-XXXX-');
        setAddress('');
        setCity(branches[0]?.city ?? 'Chennai');
        setBranchId(defaultBranch);
        setAssignedAgentId(agents.find((a) => a.branchId === defaultBranch)?.id ?? agents[0]?.id ?? '');
        setOccupation('');
        setMonthlyIncome('150000');
        setNomineeName('');
        setNomineeRelation('Spouse');
        setGuarantorName('');
        setGuarantorPhone('');
        setKycStatus('Pending');
      }
      setErrors({});
    }
  }, [open, initialCustomer, branches, agents]);

  const validate = () => {
    const e: Record<string, string> = {};
    if (fullName.trim().length < 2) e.fullName = 'Full legal name is required.';
    if (!isValidPhone(phone)) e.phone = 'Enter a valid 10-digit Indian mobile number.';
    if (!isValidEmail(email)) e.email = 'Enter a valid email address.';
    if (!isValidPAN(panNumber)) e.panNumber = 'PAN must match format ABCDE1234F.';
    if (!address.trim()) e.address = 'Address is required.';
    if (!nomineeName.trim()) e.nomineeName = 'Nominee name is required.';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!validate()) return;

    if (initialCustomer) {
      const ok = updateCustomer(initialCustomer.id, {
        fullName: fullName.trim(),
        phone: phone.trim(),
        email: email.trim(),
        panNumber: panNumber.trim().toUpperCase(),
        aadhaarMasked: aadhaarMasked.trim(),
        address: address.trim(),
        city: city.trim(),
        branchId,
        assignedAgentId: assignedAgentId || undefined,
        occupation: occupation.trim() || 'Business',
        monthlyIncome: Number(monthlyIncome) || 0,
        nomineeName: nomineeName.trim(),
        nomineeRelation: nomineeRelation.trim(),
        guarantorName: guarantorName.trim() || 'Pending Assignment',
        guarantorPhone: guarantorPhone.trim() || '—',
        kycStatus,
      });
      if (ok) onClose();
    } else {
      const created = addCustomer({
        fullName: fullName.trim(),
        phone: phone.trim(),
        email: email.trim(),
        panNumber: panNumber.trim().toUpperCase(),
        aadhaarMasked: aadhaarMasked.trim() || 'XXXX-XXXX-0000',
        address: address.trim(),
        city: city.trim() || 'Chennai',
        branchId,
        assignedAgentId: assignedAgentId || undefined,
        occupation: occupation.trim() || 'Business',
        monthlyIncome: Number(monthlyIncome) || 0,
        nomineeName: nomineeName.trim(),
        nomineeRelation: nomineeRelation.trim(),
        guarantorName: guarantorName.trim() || 'Pending Assignment',
        guarantorPhone: guarantorPhone.trim() || '—',
        kycStatus,
        standing: 'Regular',
      });
      if (created) {
        onSaved?.(created);
        onClose();
      }
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      maxWidthClass="max-w-2xl"
      title={initialCustomer ? `Edit ${initialCustomer.fullName}` : 'Add New Subscriber'}
      subtitle="Enter subscriber personal, KYC, branch assignment, nominee, and guarantor details."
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
            form="customer-form-modal"
            className="inline-flex h-[38px] items-center rounded-[7px] bg-[var(--color-primary)] px-4 text-[13px] font-medium text-white hover:bg-[var(--color-primary-hover)]"
          >
            {initialCustomer ? 'Save Changes' : 'Create Subscriber'}
          </button>
        </>
      }
    >
      <form id="customer-form-modal" onSubmit={handleSubmit} className="space-y-6">
        <section className="space-y-4">
          <h3 className="border-b border-[var(--border-divider)] pb-2 text-[12px] font-semibold uppercase tracking-[0.05em] text-[var(--text-secondary)]">
            1. Subscriber Identity & KYC
          </h3>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField label="Full Name / Business Entity" required error={errors.fullName} className="sm:col-span-2">
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g. Sri Lakshmi Enterprises"
                className={INPUT_CLASS}
              />
            </FormField>

            <FormField label="Mobile Number" required error={errors.phone}>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98400 12345"
                className={INPUT_CLASS}
              />
            </FormField>

            <FormField label="Email Address" required error={errors.email}>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="finance@company.in"
                className={INPUT_CLASS}
              />
            </FormField>

            <FormField label="PAN Number" required error={errors.panNumber}>
              <input
                type="text"
                value={panNumber}
                onChange={(e) => setPanNumber(e.target.value.toUpperCase())}
                maxLength={10}
                placeholder="ABCDE1234F"
                className={`${INPUT_CLASS} font-mono uppercase`}
              />
            </FormField>

            <FormField label="Aadhaar (Last 4 Masked)">
              <input
                type="text"
                value={aadhaarMasked}
                onChange={(e) => setAadhaarMasked(e.target.value)}
                placeholder="XXXX-XXXX-4829"
                className={`${INPUT_CLASS} font-mono`}
              />
            </FormField>

            <FormField label="KYC Verification Status">
              <select
                value={kycStatus}
                onChange={(e) => setKycStatus(e.target.value as KycStatus)}
                className={SELECT_CLASS}
              >
                <option value="Verified">Verified</option>
                <option value="Pending">Pending</option>
                <option value="Incomplete">Incomplete</option>
              </select>
            </FormField>

            <FormField label="Occupation / Business Line">
              <input
                type="text"
                value={occupation}
                onChange={(e) => setOccupation(e.target.value)}
                placeholder="e.g. Wholesale Trading"
                className={INPUT_CLASS}
              />
            </FormField>
          </div>
        </section>

        <section className="space-y-4">
          <h3 className="border-b border-[var(--border-divider)] pb-2 text-[12px] font-semibold uppercase tracking-[0.05em] text-[var(--text-secondary)]">
            2. Address, Branch & Agent Assignment
          </h3>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField label="Registered Address" required error={errors.address} className="sm:col-span-2">
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Street, Area, Landmark"
                className={INPUT_CLASS}
              />
            </FormField>

            <FormField label="City">
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className={INPUT_CLASS}
              />
            </FormField>

            <FormField label="Declared Monthly Income (INR)">
              <input
                type="number"
                min={0}
                value={monthlyIncome}
                onChange={(e) => setMonthlyIncome(e.target.value)}
                className={`${INPUT_CLASS} font-mono tabular-nums`}
              />
            </FormField>

            <FormField label="Assigned Branch" required>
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

            <FormField label="Assigned Collection Agent">
              <select
                value={assignedAgentId}
                onChange={(e) => setAssignedAgentId(e.target.value)}
                className={SELECT_CLASS}
              >
                <option value="">Unassigned (Branch Direct)</option>
                {agents.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} ({a.agentCode})
                  </option>
                ))}
              </select>
            </FormField>
          </div>
        </section>

        <section className="space-y-4">
          <h3 className="border-b border-[var(--border-divider)] pb-2 text-[12px] font-semibold uppercase tracking-[0.05em] text-[var(--text-secondary)]">
            3. Nominee & Guarantor Details
          </h3>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField label="Nominee Name" required error={errors.nomineeName}>
              <input
                type="text"
                value={nomineeName}
                onChange={(e) => setNomineeName(e.target.value)}
                className={INPUT_CLASS}
              />
            </FormField>

            <FormField label="Nominee Relation">
              <input
                type="text"
                value={nomineeRelation}
                onChange={(e) => setNomineeRelation(e.target.value)}
                className={INPUT_CLASS}
              />
            </FormField>

            <FormField label="Guarantor Name">
              <input
                type="text"
                value={guarantorName}
                onChange={(e) => setGuarantorName(e.target.value)}
                className={INPUT_CLASS}
              />
            </FormField>

            <FormField label="Guarantor Phone">
              <input
                type="tel"
                value={guarantorPhone}
                onChange={(e) => setGuarantorPhone(e.target.value)}
                className={INPUT_CLASS}
              />
            </FormField>
          </div>
        </section>
      </form>
    </Modal>
  );
};
