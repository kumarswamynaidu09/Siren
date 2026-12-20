interface ChipsProps<T extends string> {
  options: Record<T, string>;
  value: T;
  onChange: (value: T) => void;
}

export function Chips<T extends string>({ options, value, onChange }: ChipsProps<T>) {
  return (
    <div className="no-scrollbar flex gap-2 overflow-x-auto">
      {(Object.entries(options) as [T, string][]).map(([option, label]) => (
        <button
          key={option}
          onClick={() => onChange(option)}
          aria-pressed={option === value}
          className={`shrink-0 rounded-full px-4 py-2 text-xs font-semibold transition-colors ${
            option === value
              ? 'bg-accent text-white'
              : 'bg-surface-container text-on-surface-variant hover:bg-surface-container-high'
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
