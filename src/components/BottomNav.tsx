import { House, LibraryBig, ListMusic, RefreshCw, type LucideIcon } from 'lucide-react';
import type { NavTab } from '../types';

const TABS: { id: NavTab; label: string; icon: LucideIcon }[] = [
  { id: 'home', label: 'Home', icon: House },
  { id: 'library', label: 'Library', icon: LibraryBig },
  { id: 'rotation', label: 'Rotation', icon: RefreshCw },
  { id: 'playlists', label: 'Playlists', icon: ListMusic },
];

interface BottomNavProps {
  current: NavTab;
  onSelect: (tab: NavTab) => void;
}

export function BottomNav({ current, onSelect }: BottomNavProps) {
  return (
    <nav className="border-t border-white/5 bg-surface pb-[env(safe-area-inset-bottom)]">
      <div className="mx-auto flex h-16 max-w-xl justify-around px-4">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => onSelect(id)}
            aria-current={current === id ? 'page' : undefined}
            className={`flex w-16 flex-col items-center justify-center gap-1 text-[11px] transition-colors ${
              current === id
                ? 'font-semibold text-accent'
                : 'text-on-surface-variant hover:text-on-surface'
            }`}
          >
            <Icon className="size-5.5" />
            {label}
          </button>
        ))}
      </div>
    </nav>
  );
}
