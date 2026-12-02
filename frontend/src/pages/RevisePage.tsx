import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, ClipboardList, Loader2, Pencil, Plus, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '../lib/api';
import type { ReviseItem, ReviseUpdate } from '../types/cbr';
import { DiagnosisBadge, StatusBadge } from '../components/DiagnosisBadge';
import { SegmentedControl } from '../components/SegmentedControl';

interface RevisePageProps {
  items: ReviseItem[];
  loading: boolean;
  onDataChanged: () => Promise<void>;
}

export const RevisePage: React.FC<RevisePageProps> = ({ items, loading, onDataChanged }) => {
  const [filter, setFilter] = useState<'ALL' | 'PENDING' | 'RETAINED'>('ALL');
  const [editingItem, setEditingItem] = useState<ReviseItem | null>(null);
  const [editForm, setEditForm] = useState<ReviseUpdate | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);

  const counts = useMemo(() => {
    const pending = items.filter((i) => i.status !== 'Retained').length;
    return { all: items.length, pending, retained: items.length - pending };
  }, [items]);

  const filtered = useMemo(() => {
    if (filter === 'PENDING') return items.filter((i) => i.status !== 'Retained');
    if (filter === 'RETAINED') return items.filter((i) => i.status === 'Retained');
    return items;
  }, [items, filter]);

  const openEdit = (item: ReviseItem) => {
    setEditingItem(item);
    setEditForm({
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
    });
  };

  const closeEdit = () => {
    setEditingItem(null);
    setEditForm(null);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem || !editForm) return;
    setSavingEdit(true);
    try {
      await api.updateRevise(editingItem.id, editForm);
      await onDataChanged();
      toast.success('Kasus diperbarui', {
        description: 'Perubahan atribut & diagnosis berhasil disimpan ke Tabel Revise.',
      });
      closeEdit();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal memperbarui kasus');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleRetain = async (id: string) => {
    setBusyId(id);
    try {
      const res = await api.retainRevise(id);
      await onDataChanged();
      toast.success(`Retain berhasil — ${res.retained_case.PatientID}`, {
        description: `Basis kasus kini ${res.total_cases} baris. Train Acc: ${res.train_accuracy}% · OOB Acc: ${res.oob_accuracy}%.`,
      });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal melakukan Retain');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: string) => {
    setBusyId(id);
    try {
      await api.deleteRevise(id);
      await onDataChanged();
      toast.success('Kasus dihapus dari antrean Revise');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal menghapus kasus');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Revise &amp; Retain</h1>
          <p className="mt-1 text-sm text-slate-600">
            Tinjau, edit, hapus, atau <strong>Simpan (Retain)</strong> kasus hasil diagnosis ke Basis Kasus untuk melatih ulang Random Forest.
          </p>
        </div>
        <Link
          to="/diagnosis"
          className="btn-tactile inline-flex items-center gap-1.5 self-start rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800"
        >
          <Plus className="h-4 w-4" />
          <span>Diagnosis Baru</span>
        </Link>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            { key: 'ALL', label: `Semua (${counts.all})` },
            { key: 'PENDING', label: `Menunggu Revise (${counts.pending})` },
            { key: 'RETAINED', label: `Retained (${counts.retained})` },
          ] as const
        ).map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setFilter(tab.key)}
            className={[
              'btn-tactile cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold tabular-nums',
              filter === tab.key
                ? 'bg-slate-900 text-white'
                : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50',
            ].join(' ')}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200/80 bg-white shadow-2xs">
        {loading && items.length === 0 ? (
          <div className="flex items-center justify-center gap-2 py-14 text-sm text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>Memuat data Revise...</span>
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 px-4 py-14 text-center">
            <ClipboardList className="h-8 w-8 text-slate-300" />
            <p className="text-sm font-medium text-slate-700">Belum ada kasus pada filter ini</p>
            <p className="text-xs text-slate-500">
              Lakukan diagnosis pasien baru di halaman Diagnosis untuk memulai siklus Revise &amp; Retain.
            </p>
            <Link
              to="/diagnosis"
              className="btn-tactile mt-2 rounded-lg bg-teal-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-teal-800"
            >
              Ke Halaman Diagnosis
            </Link>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50/80 text-slate-600">
                <tr>
                  <th className="px-3 py-3 font-semibold">#</th>
                  <th className="px-3 py-3 font-semibold">Pasien</th>
                  <th className="px-3 py-3 font-semibold">Tanda Vital</th>
                  <th className="px-3 py-3 font-semibold">Gejala Utama</th>
                  <th className="px-3 py-3 font-semibold">Diagnosis</th>
                  <th className="px-3 py-3 font-semibold">Keyakinan</th>
                  <th className="px-3 py-3 font-semibold">Status</th>
                  <th className="px-3 py-3 text-right font-semibold">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((item, idx) => {
                  const isRetained = item.status === 'Retained';
                  const isBusy = busyId === item.id;
                  return (
                    <tr key={item.id} className="hover:bg-slate-50/70">
                      <td className="px-3 py-3 font-mono text-slate-500 tabular-nums">{idx + 1}</td>
                      <td className="px-3 py-3">
                        <div className="font-semibold text-slate-900 tabular-nums">
                          {item.Gender === 'M' ? 'Laki-laki' : 'Perempuan'}, {item.Age} th
                        </div>
                        <div className="text-[11px] text-slate-500">
                          Ronki: {item.Crackles} · Confusion: {item.Confusion}
                        </div>
                      </td>
                      <td className="px-3 py-3 tabular-nums">
                        <div className={item.Oxygen_saturation < 94 ? 'font-semibold text-rose-600' : 'text-slate-800'}>
                          SpO₂ {item.Oxygen_saturation}%
                        </div>
                        <div className={item.Temperature >= 38 ? 'text-rose-600' : 'text-slate-500'}>
                          Suhu {item.Temperature}°C
                        </div>
                      </td>
                      <td className="px-3 py-3 text-slate-600">
                        <div>Batuk: {item.Cough} · Demam: {item.Fever}</div>
                        <div className="text-[11px] text-slate-500">
                          Sesak: {item.Shortness_of_breath} · Dahak: {item.Sputum_color}
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <DiagnosisBadge diagnosis={item.Diagnosis} verbose />
                      </td>
                      <td className="px-3 py-3 font-semibold text-slate-800 tabular-nums">
                        {item.confidence_pct}%
                      </td>
                      <td className="px-3 py-3">
                        <StatusBadge status={item.status} patientId={item.retained_patient_id} />
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            disabled={isRetained || isBusy}
                            onClick={() => openEdit(item)}
                            className="btn-tactile inline-flex cursor-pointer items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            disabled={isRetained || isBusy}
                            onClick={() => handleRetain(item.id)}
                            className="btn-tactile inline-flex cursor-pointer items-center gap-1 rounded-md bg-teal-700 px-2.5 py-1 text-xs font-semibold text-white hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            {isBusy ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Check className="h-3.5 w-3.5" />
                            )}
                            <span>Simpan</span>
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleDelete(item.id)}
                            aria-label="Hapus kasus"
                            className="btn-tactile inline-flex cursor-pointer items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-rose-600 hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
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
      </div>

      {/* Slide-over Edit Drawer */}
      {editingItem && editForm && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            className="dialog-backdrop fixed inset-0 bg-slate-900/35 backdrop-blur-[1px]"
            onClick={closeEdit}
          />
          <aside className="drawer-panel relative z-10 flex h-full w-full max-w-lg flex-col bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900">Edit Kasus Revise</h2>
                <p className="text-xs text-slate-500">Sesuaikan atribut klinis atau koreksi diagnosis sebelum Retain.</p>
              </div>
              <button
                type="button"
                onClick={closeEdit}
                className="btn-tactile cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="flex flex-1 flex-col overflow-hidden">
              <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
                <SegmentedControl
                  label="Diagnosis Akhir (Verifikasi Klinis)"
                  value={editForm.Diagnosis}
                  onChange={(v) => setEditForm({ ...editForm, Diagnosis: v })}
                  dangerValues={['Yes']}
                  options={[
                    { value: 'Yes', label: 'Yes (Sakit Paru)' },
                    { value: 'No', label: 'No (Sehat)' },
                  ]}
                />

                <div className="grid grid-cols-2 gap-3">
                  <SegmentedControl
                    label="Gender"
                    value={editForm.Gender}
                    onChange={(v) => setEditForm({ ...editForm, Gender: v })}
                    options={[
                      { value: 'M', label: 'M' },
                      { value: 'F', label: 'F' },
                    ]}
                  />
                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-semibold text-slate-600">Usia (Tahun)</label>
                    <input
                      type="number"
                      min={0}
                      max={120}
                      required
                      value={editForm.Age}
                      onChange={(e) => setEditForm({ ...editForm, Age: Number(e.target.value) })}
                      className="tabular-nums rounded-lg border border-slate-200 px-3 py-1.5 text-sm focus:border-teal-600 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-semibold text-slate-600">SpO₂ (%)</label>
                    <input
                      type="number"
                      min={50}
                      max={100}
                      step={0.1}
                      required
                      value={editForm.Oxygen_saturation}
                      onChange={(e) =>
                        setEditForm({ ...editForm, Oxygen_saturation: Number(e.target.value) })
                      }
                      className="tabular-nums rounded-lg border border-slate-200 px-3 py-1.5 text-sm focus:border-teal-600 focus:outline-none"
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-semibold text-slate-600">Suhu (°C)</label>
                    <input
                      type="number"
                      min={34}
                      max={45}
                      step={0.1}
                      required
                      value={editForm.Temperature}
                      onChange={(e) =>
                        setEditForm({ ...editForm, Temperature: Number(e.target.value) })
                      }
                      className="tabular-nums rounded-lg border border-slate-200 px-3 py-1.5 text-sm focus:border-teal-600 focus:outline-none"
                    />
                  </div>
                </div>

                <SegmentedControl
                  label="Batuk (Cough)"
                  value={editForm.Cough}
                  onChange={(v) => setEditForm({ ...editForm, Cough: v })}
                  options={[
                    { value: 'None', label: 'None' },
                    { value: 'Dry', label: 'Dry' },
                    { value: 'Wet', label: 'Wet' },
                    { value: 'Bloody', label: 'Bloody' },
                  ]}
                />

                <SegmentedControl
                  label="Demam (Fever)"
                  value={editForm.Fever}
                  onChange={(v) => setEditForm({ ...editForm, Fever: v })}
                  options={[
                    { value: 'None', label: 'None' },
                    { value: 'Low', label: 'Low' },
                    { value: 'Moderate', label: 'Moderate' },
                    { value: 'High', label: 'High' },
                  ]}
                />

                <SegmentedControl
                  label="Sesak Napas"
                  value={editForm.Shortness_of_breath}
                  onChange={(v) => setEditForm({ ...editForm, Shortness_of_breath: v })}
                  options={[
                    { value: 'None', label: 'None' },
                    { value: 'Mild', label: 'Mild' },
                    { value: 'Moderate', label: 'Moderate' },
                    { value: 'Severe', label: 'Severe' },
                  ]}
                />

                <SegmentedControl
                  label="Nyeri Dada"
                  value={editForm.Chest_pain}
                  onChange={(v) => setEditForm({ ...editForm, Chest_pain: v })}
                  options={[
                    { value: 'None', label: 'None' },
                    { value: 'Mild', label: 'Mild' },
                    { value: 'Moderate', label: 'Moderate' },
                    { value: 'Severe', label: 'Severe' },
                  ]}
                />

                <SegmentedControl
                  label="Kelelahan (Fatigue)"
                  value={editForm.Fatigue}
                  onChange={(v) => setEditForm({ ...editForm, Fatigue: v })}
                  options={[
                    { value: 'None', label: 'None' },
                    { value: 'Mild', label: 'Mild' },
                    { value: 'Moderate', label: 'Moderate' },
                    { value: 'Severe', label: 'Severe' },
                  ]}
                />

                <div className="grid grid-cols-2 gap-3">
                  <SegmentedControl
                    label="Disorientasi"
                    value={editForm.Confusion}
                    onChange={(v) => setEditForm({ ...editForm, Confusion: v })}
                    options={[
                      { value: 'No', label: 'No' },
                      { value: 'Yes', label: 'Yes' },
                    ]}
                  />
                  <SegmentedControl
                    label="Ronki (Crackles)"
                    value={editForm.Crackles}
                    onChange={(v) => setEditForm({ ...editForm, Crackles: v })}
                    options={[
                      { value: 'No', label: 'No' },
                      { value: 'Yes', label: 'Yes' },
                    ]}
                  />
                </div>

                <SegmentedControl
                  label="Warna Dahak"
                  value={editForm.Sputum_color}
                  onChange={(v) => setEditForm({ ...editForm, Sputum_color: v })}
                  options={[
                    { value: 'Clear', label: 'Clear' },
                    { value: 'Yellow', label: 'Yellow' },
                    { value: 'Green', label: 'Green' },
                    { value: 'Bloody', label: 'Bloody' },
                  ]}
                />
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3">
                <button
                  type="button"
                  onClick={closeEdit}
                  className="btn-tactile cursor-pointer rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="btn-tactile inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
                >
                  {savingEdit && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>Simpan Perubahan</span>
                </button>
              </div>
            </form>
          </aside>
        </div>
      )}
    </div>
  );
};

