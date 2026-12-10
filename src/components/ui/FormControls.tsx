import React, { useId, useState } from 'react';
import { Eye, EyeOff, Search, X } from 'lucide-react';

export interface FieldProps {
  label: string;
  htmlFor?: string;
  required?: boolean;
  hint?: string;
  error?: string;
  children: React.ReactNode;
  className?: string;
}

export function Field({
  label,
  htmlFor,
  required,
  hint,
  error,
  children,
  className = '',
}: FieldProps) {
  return (
    <div className={`space-y-1.5 ${className}`}>
      <label
        htmlFor={htmlFor}
        className="block text-[13px] font-medium text-[var(--foreground)]"
      >
        {label}
        {required && (
          <span className="text-[var(--destructive-text)] ml-1" aria-hidden="true">
            *
          </span>
        )}
      </label>
      {children}
      {error ? (
        <p role="alert" className="text-[12px] text-[var(--destructive-text)] leading-snug">
          {error}
        </p>
      ) : hint ? (
        <p className="text-[12px] text-[var(--muted-foreground)] leading-snug">{hint}</p>
      ) : null}
    </div>
  );
}

const CONTROL_BASE =
  'w-full rounded-[var(--radius-control)] border bg-[var(--card)] text-[14px] text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] transition-colors duration-[120ms] focus:outline-none focus:border-[var(--ring)] disabled:opacity-55 disabled:bg-[var(--muted)]';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  hasError?: boolean;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(function Input(
  { hasError = false, className = '', ...rest },
  ref,
) {
  return (
    <input
      ref={ref}
      aria-invalid={hasError || undefined}
      className={`${CONTROL_BASE} min-h-[38px] px-3 py-2 ${
        hasError ? 'border-[var(--destructive)]' : 'border-[var(--input)] hover:border-[var(--border-strong)]'
      } ${className}`}
      {...rest}
    />
  );
});

export interface PasswordInputProps extends Omit<InputProps, 'type'> {}

export const PasswordInput = React.forwardRef<HTMLInputElement, PasswordInputProps>(
  function PasswordInput({ hasError = false, className = '', ...rest }, ref) {
    const [visible, setVisible] = useState(false);

    return (
      <div className="relative">
        <input
          ref={ref}
          type={visible ? 'text' : 'password'}
          aria-invalid={hasError || undefined}
          className={`${CONTROL_BASE} min-h-[38px] pl-3 pr-10 py-2 ${
            hasError
              ? 'border-[var(--destructive)]'
              : 'border-[var(--input)] hover:border-[var(--border-strong)]'
          } ${className}`}
          {...rest}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? 'Hide password' : 'Show password'}
          className="absolute right-1.5 top-1/2 -translate-y-1/2 h-7 w-7 inline-flex items-center justify-center rounded-[var(--radius-control)] text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:bg-[var(--muted)]"
        >
          {visible ? <EyeOff className="w-4 h-4" strokeWidth={1.75} /> : <Eye className="w-4 h-4" strokeWidth={1.75} />}
        </button>
      </div>
    );
  },
);

export interface SearchInputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'> {
  onClear?: () => void;
}

export const SearchInput = React.forwardRef<HTMLInputElement, SearchInputProps>(function SearchInput(
  { value, onClear, className = '', ...rest },
  ref,
) {
  const hasValue = typeof value === 'string' && value.length > 0;

  return (
    <div className={`relative ${className}`}>
      <Search
        className="w-4 h-4 text-[var(--muted-foreground)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
        strokeWidth={1.75}
        aria-hidden="true"
      />
      <input
        ref={ref}
        type="search"
        value={value}
        className={`${CONTROL_BASE} min-h-[38px] pl-9 ${hasValue && onClear ? 'pr-8' : 'pr-3'} py-2 border-[var(--input)] hover:border-[var(--border-strong)]`}
        {...rest}
      />
      {hasValue && onClear && (
        <button
          type="button"
          onClick={onClear}
          aria-label="Clear search"
          className="absolute right-1.5 top-1/2 -translate-y-1/2 h-6 w-6 inline-flex items-center justify-center rounded-[var(--radius-control)] text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:bg-[var(--muted)]"
        >
          <X className="w-3.5 h-3.5" strokeWidth={1.75} />
        </button>
      )}
    </div>
  );
});

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  hasError?: boolean;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(
  { hasError = false, className = '', ...rest },
  ref,
) {
  return (
    <textarea
      ref={ref}
      aria-invalid={hasError || undefined}
      className={`${CONTROL_BASE} px-3 py-2 leading-relaxed resize-y ${
        hasError ? 'border-[var(--destructive)]' : 'border-[var(--input)] hover:border-[var(--border-strong)]'
      } ${className}`}
      {...rest}
    />
  );
});

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  hasError?: boolean;
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(function Select(
  { hasError = false, className = '', children, ...rest },
  ref,
) {
  return (
    <select
      ref={ref}
      aria-invalid={hasError || undefined}
      className={`${CONTROL_BASE} min-h-[38px] px-3 py-2 ${
        hasError ? 'border-[var(--destructive)]' : 'border-[var(--input)] hover:border-[var(--border-strong)]'
      } ${className}`}
      {...rest}
    >
      {children}
    </select>
  );
});

export interface CheckboxProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label: string;
  description?: string;
}

export function Checkbox({ label, description, id, className = '', ...rest }: CheckboxProps) {
  const autoId = useId();
  const fieldId = id || autoId;

  return (
    <label
      htmlFor={fieldId}
      className={`inline-flex items-start gap-2.5 text-[14px] text-[var(--foreground)] select-none ${
        rest.disabled ? 'opacity-55 cursor-not-allowed' : 'cursor-pointer'
      } ${className}`}
    >
      <input
        id={fieldId}
        type="checkbox"
        className="mt-0.5 h-4 w-4 rounded-[4px] border border-[var(--input)] accent-[var(--primary)] shrink-0"
        {...rest}
      />
      <span className="leading-snug">
        <span className="block font-medium text-[13px]">{label}</span>
        {description && (
          <span className="block text-[12px] text-[var(--muted-foreground)] mt-0.5">
            {description}
          </span>
        )}
      </span>
    </label>
  );
}

export interface SwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  description?: string;
  disabled?: boolean;
  className?: string;
}

export function Switch({
  checked,
  onChange,
  label,
  description,
  disabled = false,
  className = '',
}: SwitchProps) {
  return (
    <div className={`flex items-center justify-between gap-3 ${className}`}>
      <div className="min-w-0">
        <p className="text-[13px] font-medium text-[var(--foreground)]">{label}</p>
        {description && (
          <p className="text-[12px] text-[var(--muted-foreground)] mt-0.5">{description}</p>
        )}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors duration-[120ms] disabled:opacity-50 ${
          checked
            ? 'bg-[var(--primary)] border-transparent'
            : 'bg-[var(--muted)] border-[var(--border-strong)]'
        }`}
      >
        <span
          className={`inline-block h-3.5 w-3.5 rounded-full bg-white transition-transform duration-[120ms] ${
            checked ? 'translate-x-4' : 'translate-x-0.5'
          }`}
        />
      </button>
    </div>
  );
}
