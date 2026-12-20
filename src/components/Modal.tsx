import { X } from 'lucide-react';
import { useEffect, type ReactNode } from 'react';
import { IconButton } from './IconButton';

interface ModalProps {
  title: string;
  onClose: () => void;
  children: ReactNode;
  action?: ReactNode;
}

/** Sits at the bottom of a phone screen and in the middle of anything wider. */
export function Modal({ title, onClose, children, action }: ModalProps) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 sm:items-center sm:p-4"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(event) => event.stopPropagation()}
        className="flex max-h-[85vh] w-full max-w-md flex-col rounded-t-3xl bg-surface-container-high p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:rounded-3xl"
      >
        <header className="mb-3 flex items-center gap-2">
          <h2 className="min-w-0 flex-1 truncate text-lg font-bold">{title}</h2>
          {action}
          <IconButton icon={X} label="Close" onClick={onClose} />
        </header>
        <div className="no-scrollbar min-h-0 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

interface MenuItemProps {
  icon: ReactNode;
  children: ReactNode;
  onClick: () => void;
  danger?: boolean;
}

export function MenuItem({ icon, children, onClick, danger }: MenuItemProps) {
  return (
    <button
      onClick={onClick}
      className={`flex w-full items-center gap-3.5 rounded-xl p-3 text-left text-sm font-medium transition-colors hover:bg-surface-variant ${
        danger ? 'text-error' : ''
      }`}
    >
      {icon}
      {children}
    </button>
  );
}
