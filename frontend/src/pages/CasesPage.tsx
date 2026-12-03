import { useEffect, useMemo, useState } from 'react';
import { fetchCases } from '../api/client';
import type { CaseRecord } from '../types/cbr';

export function CasesPage() {
  const [cases, setCases] = useState<CaseRecord[]>([]);
  const [totalCases, setTotalCases] = useState(0);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [diagFilter, setDiagFilter] = useState<'all' | 'Yes' | 'No'>('all');
  const [genderFilter, setGenderFilter] = useState<'all' | 'F' | 'M'>('all');
  const [cracklesFilter, setCracklesFilter] = useState<'all' | 'Yes' | 'No'>('all');

  const [pageSize, setPageSize] = useState(25);
  const [pageIndex, setPageIndex] = useState(0);

  const [selectedCase, setSelectedCase] = useState<CaseRecord | null>(null);
  const [exportFeedback, setExportFeedback] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const pageLimit = 500;
        const first = await fetchCases(pageLimit, 0);
        if (!active) return;
        let allItems = [...first.items];
        let offset = first.items.length;
        while (offset < first.total && first.items.length > 0) {
          const next = await fetchCases(pageLimit, offset);
          if (!active || next.items.length === 0) break;
          allItems = allItems.concat(next.items);
          offset += next.items.length;
        }
        setCases(allItems);
        setTotalCases(first.total);
      } catch (err) {
        if (!active) return;
        setErrorMsg(err instanceof Error ? err.message : 'Gagal memuat Basis Kasus.');
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape' && selectedCase) {
        setSelectedCase(null);
      }
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [selectedCase]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return cases.filter((c) => {
      const mQ =
        !q ||
        c.PatientID.toLowerCase().includes(q) ||
        c.Cough.toLowerCase().includes(q) ||
        c.Sputum_color.toLowerCase().includes(q);
      const mD = diagFilter === 'all' || c.Diagnosis === diagFilter;
      const mG = genderFilter === 'all' || c.Gender === genderFilter;
      const mC = cracklesFilter === 'all' || c.Crackles === cracklesFilter;
      return mQ && mD && mG && mC;
    });
  }, [cases, search, diagFilter, genderFilter, cracklesFilter]);

  useEffect(() => {
    setPageIndex(0);
  }, [search, diagFilter, genderFilter, cracklesFilter, pageSize]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePageIndex = Math.min(pageIndex, totalPages - 1);
  const startIdx = safePageIndex * pageSize;
  const pageItems = filtered.slice(startIdx, startIdx + pageSize);

  function handleExportCsv() {
    const headers = [
      'PatientID',
      'Gender',
      'Age',
      'Cough',
      'Fever',
      'Shortness_of_breath',
      'Chest_pain',
      'Fatigue',
      'Confusion',
      'Oxygen_saturation',
      'Crackles',
      'Sputum_color',
      'Temperature',
      'Diagnosis',
    ];
    const escapeCsvCell = (val: unknown): string => {
      let s = String(val ?? '');
      if (/^[=+\-@\t\r]/.test(s)) {
        s = `'${s}`;
      }
      return `"${s.replace(/"/g, '""')}"`;
    };
    const rows = filtered.map((c) =>
      headers.map((h) => escapeCsvCell(c[h as keyof CaseRecord])).join(','),
    );
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pneucbr-case-base-${filtered.length}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    setExportFeedback(`${filtered.length} Baris Diekspor`);
    setTimeout(() => setExportFeedback(null), 2200);
  }

  return (
    <>
      <main
        id="main-content"
        className="flex-1 p-gutter-md lg:p-gutter-lg max-w-7xl w-full mx-auto flex flex-col gap-gutter-lg"
      >
        <section className="flex flex-col md:flex-row md:items-end justify-between gap-gutter-md">
          <div>
            <h1 className="font-headline text-headline-lg text-light-on-surface">
              Arsip Basis Kasus (Case Base)
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant mt-1">
              Diurutkan dari kasus terbaru (<span className="font-mono">NEWxxxx</span> di paling
              atas) hingga rekaman historis awal.
            </p>
          </div>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-2 rounded bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant font-label text-label-md hover:bg-light-surface-container-low focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary self-start"
          >
            <span
              className={`material-symbols-outlined text-body-lg ${
                exportFeedback ? 'text-success' : ''
              }`}
              aria-hidden="true"
            >
              {exportFeedback ? 'check' : 'download'}
            </span>
            <span>{exportFeedback ?? 'Ekspor CSV Tersaring'}</span>
          </button>
        </section>

        {errorMsg && (
          <div
            role="alert"
            className="rounded-lg bg-light-error-container text-light-on-error-container border border-light-error/30 p-gutter-md font-body text-body-md"
          >
            {errorMsg}
          </div>
        )}

        {/* Search & Multi-Filter Toolbar */}
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-md grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-sm">
          <div className="relative">
            <span
              className="material-symbols-outlined absolute left-3 top-2.5 text-light-outline text-body-lg pointer-events-none"
              aria-hidden="true"
            >
              search
            </span>
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari PatientID / gejala..."
              aria-label="Cari PatientID atau gejala"
              className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest pl-10 pr-3 py-2 font-body text-body-md text-light-on-surface placeholder:text-light-outline focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
            />
          </div>
          <select
            value={diagFilter}
            onChange={(e) => setDiagFilter(e.target.value as 'all' | 'Yes' | 'No')}
            aria-label="Filter Diagnosis"
            className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-body-md text-light-on-surface focus:border-light-primary"
          >
            <option value="all">Semua Diagnosis</option>
            <option value="Yes">Sakit Paru (Yes)</option>
            <option value="No">Tidak Sakit (No)</option>
          </select>
          <select
            value={genderFilter}
            onChange={(e) => setGenderFilter(e.target.value as 'all' | 'F' | 'M')}
            aria-label="Filter Jenis Kelamin"
            className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-body-md text-light-on-surface focus:border-light-primary"
          >
            <option value="all">Semua Jenis Kelamin</option>
            <option value="F">Perempuan (F)</option>
            <option value="M">Laki-laki (M)</option>
          </select>
          <select
            value={cracklesFilter}
            onChange={(e) => setCracklesFilter(e.target.value as 'all' | 'Yes' | 'No')}
            aria-label="Filter Crackles"
            className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-body-md text-light-on-surface focus:border-light-primary"
          >
            <option value="all">Semua Status Ronki</option>
            <option value="Yes">Ada Ronki (Yes)</option>
            <option value="No">Tanpa Ronki (No)</option>
          </select>
        </section>

        {/* Cases Table */}
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg overflow-hidden">
          {loading ? (
            <div className="p-gutter-xl text-center font-body text-body-md text-light-on-surface-variant">
              Memuat arsip Case Base...
            </div>
          ) : pageItems.length === 0 ? (
            <div className="p-gutter-xl text-center flex flex-col items-center gap-gutter-sm">
              <span
                className="material-symbols-outlined text-headline-lg text-light-outline"
                aria-hidden="true"
              >
                search_off
              </span>
              <p className="font-headline text-headline-sm text-light-on-surface">
                Tidak ada kasus yang cocok
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setDiagFilter('all');
                  setGenderFilter('all');
                  setCracklesFilter('all');
                }}
                className="mt-1 px-4 py-2 rounded bg-light-surface-container-low border border-light-outline-variant font-label text-label-md text-light-on-surface hover:bg-light-surface-container"
              >
                Reset Filter
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                  <tr>
                    <th
                      scope="col"
                      className="px-gutter-md py-3 font-label text-label-sm text-light-on-surface-variant"
                    >
                      PatientID
                    </th>
                    <th
                      scope="col"
                      className="px-gutter-md py-3 font-label text-label-sm text-light-on-surface-variant"
                    >
                      Demografi
                    </th>
                    <th
                      scope="col"
                      className="px-gutter-md py-3 font-label text-label-sm text-light-on-surface-variant"
                    >
                      SpO₂ &amp; Suhu
                    </th>
                    <th
                      scope="col"
                      className="px-gutter-md py-3 font-label text-label-sm text-light-on-surface-variant"
                    >
                      Gejala Kunci
                    </th>
                    <th
                      scope="col"
                      className="px-gutter-md py-3 font-label text-label-sm text-light-on-surface-variant"
                    >
                      Diagnosis
                    </th>
                    <th
                      scope="col"
                      className="px-gutter-md py-3 font-label text-label-sm text-light-on-surface-variant text-right"
                    >
                      Detail
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant">
                  {pageItems.map((c) => {
                    const isNew = c.PatientID.startsWith('NEW');
                    return (
                      <tr
                        key={c.PatientID}
                        className="hover:bg-light-surface-container-low transition-colors duration-state-change"
                      >
                        <td className="px-gutter-md py-3 font-mono text-mono-md text-light-primary font-semibold">
                          {c.PatientID}
                          {isNew && (
                            <span className="ml-1 px-1.5 py-0.5 rounded bg-warning-container text-on-warning-container font-label text-label-sm">
                              BARU
                            </span>
                          )}
                        </td>
                        <td className="px-gutter-md py-3 font-body text-body-md text-light-on-surface">
                          {c.Gender === 'F' ? 'Perempuan' : 'Laki-laki'}, {c.Age} th
                        </td>
                        <td className="px-gutter-md py-3 font-mono text-mono-sm text-light-on-surface tabular-nums">
                          SpO₂ {c.Oxygen_saturation}% • {c.Temperature.toFixed(1)} °C
                        </td>
                        <td className="px-gutter-md py-3 font-body text-body-sm text-light-on-surface-variant">
                          Batuk: {c.Cough}, Ronki: {c.Crackles}, Dahak: {c.Sputum_color}
                        </td>
                        <td className="px-gutter-md py-3">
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
                        <td className="px-gutter-md py-3 text-right">
                          <button
                            type="button"
                            onClick={() => setSelectedCase(c)}
                            className="px-2.5 py-1 rounded bg-light-surface-container-low border border-light-outline-variant font-label text-label-sm text-light-on-surface hover:bg-light-surface-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
                          >
                            Inspeksi
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination Footer */}
          <div className="px-gutter-md py-3 bg-light-surface-container-low border-t border-light-outline-variant flex flex-wrap items-center justify-between gap-gutter-sm">
            <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
              {filtered.length === 0
                ? `Menampilkan 0 dari ${totalCases} kasus`
                : `Menampilkan ${startIdx + 1}–${Math.min(startIdx + pageSize, filtered.length)} dari ${filtered.length} tersaring (${totalCases} total)`}
            </span>
            <div className="flex items-center gap-gutter-sm">
              <label className="flex items-center gap-1.5 font-body text-body-sm text-light-on-surface-variant">
                <span>Baris:</span>
                <select
                  value={pageSize}
                  onChange={(e) => setPageSize(parseInt(e.target.value, 10))}
                  className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-2 py-1 font-mono text-mono-sm"
                >
                  <option value={25}>25</option>
                  <option value={50}>50</option>
                  <option value={100}>100</option>
                </select>
              </label>
              <div className="inline-flex items-center gap-1">
                <button
                  type="button"
                  disabled={safePageIndex === 0}
                  onClick={() => setPageIndex((p) => Math.max(0, p - 1))}
                  className="px-2.5 py-1 rounded border border-light-outline-variant bg-light-surface-container-lowest font-label text-label-sm text-light-on-surface hover:bg-light-surface-container disabled:bg-light-surface-container disabled:text-light-on-surface-variant disabled:cursor-not-allowed"
                >
                  Sebelumnya
                </button>
                <button
                  type="button"
                  disabled={safePageIndex >= totalPages - 1}
                  onClick={() => setPageIndex((p) => Math.min(totalPages - 1, p + 1))}
                  className="px-2.5 py-1 rounded border border-light-outline-variant bg-light-surface-container-lowest font-label text-label-sm text-light-on-surface hover:bg-light-surface-container disabled:bg-light-surface-container disabled:text-light-on-surface-variant disabled:cursor-not-allowed"
                >
                  Berikutnya
                </button>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Case Detail Slide-Over Drawer */}
      {selectedCase && (
        <div
          onClick={() => setSelectedCase(null)}
          className="fixed inset-0 z-50 bg-light-scrim/40"
          aria-hidden="true"
        />
      )}
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="case-drawer-title"
        className={`fixed inset-y-0 right-0 z-50 w-full max-w-md bg-light-surface-container-lowest border-l border-light-outline-variant shadow-xl transform transition-transform duration-220 ease-surface-enter flex flex-col overscroll-contain ${
          selectedCase ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        <div className="px-gutter-lg py-4 border-b border-light-outline-variant flex items-center justify-between">
          <div>
            <h2 id="case-drawer-title" className="font-headline text-headline-sm text-light-on-surface">
              {selectedCase ? `Detail Kasus ${selectedCase.PatientID}` : 'Detail Pasien'}
            </h2>
            <p className="font-mono text-mono-sm text-light-on-surface-variant">
              {selectedCase
                ? `Diagnosis: ${
                    selectedCase.Diagnosis === 'Yes'
                      ? 'Sakit Paru (Pneumonia)'
                      : 'Tidak Sakit Paru'
                  }`
                : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setSelectedCase(null)}
            aria-label="Tutup detail pasien"
            className="w-9 h-9 rounded flex items-center justify-center text-light-on-surface-variant hover:bg-light-surface-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
          >
            <span className="material-symbols-outlined" aria-hidden="true">
              close
            </span>
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-gutter-lg flex flex-col gap-gutter-sm">
          {selectedCase &&
            [
              ['Jenis Kelamin', selectedCase.Gender === 'F' ? 'Perempuan (F)' : 'Laki-laki (M)'],
              ['Usia (Tahun)', `${selectedCase.Age} tahun`],
              ['Saturasi Oksigen (%)', `${selectedCase.Oxygen_saturation}%`],
              ['Suhu Tubuh (°C)', `${selectedCase.Temperature.toFixed(1)} °C`],
              ['Batuk', selectedCase.Cough],
              ['Demam', selectedCase.Fever],
              ['Sesak Napas', selectedCase.Shortness_of_breath],
              ['Nyeri Dada', selectedCase.Chest_pain],
              ['Kelelahan', selectedCase.Fatigue],
              ['Linglung / Disorientasi', selectedCase.Confusion],
              ['Suara Napas Ronki', selectedCase.Crackles],
              ['Warna Dahak', selectedCase.Sputum_color],
            ].map(([k, v]) => (
              <div
                key={k}
                className="flex items-center justify-between py-2 border-b border-light-outline-variant"
              >
                <span className="font-label text-label-md text-light-on-surface-variant">{k}</span>
                <span className="font-mono text-mono-md text-light-on-surface tabular-nums">{v}</span>
              </div>
            ))}
        </div>
      </div>
    </>
  );
}

