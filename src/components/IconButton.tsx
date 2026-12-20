import type { LucideIcon } from 'lucide-react';

interface IconButtonProps {
  icon: LucideIcon;
  label: string;
  onClick: () => void;
  active?: boolean;
  filled?: boolean;
  size?: 'md' | 'lg';
}

export function IconButton({
  icon: Icon,
  label,
  onClick,
  active,
  filled,
  size = 'md',
}: IconButtonProps) {
  return (
    <button
      onClick={onClick}
      aria-label={label}
      aria-pressed={active}
      title={label}
      className={`flex shrink-0 items-center justify-center rounded-full transition-colors hover:bg-surface-container-high ${
        size === 'lg' ? 'size-12' : 'size-10'
      } ${active ? 'text-accent' : 'text-on-surface-variant hover:text-on-surface'}`}
    >
      <Icon className={size === 'lg' ? 'size-7' : 'size-5'} fill={filled ? 'currentColor' : 'none'} />
    </button>
  );
}
