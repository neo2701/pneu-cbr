import type {
  CaseInput,
  CoughType,
  FeverLevel,
  Gender,
  SeverityLevel,
  SputumColor,
  YesNo,
} from '../types/cbr';

export type EditableCaseFields = CaseInput & { Diagnosis: YesNo };

interface CaseEditFormFieldsProps {
  value: EditableCaseFields;
  onChange: (next: EditableCaseFields) => void;
  diagnosisLabel?: string;
}

export function CaseEditFormFields({
  value,
  onChange,
  diagnosisLabel = 'Diagnosis Klinis',
}: CaseEditFormFieldsProps) {
  return (
    <div className="flex flex-col gap-gutter-md">
      <div className="flex flex-col gap-1">
        <label htmlFor="edit-diagnosis" className="font-label text-label-md text-light-on-surface">
          {diagnosisLabel}
        </label>
        <select
          id="edit-diagnosis"
          value={value.Diagnosis}
          onChange={(e) => onChange({ ...value, Diagnosis: e.target.value as YesNo })}
          className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-2 focus:ring-light-primary/20"
        >
          <option value="Yes">Yes — Sakit Paru (Pneumonia)</option>
          <option value="No">No — Tidak Sakit Paru</option>
        </select>
      </div>

      <div className="grid grid-cols-2 gap-gutter-sm">
        <label className="flex flex-col gap-1">
          <span className="font-label text-label-sm text-light-on-surface">Jenis Kelamin</span>
          <select
            value={value.Gender}
            onChange={(e) => onChange({ ...value, Gender: e.target.value as Gender })}
            className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-body-md"
          >
            <option value="F">Perempuan (F)</option>
            <option value="M">Laki-laki (M)</option>
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-label text-label-sm text-light-on-surface">Usia (Tahun)</span>
          <input
            type="number"
            required
            min={0}
            max={120}
            value={Number.isNaN(value.Age) ? '' : value.Age}
            onChange={(e) => onChange({ ...value, Age: parseFloat(e.target.value) })}
            className="w-full rounded border border-light-outline-variant px-3 py-2 font-mono text-mono-md tabular-nums"
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-label text-label-sm text-light-on-surface">SpO₂ (%)</span>
          <input
            type="number"
            required
            min={50}
            max={100}
            value={Number.isNaN(value.Oxygen_saturation) ? '' : value.Oxygen_saturation}
            onChange={(e) => onChange({ ...value, Oxygen_saturation: parseFloat(e.target.value) })}
            className="w-full rounded border border-light-outline-variant px-3 py-2 font-mono text-mono-md tabular-nums"
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-label text-label-sm text-light-on-surface">Suhu (°C)</span>
          <input
            type="number"
            required
            step="0.1"
            min={34}
            max={45}
            value={Number.isNaN(value.Temperature) ? '' : value.Temperature}
            onChange={(e) => onChange({ ...value, Temperature: parseFloat(e.target.value) })}
            className="w-full rounded border border-light-outline-variant px-3 py-2 font-mono text-mono-md tabular-nums"
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-label text-label-sm text-light-on-surface">Batuk (Cough)</span>
          <select
            value={value.Cough}
            onChange={(e) => onChange({ ...value, Cough: e.target.value as CoughType })}
            className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-body-md"
          >
            <option value="None">None</option>
            <option value="Dry">Dry</option>
            <option value="Wet">Wet</option>
            <option value="Bloody">Bloody</option>
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-label text-label-sm text-light-on-surface">Demam (Fever)</span>
          <select
            value={value.Fever}
            onChange={(e) => onChange({ ...value, Fever: e.target.value as FeverLevel })}
            className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-body-md"
          >
            <option value="None">None</option>
            <option value="Low">Low</option>
            <option value="Moderate">Moderate</option>
            <option value="High">High</option>
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-label text-label-sm text-light-on-surface">Sesak Napas</span>
          <select
            value={value.Shortness_of_breath}
            onChange={(e) =>
              onChange({ ...value, Shortness_of_breath: e.target.value as SeverityLevel })
            }
            className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-body-md"
          >
            <option value="None">None</option>
            <option value="Mild">Mild</option>
            <option value="Moderate">Moderate</option>
            <option value="Severe">Severe</option>
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-label text-label-sm text-light-on-surface">Nyeri Dada</span>
          <select
            value={value.Chest_pain}
            onChange={(e) => onChange({ ...value, Chest_pain: e.target.value as SeverityLevel })}
            className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-body-md"
          >
            <option value="None">None</option>
            <option value="Mild">Mild</option>
            <option value="Moderate">Moderate</option>
            <option value="Severe">Severe</option>
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-label text-label-sm text-light-on-surface">Kelelahan</span>
          <select
            value={value.Fatigue}
            onChange={(e) => onChange({ ...value, Fatigue: e.target.value as SeverityLevel })}
            className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-body-md"
          >
            <option value="None">None</option>
            <option value="Mild">Mild</option>
            <option value="Moderate">Moderate</option>
            <option value="Severe">Severe</option>
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-label text-label-sm text-light-on-surface">Warna Dahak</span>
          <select
            value={value.Sputum_color}
            onChange={(e) => onChange({ ...value, Sputum_color: e.target.value as SputumColor })}
            className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-body-md"
          >
            <option value="Clear">Clear</option>
            <option value="Yellow">Yellow</option>
            <option value="Green">Green</option>
            <option value="Bloody">Bloody</option>
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-label text-label-sm text-light-on-surface">Crackles (Ronki)</span>
          <select
            value={value.Crackles}
            onChange={(e) => onChange({ ...value, Crackles: e.target.value as YesNo })}
            className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-body-md"
          >
            <option value="Yes">Yes</option>
            <option value="No">No</option>
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-label text-label-sm text-light-on-surface">
            Linglung (Confusion)
          </span>
          <select
            value={value.Confusion}
            onChange={(e) => onChange({ ...value, Confusion: e.target.value as YesNo })}
            className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-body-md"
          >
            <option value="Yes">Yes</option>
            <option value="No">No</option>
          </select>
        </label>
      </div>
    </div>
  );
}
