import React, { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Download, Loader2, Search, X } from 'lucide-react';
import { api } from '../lib/api';
import { exportCasesToCsv } from '../lib/clinical';
import type { CaseRecord } from '../types/cbr';
import { DiagnosisBadge } from '../components/DiagnosisBadge';

export const CasesPage: React.FC = () => {
  const [cases, setCases] = useState<CaseRecord[]>([]);
  const [total, setTotal] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [diagFilter, setDiagFilter] = useState<'ALL' | 'Yes' | 'No'>('ALL');
  const [sourceFilter, setSourceFilter] = useState<'ALL' | 'NEW'>('ALL');
  const [page, setPage] = useState(1);
  const pageSize = 25;
  const [selectedCase, setSelectedCase] = useState<CaseRecord | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .listCases(2000, 0)
      .then((res) => {
        if (!active) return;
        setCases(res.items);
        setTotal(res.total);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return cases.filter((c) => {
      const matchQ =
        !q ||
        String(c.PatientID).toLowerCase().includes(q) ||
        String(c.Cough).toLowerCase().includes(q) ||
        String(c.Sputum_color).toLowerCase().includes(q);
      const matchDiag = diagFilter === 'ALL' || c.Diagnosis === diagFilter;
      const matchSource = sourceFilter === 'ALL' || String(c.PatientID).startsWith('NEW');
      return matchQ && matchDiag && matchSource;
    });
  }, [cases, search, diagFilter, sourceFilter]);

  useEffect(() => {
    setPage(1);
  }, [search, diagFilter, sourceFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paginated = filtered.slice((page - 1) * pageSize, page * pageSize);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">Basis Kasus (Case Base)</h1>
            <span className="tabular-nums rounded-full bg-teal-50 px-2.5 py-0.5 text-xs font-semibold text-teal-800 ring-1 ring-inset ring-teal-700/15">
              {total} Kasus
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-600">
            Kasus terbaru hasil <strong>Retain</strong> (<code className="rounded bg-slate-100 px-1 py-0.5 text-xs">NEW*</code>) ditampilkan paling atas. Klik baris untuk inspeksi lengkap.
          </p>
        </div>

        <button
          type="button"
          onClick={() => exportCasesToCsv(filtered)}
          disabled={filtered.length === 0}
          className="btn-tactile inline-flex cursor-pointer items-center gap-1.5 self-start rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 disabled:opacity-50"
        >
          <Download className="h-3.5 w-3.5" />
          <span>Export CSV ({filtered.length})</span>
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-sm">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari PatientID, batuk, dahak..."
            className="w-full rounded-lg border border-slate-200 bg-white py-2 pr-3 pl-9 text-xs text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15 focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={diagFilter}
            onChange={(e) => setDiagFilter(e.target.value as 'ALL' | 'Yes' | 'No')}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-teal-600 focus:outline-none"
          >
            <option value="ALL">Semua Diagnosis</option>
            <option value="Yes">Yes (Sakit Paru)</option>
            <option value="No">No (Sehat)</option>
          </select>

          <button
            type="button"
            onClick={() => setSourceFilter((s) => (s === 'ALL' ? 'NEW' : 'ALL'))}
            className={[
              'btn-tactile cursor-pointer rounded-lg px-3 py-2 text-xs font-medium',
              sourceFilter === 'NEW'
                ? 'bg-teal-700 text-white'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50',
            ].join(' ')}
          >
            Hanya Kasus Retained (NEW)
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200/80 bg-white shadow-2xs">
        {loading ? (
          <div className="flex items-center justify-center gap-2 py-14 text-sm text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>Memuat Basis Kasus...</span>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50/80 text-slate-600">
                <tr>
                  <th className="px-3 py-2.5 font-semibold">PatientID</th>
                  <th className="px-3 py-2.5 font-semibold">Gender</th>
                  <th className="px-3 py-2.5 font-semibold">Age</th>
                  <th className="px-3 py-2.5 font-semibold">Cough</th>
                  <th className="px-3 py-2.5 font-semibold">Fever</th>
                  <th className="px-3 py-2.5 font-semibold">Sesak</th>
                  <th className="px-3 py-2.5 font-semibold">SpO₂</th>
                  <th className="px-3 py-2.5 font-semibold">Crackles</th>
                  <th className="px-3 py-2.5 font-semibold">Temp</th>
                  <th className="px-3 py-2.5 font-semibold">Diagnosis</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 tabular-nums">
                {paginated.map((c) => {
                  const isNew = String(c.PatientID).startsWith('NEW');
                  return (
                    <tr
                      key={c.PatientID}
                      onClick={() => setSelectedCase(c)}
                      className={[
                        'cursor-pointer transition-colors hover:bg-slate-50',
                        isNew ? 'bg-teal-50/40' : '',
                      ].join(' ')}
                    >
                      <td className="px-3 py-2.5 font-mono font-semibold text-slate-900">
                        {c.PatientID}
                        {isNew && (
                          <span className="ml-1.5 rounded bg-teal-100 px-1.5 py-0.5 text-[10px] font-semibold text-teal-800">
                            BARU
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2.5">{c.Gender}</td>
                      <td className="px-3 py-2.5">{c.Age}</td>
                      <td className="px-3 py-2.5">{c.Cough}</td>
                      <td className="px-3 py-2.5">{c.Fever}</td>
                      <td className="px-3 py-2.5">{c.Shortness_of_breath}</td>
                      <td className="px-3 py-2.5">{c.Oxygen_saturation}%</td>
                      <td className="px-3 py-2.5">{c.Crackles}</td>
                      <td className="px-3 py-2.5">{c.Temperature}°C</td>
                      <td className="px-3 py-2.5">
                        <DiagnosisBadge diagnosis={c.Diagnosis} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {filtered.length > pageSize && (
          <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50/50 px-4 py-2.5 text-xs text-slate-600">
            <span className="tabular-nums">
              Menampilkan {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, filtered.length)} dari{' '}
              {filtered.length} kasus
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="btn-tactile cursor-pointer rounded-md border border-slate-200 bg-white p-1.5 hover:bg-slate-50 disabled:opacity-40"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <span className="px-2 font-medium tabular-nums">
                {page} / {totalPages}
              </span>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="btn-tactile cursor-pointer rounded-md border border-slate-200 bg-white p-1.5 hover:bg-slate-50 disabled:opacity-40"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Case Detail Modal (centered, starts from scale 0.96 + opacity 0) */}
      {selectedCase && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="dialog-backdrop fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
            onClick={() => setSelectedCase(null)}
          />
          <div className="dialog-panel relative z-10 w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <h2 className="font-mono text-base font-bold text-slate-900">{selectedCase.PatientID}</h2>
                <DiagnosisBadge diagnosis={selectedCase.Diagnosis} verbose />
              </div>
              <button
                type="button"
                onClick={() => setSelectedCase(null)}
                className="btn-tactile cursor-pointer rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <dl className="mt-4 grid grid-cols-2 gap-3 text-xs sm:grid-cols-3">
              {(
                [
                  ['Gender', selectedCase.Gender],
                  ['Usia', `${selectedCase.Age} Tahun`],
                  ['SpO₂', `${selectedCase.Oxygen_saturation}%`],
                  ['Suhu Tubuh', `${selectedCase.Temperature} °C`],
                  ['Batuk', selectedCase.Cough],
                  ['Demam', selectedCase.Fever],
                  ['Sesak Napas', selectedCase.Shortness_of_breath],
                  ['Nyeri Dada', selectedCase.Chest_pain],
                  ['Kelelahan', selectedCase.Fatigue],
                  ['Disorientasi', selectedCase.Confusion],
                  ['Ronki (Crackles)', selectedCase.Crackles],
                  ['Warna Dahak', selectedCase.Sputum_color],
                ] as const
              ).map(([label, val]) => (
                <div key={label} className="rounded-lg bg-slate-50 px-3 py-2">
                  <dt className="text-slate-500">{label}</dt>
                  <dd className="mt-0.5 font-semibold text-slate-900 tabular-nums">{val}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      )}
    </div>
  );
};

