import React from 'react';

interface FormFieldProps {
  label: string;
  required?: boolean;
  error?: string;
  hint?: string;
  className?: string;
  children: React.ReactNode;
}

export const FormField: React.FC<FormFieldProps> = ({
  label,
  required,
  error,
  hint,
  className = '',
  children,
}) => {
  return (
    <div className={className}>
      <label className="mb-1.5 block text-[12px] font-medium text-[var(--text-secondary)]">
        {label}
        {required && <span className="ml-0.5 text-[var(--color-danger)]">*</span>}
      </label>
      {children}
      {error && <p className="mt-1 text-[11.5px] font-medium text-[var(--color-danger)]">{error}</p>}
      {!error && hint && <p className="mt-1 text-[11.5px] text-[var(--text-muted)]">{hint}</p>}
    </div>
  );
};

export const INPUT_CLASS =
  'h-[38px] w-full rounded-[7px] border border-[var(--border-default)] bg-[var(--bg-input)] px-3 text-[13.5px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--color-primary)] focus:outline-none disabled:cursor-not-allowed disabled:opacity-60';

export const SELECT_CLASS =
  'h-[38px] w-full rounded-[7px] border border-[var(--border-default)] bg-[var(--bg-input)] px-3 text-[13.5px] text-[var(--text-primary)] focus:border-[var(--color-primary)] focus:outline-none disabled:cursor-not-allowed disabled:opacity-60';
