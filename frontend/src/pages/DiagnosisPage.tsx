import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  ChevronDown,
  GitBranch,
  Loader2,
  RotateCcw,
  Sparkles,
  Stethoscope,
} from 'lucide-react';
import { toast } from 'sonner';
import { api } from '../lib/api';
import {
  DEFAULT_CASE_INPUT,
  PRESET_HEALTHY,
  PRESET_HIGH_RISK,
  getVitalAlert,
} from '../lib/clinical';
import type { CaseInput, CbrResult } from '../types/cbr';
import { SegmentedControl } from '../components/SegmentedControl';
import { DiagnosisBadge } from '../components/DiagnosisBadge';

interface DiagnosisPageProps {
  onDataChanged: () => Promise<void>;
}

export const DiagnosisPage: React.FC<DiagnosisPageProps> = ({ onDataChanged }) => {
  const [form, setForm] = useState<CaseInput>(DEFAULT_CASE_INPUT);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<CbrResult | null>(null);
  const [activeTab, setActiveTab] = useState<'retrieve' | 'reuse'>('retrieve');

  const vitalAlerts = getVitalAlert(form);

  const updateField = <K extends keyof CaseInput>(key: K, value: CaseInput[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await api.diagnose(form);
      setResult(res.cbr);
      setActiveTab('retrieve');
      await onDataChanged();
      toast.success('Diagnosis selesai', {
        description: `${res.cbr.diagnosis_label} (${res.cbr.confidence_pct}%) — masuk ke antrean Revise.`,
      });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal memproses diagnosis');
    } finally {
      setSubmitting(false);
    }
  };

  const applyPreset = (preset: CaseInput, label: string) => {
    setForm(preset);
    toast.info(`Preset "${label}" diterapkan`);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Diagnosis Kasus Baru</h1>
          <p className="mt-1 text-sm text-slate-600">
            Tahap <strong>Retrieve &amp; Reuse</strong> — Masukkan 12 atribut klinis pasien (tanpa X-Ray). Hasil otomatis masuk ke Tabel Revise.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => applyPreset(PRESET_HIGH_RISK, 'Risiko Tinggi Pneumonia')}
            className="btn-tactile inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>Contoh Sakit Paru</span>
          </button>
          <button
            type="button"
            onClick={() => applyPreset(PRESET_HEALTHY, 'Pasien Sehat')}
            className="btn-tactile inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>Contoh Sehat</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setForm(DEFAULT_CASE_INPUT);
              setResult(null);
            }}
            className="btn-tactile inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset</span>
          </button>
        </div>
      </div>

      {/* Clinical Form */}
      <form onSubmit={handleSubmit} className="space-y-4">
        {vitalAlerts.length > 0 && (
          <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50/80 px-4 py-3 text-xs text-rose-900">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
            <div>
              <span className="font-semibold">Peringatan Tanda Vital: </span>
              <span>{vitalAlerts.join(' · ')}</span>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {/* Group 1: Demographics & Vitals */}
          <section className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-2xs space-y-4">
            <div className="border-b border-slate-100 pb-2">
              <h2 className="text-sm font-semibold text-slate-900">1. Demografi &amp; Tanda Vital</h2>
              <p className="text-xs text-slate-500">Data dasar dan pengukuran objektif pasien</p>
            </div>

            <SegmentedControl
              id="Gender"
              label="Jenis Kelamin (Gender)"
              value={form.Gender}
              onChange={(v) => updateField('Gender', v)}
              options={[
                { value: 'M', label: 'M (Laki-laki)' },
                { value: 'F', label: 'F (Perempuan)' },
              ]}
            />

            <div className="flex flex-col gap-1.5">
              <label htmlFor="Age" className="text-xs font-semibold text-slate-600">
                Usia (Tahun)
              </label>
              <input
                id="Age"
                type="number"
                min={0}
                max={120}
                step={1}
                required
                value={form.Age}
                onChange={(e) => updateField('Age', Number(e.target.value))}
                className="tabular-nums rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15 focus:outline-none"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <label htmlFor="Oxygen_saturation" className="text-xs font-semibold text-slate-600">
                  Saturasi Oksigen (SpO₂ %)
                </label>
                <span
                  className={`text-[11px] font-medium tabular-nums ${
                    form.Oxygen_saturation < 94 ? 'text-rose-600' : 'text-emerald-600'
                  }`}
                >
                  {form.Oxygen_saturation < 94 ? 'Rendah (<94%)' : 'Normal (95–100%)'}
                </span>
              </div>
              <input
                id="Oxygen_saturation"
                type="number"
                min={50}
                max={100}
                step={0.1}
                required
                value={form.Oxygen_saturation}
                onChange={(e) => updateField('Oxygen_saturation', Number(e.target.value))}
                className="tabular-nums rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15 focus:outline-none"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <label htmlFor="Temperature" className="text-xs font-semibold text-slate-600">
                  Suhu Tubuh (°C)
                </label>
                <span
                  className={`text-[11px] font-medium tabular-nums ${
                    form.Temperature >= 38 ? 'text-rose-600' : 'text-emerald-600'
                  }`}
                >
                  {form.Temperature >= 38 ? 'Demam (≥38°C)' : 'Normal (36.1–37.2°C)'}
                </span>
              </div>
              <input
                id="Temperature"
                type="number"
                min={34}
                max={45}
                step={0.1}
                required
                value={form.Temperature}
                onChange={(e) => updateField('Temperature', Number(e.target.value))}
                className="tabular-nums rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15 focus:outline-none"
              />
            </div>
          </section>

          {/* Group 2: Physical Exam & Sputum */}
          <section className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-2xs space-y-4">
            <div className="border-b border-slate-100 pb-2">
              <h2 className="text-sm font-semibold text-slate-900">2. Pemeriksaan Fisik &amp; Dahak</h2>
              <p className="text-xs text-slate-500">Temuan auskultasi, status mental, dan sputum</p>
            </div>

            <SegmentedControl
              id="Crackles"
              label="Suara Napas Ronki (Crackles)"
              value={form.Crackles}
              onChange={(v) => updateField('Crackles', v)}
              dangerValues={['Yes']}
              options={[
                { value: 'No', label: 'No (Tidak Ada)' },
                { value: 'Yes', label: 'Yes (Ada)' },
              ]}
            />

            <SegmentedControl
              id="Confusion"
              label="Disorientasi (Confusion)"
              value={form.Confusion}
              onChange={(v) => updateField('Confusion', v)}
              dangerValues={['Yes']}
              options={[
                { value: 'No', label: 'No (Sadar Penuh)' },
                { value: 'Yes', label: 'Yes (Disorientasi)' },
              ]}
            />

            <SegmentedControl
              id="Sputum_color"
              label="Warna Dahak (Sputum Color)"
              value={form.Sputum_color}
              onChange={(v) => updateField('Sputum_color', v)}
              dangerValues={['Green', 'Bloody']}
              options={[
                { value: 'Clear', label: 'Clear' },
                { value: 'Yellow', label: 'Yellow' },
                { value: 'Green', label: 'Green' },
                { value: 'Bloody', label: 'Bloody' },
              ]}
            />

            <SegmentedControl
              id="Cough"
              label="Batuk (Cough)"
              value={form.Cough}
              onChange={(v) => updateField('Cough', v)}
              dangerValues={['Bloody']}
              options={[
                { value: 'None', label: 'None' },
                { value: 'Dry', label: 'Dry' },
                { value: 'Wet', label: 'Wet' },
                { value: 'Bloody', label: 'Bloody' },
              ]}
            />
          </section>

          {/* Group 3: Symptom Severity */}
          <section className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-2xs space-y-4">
            <div className="border-b border-slate-100 pb-2">
              <h2 className="text-sm font-semibold text-slate-900">3. Tingkat Keparahan Gejala</h2>
              <p className="text-xs text-slate-500">Skala intensitas keluhan klinis</p>
            </div>

            <SegmentedControl
              id="Fever"
              label="Demam (Fever)"
              value={form.Fever}
              onChange={(v) => updateField('Fever', v)}
              dangerValues={['High']}
              options={[
                { value: 'None', label: 'None' },
                { value: 'Low', label: 'Low' },
                { value: 'Moderate', label: 'Moderate' },
                { value: 'High', label: 'High' },
              ]}
            />

            <SegmentedControl
              id="Shortness_of_breath"
              label="Sesak Napas (Shortness of Breath)"
              value={form.Shortness_of_breath}
              onChange={(v) => updateField('Shortness_of_breath', v)}
              dangerValues={['Severe']}
              options={[
                { value: 'None', label: 'None' },
                { value: 'Mild', label: 'Mild' },
                { value: 'Moderate', label: 'Moderate' },
                { value: 'Severe', label: 'Severe' },
              ]}
            />

            <SegmentedControl
              id="Chest_pain"
              label="Nyeri Dada (Chest Pain)"
              value={form.Chest_pain}
              onChange={(v) => updateField('Chest_pain', v)}
              dangerValues={['Severe']}
              options={[
                { value: 'None', label: 'None' },
                { value: 'Mild', label: 'Mild' },
                { value: 'Moderate', label: 'Moderate' },
                { value: 'Severe', label: 'Severe' },
              ]}
            />

            <SegmentedControl
              id="Fatigue"
              label="Kelelahan (Fatigue)"
              value={form.Fatigue}
              onChange={(v) => updateField('Fatigue', v)}
              dangerValues={['Severe']}
              options={[
                { value: 'None', label: 'None' },
                { value: 'Mild', label: 'Mild' },
                { value: 'Moderate', label: 'Moderate' },
                { value: 'Severe', label: 'Severe' },
              ]}
            />
          </section>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={submitting}
            className="btn-tactile inline-flex cursor-pointer items-center gap-2 rounded-xl bg-teal-700 px-6 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Stethoscope className="h-4 w-4" />
            )}
            <span>{submitting ? 'Memproses...' : 'Proses Diagnosis (Retrieve & Reuse)'}</span>
          </button>
        </div>
      </form>

      {/* Result Section */}
      {result && (
        <section className="space-y-4 rounded-xl border border-slate-200/80 bg-white p-5 shadow-xs">
          {/* Verdict Banner */}
          <div
            className={[
              'flex flex-col gap-3 rounded-xl border p-4 sm:flex-row sm:items-center sm:justify-between',
              result.diagnosis === 'Yes'
                ? 'border-rose-200 bg-rose-50/70'
                : 'border-emerald-200 bg-emerald-50/70',
            ].join(' ')}
          >
            <div>
              <div className="text-xs font-medium text-slate-600">
                Hasil Diagnosis Sistem (Reuse — Majority Voting)
              </div>
              <div className="mt-0.5 text-xl font-bold tracking-tight text-slate-900">
                {result.diagnosis_label}
              </div>
              <div className="mt-1 text-xs text-slate-700 tabular-nums">
                Keyakinan: <strong>{result.confidence_pct}%</strong> ({result.reuse.votes_yes} suara Yes vs{' '}
                {result.reuse.votes_no} suara No dari {result.reuse.total_trees} pohon)
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <DiagnosisBadge diagnosis={result.diagnosis} verbose />
              <Link
                to="/revise"
                className="btn-tactile inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
              >
                <span>Lanjut ke Revise</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>

          {/* Tabs */}
          <div className="flex gap-1 border-b border-slate-200">
            <button
              type="button"
              onClick={() => setActiveTab('retrieve')}
              className={[
                'btn-tactile cursor-pointer border-b-2 px-4 py-2 text-sm font-medium',
                activeTab === 'retrieve'
                  ? 'border-teal-700 text-teal-800'
                  : 'border-transparent text-slate-500 hover:text-slate-800',
              ].join(' ')}
            >
              1. Retrieve — Local &amp; Global Similarity
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('reuse')}
              className={[
                'btn-tactile cursor-pointer border-b-2 px-4 py-2 text-sm font-medium',
                activeTab === 'reuse'
                  ? 'border-teal-700 text-teal-800'
                  : 'border-transparent text-slate-500 hover:text-slate-800',
              ].join(' ')}
            >
              2. Reuse — Majority Voting &amp; Jalur Pohon
            </button>
          </div>

          {/* Tab 1: Retrieve */}
          {activeTab === 'retrieve' && (
            <div className="space-y-4">
              <p className="rounded-lg bg-slate-50 px-3.5 py-2 text-xs text-slate-600">
                <strong>Local Sim:</strong>{' '}
                <code className="text-slate-800">1 − |xᵢ − yᵢ| / rangeᵢ</code> (numerik/ordinal) atau{' '}
                <code className="text-slate-800">1 / 0</code> (nominal) &nbsp;·&nbsp;{' '}
                <strong>Global Sim:</strong>{' '}
                <code className="text-slate-800">(Σ wᵢ·sᵢ / Σ wᵢ) × 100%</code> dengan bobot{' '}
                <code className="text-slate-800">wᵢ</code> dari Feature Importance Random Forest.
              </p>

              <div className="overflow-x-auto rounded-lg border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600">
                    <tr>
                      <th className="px-3 py-2.5 font-semibold">Rank</th>
                      <th className="px-3 py-2.5 font-semibold">PatientID</th>
                      <th className="px-3 py-2.5 font-semibold">Global Similarity</th>
                      <th className="px-3 py-2.5 font-semibold">RF Proximity</th>
                      <th className="px-3 py-2.5 font-semibold">Diagnosis Lama</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {result.retrieve.top_k.map((item) => (
                      <tr key={item.PatientID} className="hover:bg-slate-50/80">
                        <td className="px-3 py-2.5 font-semibold tabular-nums">#{item.rank}</td>
                        <td className="px-3 py-2.5 font-mono font-semibold text-slate-900">{item.PatientID}</td>
                        <td className="px-3 py-2.5 font-semibold text-teal-700 tabular-nums">
                          {item.global_similarity_pct}%
                        </td>
                        <td className="px-3 py-2.5 text-slate-600 tabular-nums">
                          {item.rf_proximity_pct}% ({item.matching_trees_count}/{item.total_trees})
                        </td>
                        <td className="px-3 py-2.5">
                          <DiagnosisBadge diagnosis={item.Diagnosis} verbose />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="space-y-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Rincian Perhitungan Local &amp; Global Similarity (Top-5)
                </h3>
                {result.retrieve.top_k.map((item) => (
                  <details
                    key={item.PatientID}
                    open={item.rank === 1}
                    className="group rounded-lg border border-slate-200 bg-white"
                  >
                    <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50">
                      <span className="tabular-nums">
                        Rank #{item.rank} — {item.PatientID} (Global Sim: {item.global_similarity_pct}%)
                      </span>
                      <div className="flex items-center gap-2">
                        <DiagnosisBadge diagnosis={item.Diagnosis} />
                        <ChevronDown className="h-4 w-4 text-slate-400 transition-transform group-open:rotate-180" />
                      </div>
                    </summary>
                    <div className="overflow-x-auto border-t border-slate-100">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-slate-50/70 text-slate-500">
                          <tr>
                            <th className="px-3 py-2 font-medium">Atribut</th>
                            <th className="px-3 py-2 font-medium">Kasus Baru</th>
                            <th className="px-3 py-2 font-medium">Kasus {item.PatientID}</th>
                            <th className="px-3 py-2 font-medium">Range</th>
                            <th className="px-3 py-2 font-medium">Local Sim (sᵢ)</th>
                            <th className="px-3 py-2 font-medium">Bobot RF (wᵢ)</th>
                            <th className="px-3 py-2 font-medium">wᵢ × sᵢ</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 tabular-nums">
                          {item.local_details.map((d) => (
                            <tr key={d.feature}>
                              <td className="px-3 py-1.5 font-medium text-slate-800">{d.feature}</td>
                              <td className="px-3 py-1.5 text-slate-700">
                                {d.query_raw} <span className="text-slate-400">({d.query_enc})</span>
                              </td>
                              <td className="px-3 py-1.5 text-slate-700">
                                {d.case_raw} <span className="text-slate-400">({d.case_enc})</span>
                              </td>
                              <td className="px-3 py-1.5 text-slate-500">
                                {d.type === 'Nominal' ? 'Nominal' : d.range}
                              </td>
                              <td className="px-3 py-1.5 font-medium text-slate-800">{d.local_sim}</td>
                              <td className="px-3 py-1.5 text-slate-600">{d.weight}</td>
                              <td className="px-3 py-1.5 font-medium text-teal-700">{d.weighted_sim}</td>
                            </tr>
                          ))}
                        </tbody>
                        <tfoot>
                          <tr className="bg-teal-50/70 font-semibold text-teal-900 tabular-nums">
                            <td colSpan={5} className="px-3 py-2">
                              Global Similarity = (Σ wᵢ·sᵢ / Σ wᵢ) × 100%
                            </td>
                            <td className="px-3 py-2">{item.weight_sum}</td>
                            <td className="px-3 py-2">
                              {item.weighted_sum} → {item.global_similarity_pct}%
                            </td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  </details>
                ))}
              </div>
            </div>
          )}

          {/* Tab 2: Reuse */}
          {activeTab === 'reuse' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-lg border border-rose-200/80 bg-rose-50/40 p-3.5">
                  <div className="text-xs font-medium text-slate-600">Suara Sakit Paru (Yes)</div>
                  <div className="mt-1 text-xl font-bold text-rose-700 tabular-nums">
                    {result.reuse.votes_yes} / {result.reuse.total_trees} Pohon
                  </div>
                </div>
                <div className="rounded-lg border border-emerald-200/80 bg-emerald-50/40 p-3.5">
                  <div className="text-xs font-medium text-slate-600">Suara Tidak Sakit Paru (No)</div>
                  <div className="mt-1 text-xl font-bold text-emerald-700 tabular-nums">
                    {result.reuse.votes_no} / {result.reuse.total_trees} Pohon
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                {result.reuse.tree_details.map((t) => (
                  <details key={t.tree_no} className="group rounded-lg border border-slate-200 bg-white">
                    <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50">
                      <span className="inline-flex items-center gap-2 tabular-nums">
                        <GitBranch className="h-3.5 w-3.5 text-slate-400" />
                        Pohon #{t.tree_no} (Leaf #{t.leaf_id})
                      </span>
                      <div className="flex items-center gap-2">
                        <DiagnosisBadge diagnosis={t.prediction} />
                        <ChevronDown className="h-4 w-4 text-slate-400 transition-transform group-open:rotate-180" />
                      </div>
                    </summary>
                    <ol className="space-y-1.5 border-t border-slate-100 bg-slate-50/50 px-6 py-3 text-xs text-slate-700 list-decimal">
                      {t.path.map((step, idx) => (
                        <li key={idx} className="tabular-nums">
                          <strong>{step.feature}</strong> = {step.value}{' '}
                          <code className="rounded bg-white px-1.5 py-0.5 text-[11px] text-slate-800 ring-1 ring-slate-200">
                            {step.operator} {step.threshold_display}
                          </code>{' '}
                          <span className="text-slate-500">
                            — Gini: {step.gini}, Samples: {step.samples} [No: {step.class_counts.No}, Yes:{' '}
                            {step.class_counts.Yes}]
                          </span>
                        </li>
                      ))}
                    </ol>
                  </details>
                ))}
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
};

