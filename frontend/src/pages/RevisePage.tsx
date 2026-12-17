import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  deleteReviseCase,
  fetchReviseCases,
  retainReviseCase,
  updateReviseCase,
} from '../api/client';
import { CaseEditFormFields, type EditableCaseFields } from '../components/CaseEditFormFields';
import { useAppContext } from '../context/AppContext';
import type { RetainResponse, ReviseItem } from '../types/cbr';

function toEditable(item: ReviseItem): EditableCaseFields {
  return {
    Gender: item.Gender,
    Age: item.Age,
    Cough: item.Cough,
    Fever: item.Fever,
    Shortness_of_breath: item.Shortness_of_breath,
    Chest_pain: item.Chest_pain,
    Fatigue: item.Fatigue,
    Confusion: item.Confusion,
    Oxygen_saturation: item.Oxygen_saturation,
    Crackles: item.Crackles,
    Sputum_color: item.Sputum_color,
    Temperature: item.Temperature,
    Diagnosis: item.Diagnosis,
  };
}

export function RevisePage() {
  const { refreshGlobalState } = useAppContext();
  const [items, setItems] = useState<ReviseItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const [statusFilter, setStatusFilter] = useState<'all' | 'Revise' | 'Retained'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Edit Drawer state
  const [editingItem, setEditingItem] = useState<ReviseItem | null>(null);
  const [editForm, setEditForm] = useState<EditableCaseFields | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);

  // Delete Modal state
  const [deletingItem, setDeletingItem] = useState<ReviseItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Retain Banner state
  const [retainingId, setRetainingId] = useState<string | null>(null);
  const [retainBanner, setRetainBanner] = useState<RetainResponse | null>(null);

  const loadItems = useCallback(async () => {
    try {
      const data = await fetchReviseCases();
      setItems([...data.items].reverse());
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memuat antrean Revise.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadItems();
  }, [loadItems]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        if (editingItem) {
          setEditingItem(null);
          setEditForm(null);
        }
        if (deletingItem) setDeletingItem(null);
      }
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [editingItem, deletingItem]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      const matchStatus = statusFilter === 'all' || item.status === statusFilter;
      const matchQ =
        !q ||
        item.id.toLowerCase().includes(q) ||
        (item.retained_patient_id ?? '').toLowerCase().includes(q) ||
        item.Cough.toLowerCase().includes(q) ||
        item.Sputum_color.toLowerCase().includes(q);
      return matchStatus && matchQ;
    });
  }, [items, statusFilter, searchQuery]);

  function openEditDrawer(item: ReviseItem) {
    setEditingItem(item);
    setEditForm(toEditable(item));
  }

  async function handleEditSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingItem || !editForm) return;
    setSavingEdit(true);
    setErrorMsg(null);
    try {
      const payload: EditableCaseFields = {
        ...editForm,
        Age: Number.isNaN(editForm.Age) ? editingItem.Age : editForm.Age,
        Oxygen_saturation: Number.isNaN(editForm.Oxygen_saturation)
          ? editingItem.Oxygen_saturation
          : editForm.Oxygen_saturation,
        Temperature: Number.isNaN(editForm.Temperature)
          ? editingItem.Temperature
          : editForm.Temperature,
      };
      const res = await updateReviseCase(editingItem.id, payload);
      setItems((prev) => prev.map((it) => (it.id === editingItem.id ? res.item : it)));
      setStatusMessage(res.message);
      setEditingItem(null);
      setEditForm(null);
      if (res.retrained) {
        await refreshGlobalState();
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memperbarui kasus.');
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deletingItem) return;
    setDeleting(true);
    setErrorMsg(null);
    try {
      const res = await deleteReviseCase(deletingItem.id);
      setItems((prev) => prev.filter((it) => it.id !== deletingItem.id));
      setStatusMessage(res.message);
      setDeletingItem(null);
      await refreshGlobalState();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menghapus kasus.');
      setDeletingItem(null);
    } finally {
      setDeleting(false);
    }
  }

  async function handleRetain(id: string) {
    setRetainingId(id);
    setErrorMsg(null);
    try {
      const res = await retainReviseCase(id);
      setItems((prev) => prev.map((it) => (it.id === id ? res.revise_item : it)));
      setRetainBanner(res);
      await refreshGlobalState();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal melakukan Retain kasus.');
    } finally {
      setRetainingId(null);
    }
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
              Antrean Validasi Klinis (Revise &amp; Retain)
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant mt-1">
              Tinjau kasus hasil diagnosis, ubah label dokter jika perlu, lalu simpan ke Case Base
              untuk melatih ulang Random Forest. Kasus yang sudah di-Retain tetap dapat disunting
              atau dihapus.
            </p>
          </div>
        </section>

        {errorMsg && (
          <div
            role="alert"
            className="rounded-lg bg-light-error-container text-light-on-error-container border border-light-error/30 p-gutter-md font-body text-body-md"
          >
            {errorMsg}
          </div>
        )}

        {statusMessage && (
          <div
            aria-live="polite"
            className="rounded-lg bg-success-container text-on-success-container border border-success/30 p-gutter-md flex items-center justify-between gap-gutter-md"
          >
            <div className="flex items-center gap-gutter-sm">
              <span className="material-symbols-outlined text-headline-sm" aria-hidden="true">
                check_circle
              </span>
              <p className="font-label text-label-md">{statusMessage}</p>
            </div>
            <button
              type="button"
              onClick={() => setStatusMessage(null)}
              aria-label="Tutup notifikasi"
              className="w-8 h-8 rounded flex items-center justify-center hover:bg-black/5"
            >
              <span className="material-symbols-outlined text-body-lg" aria-hidden="true">
                close
              </span>
            </button>
          </div>
        )}

        {/* Retrain Status Banner (Live) */}
        {retainBanner && (
          <div
            aria-live="polite"
            className="rounded-lg bg-success-container text-on-success-container border border-success/30 p-gutter-md flex items-center justify-between gap-gutter-md"
          >
            <div className="flex items-center gap-gutter-sm">
              <span className="material-symbols-outlined text-headline-sm" aria-hidden="true">
                check_circle
              </span>
              <div>
                <p className="font-label text-label-lg">
                  Kasus {retainBanner.revise_item.id} berhasil di-Retain sebagai{' '}
                  {retainBanner.retained_case.PatientID} &amp; Random Forest dilatih ulang.
                </p>
                <p className="font-mono text-mono-sm tabular-nums">
                  Total Case Base: {retainBanner.total_cases} (+1) • Train Acc:{' '}
                  {retainBanner.train_accuracy.toFixed(1)}% • OOB Acc:{' '}
                  {retainBanner.oob_accuracy.toFixed(1)}%
                </p>
              </div>
            </div>
            <Link to="/cases" className="font-label text-label-md underline shrink-0">
              Lihat di Case Base
            </Link>
          </div>
        )}

        {/* Filter & Search Bar */}
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-md flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
          <div
            className="inline-flex rounded bg-light-surface-container p-1 border border-light-outline-variant self-start"
            role="group"
            aria-label="Filter status Revise"
          >
            {(
              [
                { key: 'all', label: 'Semua' },
                { key: 'Revise', label: 'Pending / Revise' },
                { key: 'Retained', label: 'Retained' },
              ] as const
            ).map((f) => {
              const active = statusFilter === f.key;
              return (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => setStatusFilter(f.key)}
                  className={`px-3 py-1.5 rounded font-label text-label-sm border ${
                    active
                      ? 'bg-light-surface-container-lowest text-light-primary border-light-outline-variant'
                      : 'text-light-on-surface-variant border-transparent'
                  }`}
                >
                  {f.label}
                </button>
              );
            })}
          </div>

          <div className="relative w-full sm:w-72">
            <span
              className="material-symbols-outlined absolute left-3 top-2.5 text-light-outline text-body-lg pointer-events-none"
              aria-hidden="true"
            >
              search
            </span>
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari ID, gejala, atau PatientID..."
              aria-label="Cari antrean Revise"
              className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest pl-10 pr-3 py-2 font-body text-body-md text-light-on-surface placeholder:text-light-outline focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
            />
          </div>
        </section>

        {/* Revise Queue Table */}
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg overflow-hidden">
          {loading ? (
            <div className="p-gutter-xl text-center font-body text-body-md text-light-on-surface-variant">
              Memuat antrean Revise...
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="p-gutter-xl text-center flex flex-col items-center gap-gutter-sm">
              <span
                className="material-symbols-outlined text-headline-lg text-light-outline"
                aria-hidden="true"
              >
                inbox
              </span>
              <p className="font-headline text-headline-sm text-light-on-surface">
                Tidak ada kasus yang cocok
              </p>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                {items.length === 0
                  ? 'Belum ada kasus di antrean Revise. Jalankan diagnosis di Workbench terlebih dahulu.'
                  : 'Ubah filter status atau kata kunci pencarian Anda.'}
              </p>
              {items.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setStatusFilter('all');
                    setSearchQuery('');
                  }}
                  className="mt-2 px-4 py-2 rounded bg-light-surface-container-low border border-light-outline-variant font-label text-label-md text-light-on-surface hover:bg-light-surface-container"
                >
                  Reset Filter
                </button>
              )}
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
                      ID &amp; Waktu
                    </th>
                    <th
                      scope="col"
                      className="px-gutter-md py-3 font-label text-label-sm text-light-on-surface-variant"
                    >
                      Profil Pasien
                    </th>
                    <th
                      scope="col"
                      className="px-gutter-md py-3 font-label text-label-sm text-light-on-surface-variant"
                    >
                      Diagnosis &amp; Keyakinan
                    </th>
                    <th
                      scope="col"
                      className="px-gutter-md py-3 font-label text-label-sm text-light-on-surface-variant"
                    >
                      Status
                    </th>
                    <th
                      scope="col"
                      className="px-gutter-md py-3 font-label text-label-sm text-light-on-surface-variant text-right"
                    >
                      Aksi Klinis
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant">
                  {filteredItems.map((item) => {
                    const isRetained = item.status === 'Retained';
                    const isRetainingThis = retainingId === item.id;
                    return (
                      <tr
                        key={item.id}
                        className="hover:bg-light-surface-container-low transition-colors duration-state-change"
                      >
                        <td className="px-gutter-md py-3">
                          <div className="font-mono text-mono-md text-light-on-surface font-semibold">
                            {item.id}
                          </div>
                          <div className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                            {item.created_at}
                          </div>
                        </td>
                        <td className="px-gutter-md py-3">
                          <div className="font-body text-body-md text-light-on-surface">
                            {item.Gender === 'F' ? 'Perempuan' : 'Laki-laki'}, {item.Age} th
                          </div>
                          <div className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                            SpO₂ {item.Oxygen_saturation}% • {item.Temperature.toFixed(1)} °C •
                            Ronki: {item.Crackles}
                          </div>
                        </td>
                        <td className="px-gutter-md py-3">
                          <div className="flex items-center gap-2">
                            {item.Diagnosis === 'Yes' ? (
                              <span className="px-2 py-0.5 rounded-full bg-light-error-container text-light-on-error-container font-label text-label-sm">
                                Sakit Paru (Yes)
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded-full bg-success-container text-on-success-container font-label text-label-sm">
                                Tidak Sakit (No)
                              </span>
                            )}
                          </div>
                          <div className="font-mono text-mono-sm text-light-on-surface-variant mt-1 tabular-nums">
                            Keyakinan: {item.confidence_pct.toFixed(1)}%
                          </div>
                        </td>
                        <td className="px-gutter-md py-3">
                          {isRetained ? (
                            <span className="px-2 py-0.5 rounded-full bg-success-container text-on-success-container font-mono text-mono-sm">
                              Retained • {item.retained_patient_id}
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full bg-warning-container text-on-warning-container font-mono text-mono-sm">
                              Pending Revise
                            </span>
                          )}
                        </td>
                        <td className="px-gutter-md py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEditDrawer(item)}
                              className="px-2.5 py-1.5 rounded bg-light-surface-container-low border border-light-outline-variant font-label text-label-sm text-light-on-surface hover:bg-light-surface-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              disabled={isRetained || isRetainingThis}
                              onClick={() => void handleRetain(item.id)}
                              className="px-2.5 py-1.5 rounded bg-light-primary text-light-on-primary font-label text-label-sm hover:bg-light-primary-container disabled:bg-light-surface-container disabled:text-light-on-surface-variant disabled:border disabled:border-light-outline-variant disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
                            >
                              {isRetained
                                ? 'Retained'
                                : isRetainingThis
                                  ? 'Melatih...'
                                  : 'Retain & Latih'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeletingItem(item)}
                              aria-label={`Hapus kasus ${item.id}`}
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
        </section>
      </main>

      {/* Slide-Over Edit / Clinician Override Drawer */}
      {editingItem && (
        <div
          onClick={() => {
            setEditingItem(null);
            setEditForm(null);
          }}
          className="fixed inset-0 z-50 bg-light-scrim/40"
          aria-hidden="true"
        />
      )}
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="drawer-title"
        className={`fixed inset-y-0 right-0 z-50 w-full max-w-md bg-light-surface-container-lowest border-l border-light-outline-variant shadow-xl transform transition-transform duration-220 ease-surface-enter flex flex-col overscroll-contain ${
          editingItem ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        <div className="px-gutter-lg py-4 border-b border-light-outline-variant flex items-center justify-between">
          <div>
            <h2 id="drawer-title" className="font-headline text-headline-sm text-light-on-surface">
              Edit &amp; Override Diagnosis
            </h2>
            <p className="font-mono text-mono-sm text-light-on-surface-variant">
              {editingItem
                ? `ID Antrean: ${editingItem.id}${
                    editingItem.retained_patient_id
                      ? ` • ${editingItem.retained_patient_id}`
                      : ''
                  }`
                : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setEditingItem(null);
              setEditForm(null);
            }}
            aria-label="Tutup panel sunting"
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
              diagnosisLabel="Override Diagnosis Klinisi"
            />

            <div className="mt-auto pt-gutter-md border-t border-light-outline-variant flex items-center justify-end gap-gutter-sm">
              <button
                type="button"
                onClick={() => {
                  setEditingItem(null);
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
                {savingEdit
                  ? 'Menyimpan...'
                  : editingItem?.status === 'Retained'
                    ? 'Simpan & Latih Ulang'
                    : 'Simpan Perubahan'}
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Safe Delete Confirmation Modal */}
      {deletingItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-light-scrim/40 overscroll-contain"
        >
          <div className="w-full max-w-sm bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-lg flex flex-col gap-gutter-md shadow-xl">
            <div className="flex items-center gap-gutter-sm text-light-error">
              <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
                delete_forever
              </span>
              <h2 id="delete-title" className="font-headline text-headline-sm text-light-on-surface">
                Hapus Kasus dari Antrean?
              </h2>
            </div>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Kasus <span className="font-mono">{deletingItem.id}</span> akan dihapus secara
              permanen dari tabel Revise
              {deletingItem.status === 'Retained' && deletingItem.retained_patient_id
                ? ` sekaligus menghapus ${deletingItem.retained_patient_id} dari Basis Kasus dan melatih ulang model`
                : ''}
              .
            </p>
            <div className="flex items-center justify-end gap-gutter-sm pt-2">
              <button
                type="button"
                onClick={() => setDeletingItem(null)}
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
