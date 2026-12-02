import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, ClipboardCheck, Cpu, Database, Search, Stethoscope } from 'lucide-react';
import type { MetaResponse, ReviseItem } from '../types/cbr';
import { DiagnosisBadge } from '../components/DiagnosisBadge';
import { FEATURE_LABELS } from '../lib/clinical';

interface OverviewPageProps {
  meta: MetaResponse | null;
  reviseItems: ReviseItem[];
  loading: boolean;
}

export const OverviewPage: React.FC<OverviewPageProps> = ({ meta, reviseItems, loading }) => {
  const pendingItems = reviseItems.filter((x) => x.status !== 'Retained');
  const importanceEntries = Object.entries(meta?.feature_importances ?? {}).sort((a, b) => b[1] - a[1]);
  const maxImportance = importanceEntries[0]?.[1] ?? 1;

  const steps4R = [
    {
      num: '01',
      title: 'Retrieve',
      desc: 'Menghitung kemiripan kasus baru dengan basis kasus via Local & Global Similarity berbobot Feature Importance serta RF Proximity.',
      icon: Search,
      to: '/diagnosis',
    },
    {
      num: '02',
      title: 'Reuse',
      desc: 'Menelusuri jalur keputusan pada 15 pohon CART Random Forest dan melakukan Majority Voting untuk diagnosis awal.',
      icon: Cpu,
      to: '/diagnosis',
    },
    {
      num: '03',
      title: 'Revise',
      desc: 'Dokter/pengguna meninjau hasil diagnosis, memverifikasi atau mengoreksi atribut klinis sebelum kasus disimpan.',
      icon: ClipboardCheck,
      to: '/revise',
    },
    {
      num: '04',
      title: 'Retain',
      desc: 'Menyimpan kasus terverifikasi (+1 baris) ke Basis Kasus dan melatih ulang model Random Forest secara otomatis.',
      icon: Database,
      to: '/cases',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Sistem Diagnosis Pneumonia berbasis CBR
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Pendukung keputusan klinis Case-Based Reasoning (4R) dengan Random Forest murni (NumPy) dan evaluasi stratified split 70/30.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {pendingItems.length > 0 && (
            <Link
              to="/revise"
              className="btn-tactile inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2 text-sm font-medium text-amber-900 hover:bg-amber-100"
            >
              <ClipboardCheck className="h-4 w-4" />
              <span>Tinjau {pendingItems.length} Pending</span>
            </Link>
          )}
          <Link
            to="/diagnosis"
            className="btn-tactile inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white shadow-xs hover:bg-teal-800"
          >
            <Stethoscope className="h-4 w-4" />
            <span>Mulai Diagnosis Baru</span>
          </Link>
        </div>
      </div>

      {/* KPI Grid */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-2xs">
          <div className="text-xs font-medium text-slate-500">Total Basis Kasus</div>
          <div className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
            {loading && !meta ? '—' : meta?.total_cases ?? '—'}
          </div>
          <div className="mt-1 text-xs text-slate-500">12 atribut klinis (tanpa X-Ray)</div>
        </div>

        <div className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-2xs">
          <div className="text-xs font-medium text-slate-500">Data Training (70%)</div>
          <div className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
            {meta?.split_eval ? `${meta.split_eval.train_count} Kasus` : '—'}
          </div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums">
            Train Accuracy: <strong className="text-slate-700">{meta?.split_eval?.train_accuracy ?? '—'}%</strong>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-2xs">
          <div className="text-xs font-medium text-slate-500">Data Testing (30%)</div>
          <div className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
            {meta?.split_eval ? `${meta.split_eval.test_count} Kasus` : '—'}
          </div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums">
            Test Accuracy: <strong className="text-slate-700">{meta?.split_eval?.test_accuracy ?? '—'}%</strong>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-2xs">
          <div className="text-xs font-medium text-slate-500">Performa Uji (F1-Score)</div>
          <div className="mt-1.5 text-2xl font-bold tracking-tight text-teal-700 tabular-nums">
            {meta?.split_eval ? `${meta.split_eval.f1_score}%` : '—'}
          </div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums">
            Precision: {meta?.split_eval?.precision ?? '—'}% · Recall: {meta?.split_eval?.recall ?? '—'}%
          </div>
        </div>
      </section>

      {/* Pending Revise Alert Strip (Real Usage Case) */}
      {pendingItems.length > 0 && (
        <section className="rounded-xl border border-amber-200 bg-amber-50/70 p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-sm font-semibold text-amber-950">
                Antrean Tinjauan Klinis ({pendingItems.length} kasus menunggu Revise)
              </h2>
              <p className="text-xs text-amber-800">
                Kasus hasil diagnosis baru perlu diverifikasi dan di-Retain agar pengetahuan basis kasus bertambah.
              </p>
            </div>
            <Link
              to="/revise"
              className="btn-tactile inline-flex items-center gap-1.5 self-start rounded-lg bg-amber-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-800"
            >
              <span>Buka Antrean Revise</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
            {pendingItems.slice(0, 3).map((item) => (
              <Link
                key={item.id}
                to="/revise"
                className="hover-lift flex items-center justify-between rounded-lg border border-amber-200/80 bg-white px-3 py-2 text-xs"
              >
                <div>
                  <div className="font-semibold text-slate-900 tabular-nums">
                    {item.Gender}, {item.Age} th · SpO₂ {item.Oxygen_saturation}%
                  </div>
                  <div className="text-slate-500 tabular-nums">
                    Suhu {item.Temperature}°C · Keyakinan {item.confidence_pct}%
                  </div>
                </div>
                <DiagnosisBadge diagnosis={item.Diagnosis} />
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* 4R Cycle */}
      <section className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-2xs">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Siklus Case-Based Reasoning (4R)</h2>
            <p className="text-xs text-slate-500">
              Alur kerja klinis berurutan dari input gejala hingga pembaruan basis kasus.
            </p>
          </div>
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-700">
            <CheckCircle2 className="h-3.5 w-3.5" />
            <span>{meta?.n_trees ?? 15} Pohon CART · OOB Acc {meta?.oob_accuracy ?? '—'}%</span>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {steps4R.map((step) => {
            const Icon = step.icon;
            return (
              <Link
                key={step.num}
                to={step.to}
                className="hover-lift group flex flex-col justify-between rounded-xl border border-slate-200/80 bg-slate-50/50 p-4 hover:border-teal-600/30 hover:bg-white"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-semibold text-teal-700">{step.num}</span>
                    <Icon className="h-4 w-4 text-slate-400 transition-colors group-hover:text-teal-700" />
                  </div>
                  <h3 className="mt-2 text-sm font-semibold text-slate-900">{step.title}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">{step.desc}</p>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Feature Importance */}
      <section className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-2xs">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Bobot Atribut Random Forest (Gini Feature Importance)
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Dihasilkan otomatis oleh {meta?.n_trees ?? 15} pohon CART dan digunakan sebagai bobot <code className="rounded bg-slate-100 px-1 py-0.5 text-slate-700">wᵢ</code> pada perhitungan Global Similarity.
          </p>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-x-8 gap-y-3 md:grid-cols-2">
          {importanceEntries.map(([name, pct]) => {
            const barWidth = Math.min(100, Math.round((pct / maxImportance) * 100));
            return (
              <div key={name} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-700">
                    {FEATURE_LABELS[name] ?? name}{' '}
                    <span className="font-mono text-[11px] text-slate-400">({name})</span>
                  </span>
                  <span className="font-semibold text-slate-900 tabular-nums">{pct}%</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-teal-600 transition-[width] duration-500"
                    style={{ width: `${barWidth}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};

