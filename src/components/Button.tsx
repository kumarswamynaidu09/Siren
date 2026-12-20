import type { LucideIcon } from 'lucide-react';
import type { ButtonHTMLAttributes } from 'react';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  icon?: LucideIcon;
  variant?: 'primary' | 'secondary';
}

export function Button({
  icon: Icon,
  variant = 'primary',
  className = '',
  children,
  ...props
}: ButtonProps) {
  const colors =
    variant === 'primary'
      ? 'bg-accent text-white hover:brightness-110'
      : 'bg-surface-variant hover:brightness-110';
  return (
    <button
      type="button"
      {...props}
      className={`flex items-center justify-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold transition disabled:opacity-50 ${colors} ${className}`}
    >
      {Icon && <Icon className="size-4.5" />}
      {children}
    </button>
  );
}
