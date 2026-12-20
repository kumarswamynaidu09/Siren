import type { InputHTMLAttributes } from 'react';

interface TextFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  hint?: string;
}

export function TextField({ label, hint, ...props }: TextFieldProps) {
  return (
    <label className="block text-xs font-medium text-on-surface-variant">
      {label}
      <input
        {...props}
        className="mt-1.5 w-full rounded-xl border border-white/10 bg-surface-container px-3.5 py-2.5 text-sm text-on-surface outline-none focus:border-accent"
      />
      {hint && <span className="mt-1 block font-normal">{hint}</span>}
    </label>
  );
}
