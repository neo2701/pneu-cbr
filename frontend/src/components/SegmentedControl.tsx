interface Option<T extends string> {
  value: T;
  label: string;
}

interface SegmentedControlProps<T extends string> {
  id?: string;
  label: string;
  value: T;
  options: readonly Option<T>[];
  onChange: (value: T) => void;
  dangerValues?: readonly T[];
}

export function SegmentedControl<T extends string>({
  id,
  label,
  value,
  options,
  onChange,
  dangerValues = [],
}: SegmentedControlProps<T>) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-xs font-semibold tracking-tight text-slate-600">
        {label}
      </label>
      <div
        id={id}
        role="radiogroup"
        aria-label={label}
        className="inline-flex rounded-lg border border-slate-200 bg-slate-100/80 p-0.5"
      >
        {options.map((opt) => {
          const active = opt.value === value;
          const isDanger = active && dangerValues.includes(opt.value);
          return (
            <button
              key={opt.value}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => onChange(opt.value)}
              className={[
                'btn-tactile flex-1 cursor-pointer rounded-md px-2.5 py-1.5 text-xs font-medium',
                active
                  ? isDanger
                    ? 'bg-rose-600 text-white shadow-xs'
                    : 'bg-white text-slate-900 shadow-xs ring-1 ring-slate-200/80'
                  : 'text-slate-600 hover:text-slate-900',
              ].join(' ')}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
