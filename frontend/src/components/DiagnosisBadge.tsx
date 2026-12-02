export function DiagnosisBadge({
  diagnosis,
  verbose = false,
}: {
  diagnosis: 'Yes' | 'No' | string;
  verbose?: boolean;
}) {
  const isYes = diagnosis === 'Yes';
  return (
    <span
      className={[
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold',
        isYes
          ? 'bg-rose-50 text-rose-700 ring-1 ring-inset ring-rose-600/20'
          : 'bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/20',
      ].join(' ')}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${isYes ? 'bg-rose-500' : 'bg-emerald-500'}`} />
      {verbose ? (isYes ? 'Yes (Sakit Paru)' : 'No (Sehat)') : diagnosis}
    </span>
  );
}

export function StatusBadge({
  status,
  patientId,
}: {
  status: string;
  patientId?: string;
}) {
  const isRetained = status === 'Retained';
  return (
    <span
      className={[
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium',
        isRetained
          ? 'bg-teal-50 text-teal-700 ring-1 ring-inset ring-teal-600/20'
          : 'bg-amber-50 text-amber-800 ring-1 ring-inset ring-amber-600/20',
      ].join(' ')}
    >
      {isRetained ? `Retained${patientId ? ` (${patientId})` : ''}` : 'Menunggu Revise'}
    </span>
  );
}
