import React, { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { diagnoseCase } from '../api/client';
import { useAppContext } from '../context/AppContext';
import type {
  CaseInput,
  CoughType,
  CbrResult,
  FeverLevel,
  Gender,
  SeverityLevel,
  SputumColor,
  YesNo,
} from '../types/cbr';

const PRESETS: Record<'high' | 'pediatric' | 'mild', CaseInput> = {
  high: {
    Gender: 'F',
    Age: 62,
    Cough: 'Bloody',
    Fever: 'High',
    Shortness_of_breath: 'Severe',
    Chest_pain: 'Moderate',
    Fatigue: 'Severe',
    Confusion: 'Yes',
    Oxygen_saturation: 88,
    Crackles: 'Yes',
    Sputum_color: 'Green',
    Temperature: 40.2,
  },
  pediatric: {
    Gender: 'M',
    Age: 5,
    Cough: 'Wet',
    Fever: 'High',
    Shortness_of_breath: 'Moderate',
    Chest_pain: 'Severe',
    Fatigue: 'Mild',
    Confusion: 'No',
    Oxygen_saturation: 93,
    Crackles: 'Yes',
    Sputum_color: 'Green',
    Temperature: 40.6,
  },
  mild: {
    Gender: 'M',
    Age: 26,
    Cough: 'Dry',
    Fever: 'None',
    Shortness_of_breath: 'None',
    Chest_pain: 'None',
    Fatigue: 'Mild',
    Confusion: 'No',
    Oxygen_saturation: 98,
    Crackles: 'No',
    Sputum_color: 'Clear',
    Temperature: 36.7,
  },
};

const DEFAULT_RESET: CaseInput = {
  Gender: 'F',
  Age: 30,
  Cough: 'None',
  Fever: 'None',
  Shortness_of_breath: 'None',
  Chest_pain: 'None',
  Fatigue: 'None',
  Confusion: 'No',
  Oxygen_saturation: 98,
  Crackles: 'No',
  Sputum_color: 'Clear',
  Temperature: 36.8,
};

interface SegmentedOption<T extends string> {
  value: T;
  label: string;
}

function SegmentedGroup<T extends string>({
  label,
  options,
  value,
  onChange,
  colsClass,
}: {
  label: string;
  options: SegmentedOption<T>[];
  value: T;
  onChange: (val: T) => void;
  colsClass: string;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={`grid ${colsClass} gap-1 p-1 rounded bg-light-surface-container border border-light-outline-variant`}
    >
      {options.map((opt, idx) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="radio"
            aria-checked={active}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(opt.value)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
                e.preventDefault();
                onChange(options[(idx + 1) % options.length].value);
              } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
                e.preventDefault();
                onChange(options[(idx - 1 + options.length) % options.length].value);
              }
            }}
            className={`py-1 rounded font-label text-label-sm border transition-colors duration-state-change ${
              active
                ? 'bg-light-surface-container-lowest text-light-primary border-light-outline-variant'
                : 'text-light-on-surface-variant border-transparent'
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

export function DiagnosisPage() {
  const { meta, refreshGlobalState } = useAppContext();
  const location = useLocation();

  const [form, setForm] = useState<CaseInput>({ ...PRESETS.high });
  const [activeTab, setActiveTab] = useState<'retrieve' | 'reuse'>(
    location.hash === '#reuse' ? 'reuse' : 'retrieve',
  );
  const [selectedRank, setSelectedRank] = useState(0);
  const [treeFilter, setTreeFilter] = useState<'all' | 'Yes' | 'No'>('all');
  const [selectedTreeNo, setSelectedTreeNo] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [result, setResult] = useState<CbrResult | null>(null);

  useEffect(() => {
    if (location.hash === '#reuse') {
      setActiveTab('reuse');
    }
  }, [location.hash]);

  const errors = useMemo(() => {
    const errs: { Age?: string; Oxygen_saturation?: string; Temperature?: string } = {};
    if (Number.isNaN(form.Age) || form.Age < 0 || form.Age > 120) {
      errs.Age = 'Usia harus antara 0 – 120 tahun.';
    }
    if (
      Number.isNaN(form.Oxygen_saturation) ||
      form.Oxygen_saturation < 50 ||
      form.Oxygen_saturation > 100
    ) {
      errs.Oxygen_saturation = 'SpO₂ harus antara 50 – 100%.';
    }
    if (Number.isNaN(form.Temperature) || form.Temperature < 34 || form.Temperature > 45) {
      errs.Temperature = 'Suhu harus antara 34.0 – 45.0 °C.';
    }
    return errs;
  }, [form.Age, form.Oxygen_saturation, form.Temperature]);

  const isValid = Object.keys(errors).length === 0;

  const triageAlerts = useMemo(() => {
    const alerts: { level: 'error' | 'warn'; text: string }[] = [];
    if (!Number.isNaN(form.Oxygen_saturation) && form.Oxygen_saturation < 90) {
      alerts.push({
        level: 'error',
        text: `Hipoksemia Kritis: SpO₂ ${form.Oxygen_saturation}% (< 90%)`,
      });
    } else if (!Number.isNaN(form.Oxygen_saturation) && form.Oxygen_saturation < 94) {
      alerts.push({
        level: 'warn',
        text: `Desaturasi Oksigen: SpO₂ ${form.Oxygen_saturation}% (< 94%)`,
      });
    }
    if (!Number.isNaN(form.Temperature) && form.Temperature >= 39.0) {
      alerts.push({
        level: 'error',
        text: `Demam Tinggi / Hiperpireksia (${form.Temperature.toFixed(1)} °C)`,
      });
    } else if (!Number.isNaN(form.Temperature) && form.Temperature >= 38.0) {
      alerts.push({
        level: 'warn',
        text: `Demam Klinis (${form.Temperature.toFixed(1)} °C)`,
      });
    } else if (!Number.isNaN(form.Temperature) && form.Temperature < 35.5) {
      alerts.push({
        level: 'warn',
        text: `Hipotermia (${form.Temperature.toFixed(1)} °C)`,
      });
    }
    if (form.Confusion === 'Yes') {
      alerts.push({ level: 'warn', text: 'CURB-65: Disorientasi / Linglung baru' });
    }
    if (!Number.isNaN(form.Age) && form.Age >= 65) {
      alerts.push({ level: 'warn', text: `CURB-65: Usia lanjut (${form.Age} tahun)` });
    }
    return alerts;
  }, [form.Age, form.Confusion, form.Oxygen_saturation, form.Temperature]);

  async function executeDiagnosis(payload: CaseInput) {
    setSubmitting(true);
    setErrorMsg(null);
    setStatusMessage(null);
    try {
      const res = await diagnoseCase(payload);
      setResult(res.cbr);
      setStatusMessage(res.message);
      setSelectedRank(0);
      setTreeFilter('all');
      setSelectedTreeNo(1);
      await refreshGlobalState();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menjalankan diagnosis CBR.');
    } finally {
      setSubmitting(false);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!isValid) return;
    void executeDiagnosis(form);
  }

  function handlePreset(key: 'high' | 'pediatric' | 'mild') {
    const next = { ...PRESETS[key] };
    setForm(next);
    void executeDiagnosis(next);
  }

  const totalCases = result?.retrieve.total_cases_searched ?? meta?.total_cases ?? 573;
  const nTrees = result?.reuse.total_trees ?? meta?.n_trees ?? 15;
  const topK = result?.retrieve.top_k ?? [];
  const selectedRetrieved = topK[selectedRank] ?? null;

  const allTrees = result?.reuse.tree_details ?? [];
  const filteredTrees =
    treeFilter === 'all' ? allTrees : allTrees.filter((t) => t.prediction === treeFilter);
  const activeTree =
    allTrees.find((t) => t.tree_no === selectedTreeNo) ?? allTrees[0] ?? null;

  const verdictYes = result?.diagnosis === 'Yes';
  const winningVotes = result
    ? verdictYes
      ? result.reuse.votes_yes
      : result.reuse.votes_no
    : 0;

  return (
    <main
      id="main-content"
      className="flex-1 p-gutter-md lg:p-gutter-lg max-w-7xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start"
    >
      {/* Left 5 Cols (~42%): Patient Intake Form */}
      <section
        aria-labelledby="intake-heading"
        className="lg:col-span-5 lg:sticky lg:top-20 bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-lg flex flex-col gap-gutter-md"
      >
        <div className="flex items-center justify-between gap-gutter-sm border-b border-light-outline-variant pb-gutter-sm">
          <div>
            <h1 id="intake-heading" className="font-headline text-headline-md text-light-on-surface">
              Input Klinis Pasien
            </h1>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              12 atribut klinis tanpa X-Ray &amp; WBC
            </p>
          </div>
          <button
            type="button"
            onClick={() => setForm({ ...DEFAULT_RESET })}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-light-surface-container-low text-light-on-surface border border-light-outline-variant font-label text-label-sm hover:bg-light-surface-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
          >
            <span className="material-symbols-outlined text-body-md" aria-hidden="true">
              restart_alt
            </span>
            <span>Reset</span>
          </button>
        </div>

        {/* Sample Presets */}
        <div className="flex flex-col gap-1.5">
          <span className="font-label text-label-sm text-light-on-surface-variant">
            Preset Kasus Uji Cepat:
          </span>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              disabled={submitting}
              onClick={() => handlePreset('high')}
              className="px-2.5 py-1 rounded-full bg-light-error-container text-light-on-error-container font-label text-label-sm hover:opacity-90 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-error"
            >
              Risiko Tinggi (Pneumonia)
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => handlePreset('pediatric')}
              className="px-2.5 py-1 rounded-full bg-warning-container text-on-warning-container font-label text-label-sm hover:opacity-90 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-secondary"
            >
              Anak Akut (PNEU4784)
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => handlePreset('mild')}
              className="px-2.5 py-1 rounded-full bg-success-container text-on-success-container font-label text-label-sm hover:opacity-90 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-success"
            >
              Ringan (Non-Pneumonia)
            </button>
          </div>
        </div>

        {/* Live Clinical Triage / CURB-65 Alerts */}
        <div aria-live="polite" className="flex flex-col gap-1.5">
          {triageAlerts.map((a, idx) => {
            const cls =
              a.level === 'error'
                ? 'bg-light-error-container text-light-on-error-container border-light-error/30'
                : 'bg-warning-container text-on-warning-container border-warning/30';
            const icon = a.level === 'error' ? 'emergency' : 'info';
            return (
              <div
                key={idx}
                className={`flex items-center gap-2 px-3 py-1.5 rounded border ${cls} font-label text-label-sm`}
              >
                <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                  {icon}
                </span>
                <span>{a.text}</span>
              </div>
            );
          })}
        </div>

        <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-gutter-md">
          {/* Group 1: Demografi & Tanda Vital */}
          <fieldset className="flex flex-col gap-gutter-sm">
            <legend className="font-label text-label-md text-light-primary mb-1">
              1. Demografi &amp; Tanda Vital
            </legend>
            <div className="grid grid-cols-2 gap-gutter-sm">
              <div className="flex flex-col gap-1">
                <span className="font-label text-label-sm text-light-on-surface">
                  Jenis Kelamin
                </span>
                <SegmentedGroup<Gender>
                  label="Jenis Kelamin"
                  colsClass="grid-cols-2"
                  value={form.Gender}
                  onChange={(val) => setForm((f) => ({ ...f, Gender: val }))}
                  options={[
                    { value: 'F', label: 'Perempuan (F)' },
                    { value: 'M', label: 'Laki-laki (M)' },
                  ]}
                />
              </div>
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm text-light-on-surface">Usia (Tahun)</span>
                <input
                  type="number"
                  min={0}
                  max={120}
                  value={Number.isNaN(form.Age) ? '' : form.Age}
                  onChange={(e) => setForm((f) => ({ ...f, Age: parseFloat(e.target.value) }))}
                  aria-invalid={errors.Age ? 'true' : undefined}
                  className={`w-full rounded border bg-light-surface-container-lowest px-3 py-1.5 font-mono text-mono-md text-light-on-surface tabular-nums focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none ${
                    errors.Age ? 'border-light-error' : 'border-light-outline-variant'
                  }`}
                />
                {errors.Age && (
                  <span role="alert" className="font-body text-body-sm text-light-error">
                    {errors.Age}
                  </span>
                )}
              </label>
            </div>
            <div className="grid grid-cols-2 gap-gutter-sm">
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm text-light-on-surface">
                  Saturasi Oksigen (%)
                </span>
                <input
                  type="number"
                  min={50}
                  max={100}
                  value={Number.isNaN(form.Oxygen_saturation) ? '' : form.Oxygen_saturation}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, Oxygen_saturation: parseFloat(e.target.value) }))
                  }
                  aria-invalid={errors.Oxygen_saturation ? 'true' : undefined}
                  className={`w-full rounded border bg-light-surface-container-lowest px-3 py-1.5 font-mono text-mono-md text-light-on-surface tabular-nums focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none ${
                    errors.Oxygen_saturation ? 'border-light-error' : 'border-light-outline-variant'
                  }`}
                />
                {errors.Oxygen_saturation && (
                  <span role="alert" className="font-body text-body-sm text-light-error">
                    {errors.Oxygen_saturation}
                  </span>
                )}
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm text-light-on-surface">
                  Suhu Tubuh (°C)
                </span>
                <input
                  type="number"
                  step="0.1"
                  min={34}
                  max={45}
                  value={Number.isNaN(form.Temperature) ? '' : form.Temperature}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, Temperature: parseFloat(e.target.value) }))
                  }
                  aria-invalid={errors.Temperature ? 'true' : undefined}
                  className={`w-full rounded border bg-light-surface-container-lowest px-3 py-1.5 font-mono text-mono-md text-light-on-surface tabular-nums focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none ${
                    errors.Temperature ? 'border-light-error' : 'border-light-outline-variant'
                  }`}
                />
                {errors.Temperature && (
                  <span role="alert" className="font-body text-body-sm text-light-error">
                    {errors.Temperature}
                  </span>
                )}
              </label>
            </div>
          </fieldset>

          {/* Group 2: Gejala Respirasi */}
          <fieldset className="flex flex-col gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant">
            <legend className="font-label text-label-md text-light-primary mb-1">
              2. Gejala Respirasi
            </legend>
            <div className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface">Batuk (Cough)</span>
              <SegmentedGroup<CoughType>
                label="Batuk"
                colsClass="grid-cols-4"
                value={form.Cough}
                onChange={(val) => setForm((f) => ({ ...f, Cough: val }))}
                options={[
                  { value: 'None', label: 'None' },
                  { value: 'Dry', label: 'Dry' },
                  { value: 'Wet', label: 'Wet' },
                  { value: 'Bloody', label: 'Bloody' },
                ]}
              />
            </div>
            <div className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface">
                Sesak Napas (Shortness of Breath)
              </span>
              <SegmentedGroup<SeverityLevel>
                label="Sesak Napas"
                colsClass="grid-cols-4"
                value={form.Shortness_of_breath}
                onChange={(val) => setForm((f) => ({ ...f, Shortness_of_breath: val }))}
                options={[
                  { value: 'None', label: 'None' },
                  { value: 'Mild', label: 'Mild' },
                  { value: 'Moderate', label: 'Moderate' },
                  { value: 'Severe', label: 'Severe' },
                ]}
              />
            </div>
            <div className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface">
                Warna Dahak (Sputum Color)
              </span>
              <SegmentedGroup<SputumColor>
                label="Warna Dahak"
                colsClass="grid-cols-4"
                value={form.Sputum_color}
                onChange={(val) => setForm((f) => ({ ...f, Sputum_color: val }))}
                options={[
                  { value: 'Clear', label: 'Clear' },
                  { value: 'Yellow', label: 'Yellow' },
                  { value: 'Green', label: 'Green' },
                  { value: 'Bloody', label: 'Bloody' },
                ]}
              />
            </div>
            <div className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface">
                Suara Napas Ronki (Crackles)
              </span>
              <SegmentedGroup<YesNo>
                label="Crackles"
                colsClass="grid-cols-2"
                value={form.Crackles}
                onChange={(val) => setForm((f) => ({ ...f, Crackles: val }))}
                options={[
                  { value: 'No', label: 'Tidak (No)' },
                  { value: 'Yes', label: 'Ada Ronki (Yes)' },
                ]}
              />
            </div>
          </fieldset>

          {/* Group 3: Sistemik & Pemeriksaan Fisik */}
          <fieldset className="flex flex-col gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant">
            <legend className="font-label text-label-md text-light-primary mb-1">
              3. Sistemik &amp; Pemeriksaan Fisik
            </legend>
            <div className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface">Demam (Fever)</span>
              <SegmentedGroup<FeverLevel>
                label="Demam"
                colsClass="grid-cols-4"
                value={form.Fever}
                onChange={(val) => setForm((f) => ({ ...f, Fever: val }))}
                options={[
                  { value: 'None', label: 'None' },
                  { value: 'Low', label: 'Low' },
                  { value: 'Moderate', label: 'Moderate' },
                  { value: 'High', label: 'High' },
                ]}
              />
            </div>
            <div className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface">
                Nyeri Dada (Chest Pain)
              </span>
              <SegmentedGroup<SeverityLevel>
                label="Nyeri Dada"
                colsClass="grid-cols-4"
                value={form.Chest_pain}
                onChange={(val) => setForm((f) => ({ ...f, Chest_pain: val }))}
                options={[
                  { value: 'None', label: 'None' },
                  { value: 'Mild', label: 'Mild' },
                  { value: 'Moderate', label: 'Moderate' },
                  { value: 'Severe', label: 'Severe' },
                ]}
              />
            </div>
            <div className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface">
                Kelelahan (Fatigue)
              </span>
              <SegmentedGroup<SeverityLevel>
                label="Kelelahan"
                colsClass="grid-cols-4"
                value={form.Fatigue}
                onChange={(val) => setForm((f) => ({ ...f, Fatigue: val }))}
                options={[
                  { value: 'None', label: 'None' },
                  { value: 'Mild', label: 'Mild' },
                  { value: 'Moderate', label: 'Moderate' },
                  { value: 'Severe', label: 'Severe' },
                ]}
              />
            </div>
            <div className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface">
                Linglung / Disorientasi (Confusion)
              </span>
              <SegmentedGroup<YesNo>
                label="Linglung"
                colsClass="grid-cols-2"
                value={form.Confusion}
                onChange={(val) => setForm((f) => ({ ...f, Confusion: val }))}
                options={[
                  { value: 'No', label: 'Tidak (No)' },
                  { value: 'Yes', label: 'Ya (Yes)' },
                ]}
              />
            </div>
          </fieldset>

          {errorMsg && (
            <div
              role="alert"
              className="rounded border border-light-error/30 bg-light-error-container text-light-on-error-container px-3 py-2 font-body text-body-sm"
            >
              {errorMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting || !isValid}
            className="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-3 rounded bg-light-primary text-light-on-primary font-label text-label-lg transition-colors duration-state-change ease-state-change hover:bg-light-primary-container disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2"
          >
            <span className="material-symbols-outlined text-body-lg" aria-hidden="true">
              stethoscope
            </span>
            <span>{submitting ? 'Memproses CBR...' : 'Jalankan Diagnosis CBR'}</span>
          </button>
        </form>
      </section>

      {/* Right 7 Cols (~58%): Verdict & Evidence Inspector */}
      <section aria-labelledby="verdict-heading" className="lg:col-span-7 flex flex-col gap-gutter-md">
        {!result ? (
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-xl flex flex-col items-center text-center gap-gutter-sm">
            <div className="w-12 h-12 rounded-lg bg-light-surface-container text-light-primary flex items-center justify-center">
              <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
                clinical_notes
              </span>
            </div>
            <h2 id="verdict-heading" className="font-headline text-headline-md text-light-on-surface">
              Siap Menjalankan Diagnosis CBR
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant max-w-md">
              Lengkapi 12 atribut klinis pasien di panel kiri atau pilih salah satu Preset Kasus Uji
              Cepat untuk memulai tahap Retrieve &amp; Reuse.
            </p>
          </div>
        ) : (
          <>
            {/* Verdict Summary Banner */}
            <div
              aria-live="polite"
              className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-lg flex flex-col gap-gutter-md"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-sm">
                <div className="flex items-center gap-gutter-sm">
                  <div
                    className={`w-11 h-11 rounded-lg flex items-center justify-center shrink-0 ${
                      verdictYes
                        ? 'bg-light-error-container text-light-on-error-container'
                        : 'bg-success-container text-on-success-container'
                    }`}
                  >
                    <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
                      {verdictYes ? 'warning' : 'check_circle'}
                    </span>
                  </div>
                  <div>
                    <span className="font-label text-label-sm text-light-on-surface-variant">
                      Keputusan Akhir Random Forest CBR
                    </span>
                    <h2
                      id="verdict-heading"
                      className={`font-headline text-headline-lg ${
                        verdictYes ? 'text-light-error' : 'text-success'
                      }`}
                    >
                      {result.diagnosis_label}
                    </h2>
                  </div>
                </div>
                <div className="flex flex-col sm:items-end">
                  <span className="font-label text-label-sm text-light-on-surface-variant">
                    Keyakinan Voting
                  </span>
                  <p className="font-headline text-headline-lg text-light-on-surface tabular-nums">
                    {result.confidence_pct.toFixed(1)}%{' '}
                    <span className="font-mono text-mono-sm text-light-on-surface-variant">
                      ({winningVotes}/{nTrees} Pohon)
                    </span>
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant">
                {statusMessage && (
                  <span className="font-body text-body-sm text-light-on-surface-variant">
                    {statusMessage}
                  </span>
                )}
                <Link
                  to="/revise"
                  className="font-label text-label-md text-light-primary inline-flex items-center gap-1 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary rounded ml-auto"
                >
                  <span>Tinjau di Antrean Revise</span>
                  <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                    arrow_forward
                  </span>
                </Link>
              </div>
            </div>

            {/* Evidence Inspector Tabs (Retrieve vs Reuse) */}
            <div className="flex flex-col gap-gutter-md">
              <div
                role="tablist"
                aria-label="Inspeksi Bukti CBR"
                className="inline-flex items-center gap-1 p-1 rounded-lg bg-light-surface-container border border-light-outline-variant self-start"
              >
                <button
                  role="tab"
                  id="tab-retrieve"
                  aria-selected={activeTab === 'retrieve'}
                  aria-controls="panel-retrieve"
                  tabIndex={activeTab === 'retrieve' ? 0 : -1}
                  onClick={() => setActiveTab('retrieve')}
                  onKeyDown={(e) => {
                    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
                      e.preventDefault();
                      setActiveTab('reuse');
                    }
                  }}
                  className={`inline-flex items-center gap-gutter-xs px-gutter-md py-2 rounded font-label text-label-lg border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary ${
                    activeTab === 'retrieve'
                      ? 'bg-light-surface-container-lowest text-light-primary border-light-outline-variant'
                      : 'text-light-on-surface-variant border-transparent hover:text-light-on-surface'
                  }`}
                >
                  <span className="material-symbols-outlined text-body-lg" aria-hidden="true">
                    manage_search
                  </span>
                  <span>Retrieve (Top-5 Kasus)</span>
                </button>
                <button
                  role="tab"
                  id="tab-reuse"
                  aria-selected={activeTab === 'reuse'}
                  aria-controls="panel-reuse"
                  tabIndex={activeTab === 'reuse' ? 0 : -1}
                  onClick={() => setActiveTab('reuse')}
                  onKeyDown={(e) => {
                    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
                      e.preventDefault();
                      setActiveTab('retrieve');
                    }
                  }}
                  className={`inline-flex items-center gap-gutter-xs px-gutter-md py-2 rounded font-label text-label-lg border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary ${
                    activeTab === 'reuse'
                      ? 'bg-light-surface-container-lowest text-light-primary border-light-outline-variant'
                      : 'text-light-on-surface-variant border-transparent hover:text-light-on-surface'
                  }`}
                >
                  <span className="material-symbols-outlined text-body-lg" aria-hidden="true">
                    account_tree
                  </span>
                  <span>Reuse ({nTrees} Pohon CART)</span>
                </button>
              </div>

              {/* Panel 1: Retrieve Top-5 */}
              <div
                role="tabpanel"
                id="panel-retrieve"
                aria-labelledby="tab-retrieve"
                hidden={activeTab !== 'retrieve'}
                className="flex flex-col gap-gutter-md"
              >
                <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg overflow-hidden">
                  <div className="px-gutter-md py-3 bg-light-surface-container-low border-b border-light-outline-variant flex items-center justify-between gap-2">
                    <span className="font-label text-label-md text-light-on-surface">
                      Top-5 Kasus Historis Paling Mirip (dari {totalCases} kasus)
                    </span>
                    <span className="font-body text-body-sm text-light-on-surface-variant">
                      Klik baris untuk audit 12 atribut lokal
                    </span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                        <tr>
                          <th
                            scope="col"
                            className="px-gutter-md py-2.5 font-label text-label-sm text-light-on-surface-variant"
                          >
                            Rank
                          </th>
                          <th
                            scope="col"
                            className="px-gutter-md py-2.5 font-label text-label-sm text-light-on-surface-variant"
                          >
                            PatientID
                          </th>
                          <th
                            scope="col"
                            className="px-gutter-md py-2.5 font-label text-label-sm text-light-on-surface-variant"
                          >
                            Global Sim
                          </th>
                          <th
                            scope="col"
                            className="px-gutter-md py-2.5 font-label text-label-sm text-light-on-surface-variant"
                          >
                            RF Proximity
                          </th>
                          <th
                            scope="col"
                            className="px-gutter-md py-2.5 font-label text-label-sm text-light-on-surface-variant"
                          >
                            Diagnosis
                          </th>
                          <th
                            scope="col"
                            className="px-gutter-md py-2.5 font-label text-label-sm text-light-on-surface-variant text-right"
                          >
                            Audit
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-light-outline-variant">
                        {topK.map((c, idx) => {
                          const active = idx === selectedRank;
                          return (
                            <tr
                              key={c.PatientID}
                              onClick={() => setSelectedRank(idx)}
                              className={`cursor-pointer transition-colors duration-state-change ${
                                active
                                  ? 'bg-light-surface-container-low'
                                  : 'hover:bg-light-surface-container-low'
                              }`}
                            >
                              <td className="px-gutter-md py-2.5 font-mono text-mono-md text-light-on-surface tabular-nums">
                                #{c.rank}
                              </td>
                              <td className="px-gutter-md py-2.5 font-mono text-mono-md text-light-primary font-semibold">
                                {c.PatientID}
                              </td>
                              <td className="px-gutter-md py-2.5 font-mono text-mono-md text-light-on-surface tabular-nums">
                                {c.global_similarity_pct.toFixed(1)}%
                              </td>
                              <td className="px-gutter-md py-2.5 font-mono text-mono-md text-light-on-surface-variant tabular-nums">
                                {c.rf_proximity_pct.toFixed(1)}%
                              </td>
                              <td className="px-gutter-md py-2.5">
                                {c.Diagnosis === 'Yes' ? (
                                  <span className="px-2 py-0.5 rounded-full bg-light-error-container text-light-on-error-container font-label text-label-sm">
                                    Sakit Paru
                                  </span>
                                ) : (
                                  <span className="px-2 py-0.5 rounded-full bg-success-container text-on-success-container font-label text-label-sm">
                                    Tidak Sakit
                                  </span>
                                )}
                              </td>
                              <td className="px-gutter-md py-2.5 text-right">
                                <button
                                  type="button"
                                  className="font-label text-label-sm text-light-primary underline"
                                >
                                  {active ? 'Terpilih' : 'Detail'}
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Expanded 12-attribute Local Similarity Audit */}
                {selectedRetrieved && (
                  <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg overflow-hidden">
                    <div className="px-gutter-md py-3 bg-light-surface-container-low border-b border-light-outline-variant flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="font-headline text-headline-sm text-light-on-surface">
                          Audit Kemiripan Lokal: {selectedRetrieved.PatientID}
                        </h3>
                        <p className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                          weighted_sum / weight_sum ={' '}
                          {(selectedRetrieved.weighted_sum * 100).toFixed(1)} /{' '}
                          {(selectedRetrieved.weight_sum * 100).toFixed(1)} ={' '}
                          {selectedRetrieved.global_similarity_pct.toFixed(1)}%
                        </p>
                      </div>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                          <tr>
                            <th
                              scope="col"
                              className="px-3 py-2 font-label text-label-sm text-light-on-surface-variant"
                            >
                              Atribut
                            </th>
                            <th
                              scope="col"
                              className="px-3 py-2 font-label text-label-sm text-light-on-surface-variant"
                            >
                              Pasien Baru
                            </th>
                            <th
                              scope="col"
                              className="px-3 py-2 font-label text-label-sm text-light-on-surface-variant"
                            >
                              Kasus Basis
                            </th>
                            <th
                              scope="col"
                              className="px-3 py-2 font-label text-label-sm text-light-on-surface-variant text-right"
                            >
                              Local Sim
                            </th>
                            <th
                              scope="col"
                              className="px-3 py-2 font-label text-label-sm text-light-on-surface-variant text-right"
                            >
                              Bobot wᵢ
                            </th>
                            <th
                              scope="col"
                              className="px-3 py-2 font-label text-label-sm text-light-on-surface-variant text-right"
                            >
                              wᵢ · sᵢ
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-light-outline-variant">
                          {selectedRetrieved.local_details.map((d) => (
                            <tr key={d.feature}>
                              <td className="px-3 py-1.5 font-label text-label-sm text-light-on-surface">
                                {d.feature}
                              </td>
                              <td className="px-3 py-1.5 font-mono text-mono-sm text-light-on-surface tabular-nums">
                                {String(d.query_raw)}
                              </td>
                              <td className="px-3 py-1.5 font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                                {String(d.case_raw)}
                              </td>
                              <td className="px-3 py-1.5 font-mono text-mono-sm text-light-on-surface text-right tabular-nums">
                                {(d.local_sim * 100).toFixed(0)}%
                              </td>
                              <td className="px-3 py-1.5 font-mono text-mono-sm text-light-on-surface-variant text-right tabular-nums">
                                {(d.weight * 100).toFixed(1)}
                              </td>
                              <td className="px-3 py-1.5 font-mono text-mono-sm text-light-primary text-right tabular-nums">
                                {(d.weighted_sim * 100).toFixed(1)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>

              {/* Panel 2: Reuse 15-Tree Matrix & Gini Path */}
              <div
                role="tabpanel"
                id="panel-reuse"
                aria-labelledby="tab-reuse"
                hidden={activeTab !== 'reuse'}
                className="flex flex-col gap-gutter-md"
              >
                <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-md flex flex-col gap-gutter-md">
                  <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                    <div>
                      <h3 className="font-headline text-headline-sm text-light-on-surface">
                        Matriks Voting {nTrees} Pohon CART
                      </h3>
                      <p className="font-body text-body-sm text-light-on-surface-variant">
                        Pilih pohon untuk melihat jalur keputusan Gini hingga daun.
                      </p>
                    </div>
                    <div
                      className="inline-flex rounded bg-light-surface-container p-0.5 border border-light-outline-variant"
                      role="group"
                      aria-label="Filter voting pohon"
                    >
                      {(['all', 'Yes', 'No'] as const).map((tf) => {
                        const active = treeFilter === tf;
                        return (
                          <button
                            key={tf}
                            type="button"
                            onClick={() => setTreeFilter(tf)}
                            className={`px-2.5 py-1 rounded font-label text-label-sm border ${
                              active
                                ? 'bg-light-surface-container-lowest text-light-primary border-light-outline-variant'
                                : 'text-light-on-surface-variant border-transparent'
                            }`}
                          >
                            {tf === 'all' ? `Semua (${nTrees})` : tf}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-3 sm:grid-cols-5 gap-gutter-sm">
                    {filteredTrees.map((t) => {
                      const active = t.tree_no === selectedTreeNo;
                      const badgeCls =
                        t.prediction === 'Yes'
                          ? 'bg-light-error-container text-light-on-error-container'
                          : 'bg-success-container text-on-success-container';
                      return (
                        <button
                          key={t.tree_no}
                          type="button"
                          onClick={() => setSelectedTreeNo(t.tree_no)}
                          className={`p-2.5 rounded-lg border text-left transition-colors duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary ${
                            active
                              ? 'border-light-primary bg-light-surface-container-low'
                              : 'border-light-outline-variant bg-light-surface-container-lowest hover:border-light-primary'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-mono text-mono-sm text-light-on-surface">
                              Pohon #{String(t.tree_no).padStart(2, '0')}
                            </span>
                            <span
                              className={`px-1.5 py-0.5 rounded-full ${badgeCls} font-label text-label-sm`}
                            >
                              {t.prediction}
                            </span>
                          </div>
                          <span className="font-body text-body-sm text-light-on-surface-variant block mt-1">
                            Leaf #{t.leaf_id}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Selected Tree Gini Decision Path */}
                {activeTree && (
                  <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-md flex flex-col gap-gutter-sm">
                    <div className="flex items-center justify-between border-b border-light-outline-variant pb-gutter-sm">
                      <h4 className="font-headline text-headline-sm text-light-on-surface">
                        Jalur Keputusan Pohon #{String(activeTree.tree_no).padStart(2, '0')} (Leaf #
                        {activeTree.leaf_id})
                      </h4>
                      <span
                        className={`px-2.5 py-0.5 rounded-full font-label text-label-sm ${
                          activeTree.prediction === 'Yes'
                            ? 'bg-light-error-container text-light-on-error-container'
                            : 'bg-success-container text-on-success-container'
                        }`}
                      >
                        Prediksi: {activeTree.prediction}
                      </span>
                    </div>
                    <ol className="flex flex-col gap-gutter-sm pt-1">
                      {activeTree.path.map((step, idx) => (
                        <li
                          key={idx}
                          className="flex items-start justify-between gap-gutter-sm p-2.5 rounded bg-light-surface-container-low border border-light-outline-variant"
                        >
                          <div className="flex items-start gap-2">
                            <span className="font-mono text-mono-sm text-light-primary">
                              L{idx + 1}
                            </span>
                            <div>
                              <p className="font-label text-label-md text-light-on-surface">
                                {step.feature_label}{' '}
                                <span className="font-mono text-mono-sm text-light-primary">
                                  {step.operator} {step.threshold_display}
                                </span>
                              </p>
                              <p className="font-body text-body-sm text-light-on-surface-variant">
                                Nilai pasien: <span className="font-mono">{step.value}</span> •
                                Gini: <span className="font-mono">{step.gini}</span> • Sampel:{' '}
                                <span className="font-mono">{step.samples}</span>
                              </p>
                            </div>
                          </div>
                          <span className="font-mono text-mono-sm text-light-on-surface-variant shrink-0">
                            No:{step.class_counts.No} / Yes:{step.class_counts.Yes}
                          </span>
                        </li>
                      ))}
                    </ol>
                  </div>
                )}
              </div>
            </div>
          </>
        )}
      </section>
    </main>
  );
}

