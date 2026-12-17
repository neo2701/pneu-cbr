import React, { useEffect, useMemo, useState } from 'react';
import { deleteCaseBase, fetchCases, updateCaseBase } from '../api/client';
import { CaseEditFormFields, type EditableCaseFields } from '../components/CaseEditFormFields';
import { useAppContext } from '../context/AppContext';
import type { CaseRecord } from '../types/cbr';

function toEditable(c: CaseRecord): EditableCaseFields {
  return {
    Gender: c.Gender,
    Age: c.Age,
    Cough: c.Cough,
    Fever: c.Fever,
    Shortness_of_breath: c.Shortness_of_breath,
    Chest_pain: c.Chest_pain,
    Fatigue: c.Fatigue,
    Confusion: c.Confusion,
    Oxygen_saturation: c.Oxygen_saturation,
    Crackles: c.Crackles,
    Sputum_color: c.Sputum_color,
    Temperature: c.Temperature,
    Diagnosis: c.Diagnosis,
  };
}

export function CasesPage() {
  const { refreshGlobalState } = useAppContext();
  const [cases, setCases] = useState<CaseRecord[]>([]);
  const [totalCases, setTotalCases] = useState(0);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [diagFilter, setDiagFilter] = useState<'all' | 'Yes' | 'No'>('all');

  const [pageSize, setPageSize] = useState(25);
  const [pageIndex, setPageIndex] = useState(0);

  const [selectedCase, setSelectedCase] = useState<CaseRecord | null>(null);
  const [editingCase, setEditingCase] = useState<CaseRecord | null>(null);
  const [editForm, setEditForm] = useState<EditableCaseFields | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);

  const [deletingPid, setDeletingPid] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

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
      if (e.key === 'Escape') {
        if (selectedCase) setSelectedCase(null);
        if (editingCase) {
          setEditingCase(null);
          setEditForm(null);
        }
        if (deletingPid) setDeletingPid(null);
      }
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [selectedCase, editingCase, deletingPid]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return cases.filter((c) => {
      const mQ =
        !q ||
        c.PatientID.toLowerCase().includes(q) ||
        c.Cough.toLowerCase().includes(q) ||
        c.Sputum_color.toLowerCase().includes(q);
      const mD = diagFilter === 'all' || c.Diagnosis === diagFilter;
      return mQ && mD;
    });
  }, [cases, search, diagFilter]);

  useEffect(() => {
    setPageIndex(0);
  }, [search, diagFilter, pageSize]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePageIndex = Math.min(pageIndex, totalPages - 1);
  const startIdx = safePageIndex * pageSize;
  const pageItems = filtered.slice(startIdx, startIdx + pageSize);

  function openEdit(c: CaseRecord) {
    setSelectedCase(null);
    setEditingCase(c);
    setEditForm(toEditable(c));
  }

  async function handleEditSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingCase || !editForm) return;
    setSavingEdit(true);
    setErrorMsg(null);
    try {
      const payload: EditableCaseFields = {
        ...editForm,
        Age: Number.isNaN(editForm.Age) ? editingCase.Age : editForm.Age,
        Oxygen_saturation: Number.isNaN(editForm.Oxygen_saturation)
          ? editingCase.Oxygen_saturation
          : editForm.Oxygen_saturation,
        Temperature: Number.isNaN(editForm.Temperature)
          ? editingCase.Temperature
          : editForm.Temperature,
      };
      const res = await updateCaseBase(editingCase.PatientID, payload);
      setCases((prev) =>
        prev.map((item) => (item.PatientID === editingCase.PatientID ? res.item : item)),
      );
      setStatusBanner(res.message);
      setEditingCase(null);
      setEditForm(null);
      await refreshGlobalState();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memperbarui kasus di Basis Kasus.');
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deletingPid) return;
    setDeleting(true);
    setErrorMsg(null);
    try {
      const res = await deleteCaseBase(deletingPid);
      setCases((prev) => prev.filter((item) => item.PatientID !== deletingPid));
      setTotalCases(res.total_cases);
      setStatusBanner(res.message);
      setDeletingPid(null);
      await refreshGlobalState();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menghapus kasus dari Basis Kasus.');
      setDeletingPid(null);
    } finally {
      setDeleting(false);
    }
  }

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
              atas) hingga rekaman historis awal. Semua kasus dapat disunting atau dihapus.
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
            <span>{exportFeedback ?? 'Ekspor CSV (Filtered)'}</span>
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

        {statusBanner && (
          <div
            aria-live="polite"
            className="rounded-lg bg-success-container text-on-success-container border border-success/30 p-gutter-md flex items-center justify-between gap-gutter-md"
          >
            <div className="flex items-center gap-gutter-sm">
              <span className="material-symbols-outlined text-headline-sm" aria-hidden="true">
                check_circle
              </span>
              <p className="font-label text-label-md">{statusBanner}</p>
            </div>
            <button
              type="button"
              onClick={() => setStatusBanner(null)}
              aria-label="Tutup notifikasi"
              className="w-8 h-8 rounded flex items-center justify-center hover:bg-black/5"
            >
              <span className="material-symbols-outlined text-body-lg" aria-hidden="true">
                close
              </span>
            </button>
          </div>
        )}

        {/* Search & Filter Toolbar */}
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-md grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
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
                      Aksi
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
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setSelectedCase(c)}
                              className="px-2.5 py-1 rounded bg-light-surface-container-low border border-light-outline-variant font-label text-label-sm text-light-on-surface hover:bg-light-surface-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
                            >
                              View
                            </button>
                            <button
                              type="button"
                              onClick={() => openEdit(c)}
                              className="px-2.5 py-1 rounded bg-light-primary text-light-on-primary font-label text-label-sm hover:bg-light-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeletingPid(c.PatientID)}
                              aria-label={`Hapus kasus ${c.PatientID}`}
                              className="p-1.5 rounded text-light-error hover:bg-light-error-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-error"
                            >
                              <span
                                className="material-symbols-outlined text-body-lg"
                                aria-hidden="true"
                              >
                                delete
                              </span>
                            </button>
                          </div>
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
                : `Menampilkan ${startIdx + 1}–${Math.min(startIdx + pageSize, filtered.length)} dari ${filtered.length} filtered (${totalCases} total)`}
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
            <h2
              id="case-drawer-title"
              className="font-headline text-headline-sm text-light-on-surface"
            >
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
                <span className="font-mono text-mono-md text-light-on-surface tabular-nums">
                  {v}
                </span>
              </div>
            ))}
        </div>
        {selectedCase && (
          <div className="px-gutter-lg py-4 border-t border-light-outline-variant flex items-center justify-between gap-gutter-sm">
            <button
              type="button"
              onClick={() => {
                const pid = selectedCase.PatientID;
                setSelectedCase(null);
                setDeletingPid(pid);
              }}
              className="px-4 py-2 rounded bg-light-error-container text-light-on-error-container font-label text-label-md hover:opacity-90"
            >
              Hapus Kasus
            </button>
            <button
              type="button"
              onClick={() => openEdit(selectedCase)}
              className="px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container"
            >
              Edit Kasus
            </button>
          </div>
        )}
      </div>

      {/* Case Edit Slide-Over Drawer */}
      {editingCase && (
        <div
          onClick={() => {
            setEditingCase(null);
            setEditForm(null);
          }}
          className="fixed inset-0 z-50 bg-light-scrim/40"
          aria-hidden="true"
        />
      )}
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="case-edit-drawer-title"
        className={`fixed inset-y-0 right-0 z-50 w-full max-w-md bg-light-surface-container-lowest border-l border-light-outline-variant shadow-xl transform transition-transform duration-220 ease-surface-enter flex flex-col overscroll-contain ${
          editingCase ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        <div className="px-gutter-lg py-4 border-b border-light-outline-variant flex items-center justify-between">
          <div>
            <h2
              id="case-edit-drawer-title"
              className="font-headline text-headline-sm text-light-on-surface"
            >
              Edit Kasus Basis Kasus
            </h2>
            <p className="font-mono text-mono-sm text-light-on-surface-variant">
              {editingCase ? `PatientID: ${editingCase.PatientID}` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setEditingCase(null);
              setEditForm(null);
            }}
            aria-label="Tutup panel sunting kasus"
            className="w-9 h-9 rounded flex items-center justify-center text-light-on-surface-variant hover:bg-light-surface-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
          >
            <span className="material-symbols-outlined" aria-hidden="true">
              close
            </span>
          </button>
        </div>
        {editForm && (
          <form
            onSubmit={handleEditSubmit}
            className="flex-1 overflow-y-auto p-gutter-lg flex flex-col gap-gutter-md"
          >
            <CaseEditFormFields
              value={editForm}
              onChange={setEditForm}
              diagnosisLabel="Diagnosis Basis Kasus"
            />
            <div className="mt-auto pt-gutter-md border-t border-light-outline-variant flex items-center justify-end gap-gutter-sm">
              <button
                type="button"
                onClick={() => {
                  setEditingCase(null);
                  setEditForm(null);
                }}
                className="px-4 py-2 rounded bg-light-surface-container-low border border-light-outline-variant font-label text-label-md text-light-on-surface"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={savingEdit}
                className="px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container disabled:opacity-60"
              >
                {savingEdit ? 'Menyimpan...' : 'Simpan & Latih Ulang'}
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Delete Confirmation Modal */}
      {deletingPid && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-case-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-light-scrim/40 overscroll-contain"
        >
          <div className="w-full max-w-sm bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-lg flex flex-col gap-gutter-md shadow-xl">
            <div className="flex items-center gap-gutter-sm text-light-error">
              <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
                delete_forever
              </span>
              <h2
                id="delete-case-title"
                className="font-headline text-headline-sm text-light-on-surface"
              >
                Hapus Kasus dari Basis Kasus?
              </h2>
            </div>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Kasus <span className="font-mono">{deletingPid}</span> akan dihapus dari{' '}
              <span className="font-mono">case_base.json</span> dan Random Forest akan dilatih
              ulang.
            </p>
            <div className="flex items-center justify-end gap-gutter-sm pt-2">
              <button
                type="button"
                onClick={() => setDeletingPid(null)}
                className="px-4 py-2 rounded bg-light-surface-container-low border border-light-outline-variant font-label text-label-md text-light-on-surface"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => void handleConfirmDelete()}
                className="px-4 py-2 rounded bg-light-error text-light-on-error font-label text-label-md hover:opacity-90 disabled:opacity-60"
              >
                {deleting ? 'Menghapus...' : 'Ya, Hapus Kasus'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
