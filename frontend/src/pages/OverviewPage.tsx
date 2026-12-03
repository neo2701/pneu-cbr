import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAppContext } from '../context/AppContext';

type FeatureType = 'Numerik' | 'Ordinal' | 'Nominal';

const FEATURE_META: Record<string, { label: string; type: FeatureType }> = {
  Oxygen_saturation: { label: 'Saturasi Oksigen (%)', type: 'Numerik' },
  Crackles: { label: 'Suara Napas Ronki (Crackles)', type: 'Nominal' },
  Temperature: { label: 'Suhu Tubuh (°C)', type: 'Numerik' },
  Shortness_of_breath: { label: 'Sesak Napas', type: 'Ordinal' },
  Fever: { label: 'Demam', type: 'Ordinal' },
  Cough: { label: 'Batuk', type: 'Ordinal' },
  Sputum_color: { label: 'Warna Dahak', type: 'Ordinal' },
  Age: { label: 'Usia (Tahun)', type: 'Numerik' },
  Chest_pain: { label: 'Nyeri Dada', type: 'Ordinal' },
  Confusion: { label: 'Linglung / Disorientasi', type: 'Nominal' },
  Fatigue: { label: 'Kelelahan', type: 'Ordinal' },
  Gender: { label: 'Jenis Kelamin', type: 'Nominal' },
};

export function OverviewPage() {
  const { meta, pendingReviseCount, loadingMeta } = useAppContext();
  const [filterType, setFilterType] = useState<'all' | 'Numerik' | 'Ordinal'>('all');

  const totalCases = meta?.total_cases ?? 573;
  const nTrees = meta?.n_trees ?? 15;
  const oobAcc = meta?.oob_accuracy ?? 0;
  const trainAcc = meta?.train_accuracy ?? 0;
  const splitEval = meta?.split_eval;

  const sortedFeatures = useMemo(() => {
    const imp = meta?.feature_importances ?? {};
    const list = Object.entries(imp).map(([key, weight]) => ({
      key,
      label: FEATURE_META[key]?.label ?? key,
      type: FEATURE_META[key]?.type ?? ('Nominal' as FeatureType),
      weight,
    }));
    list.sort((a, b) => b.weight - a.weight);
    return list;
  }, [meta]);

  const maxWeight = useMemo(
    () => (sortedFeatures.length > 0 ? Math.max(...sortedFeatures.map((f) => f.weight), 0.01) : 1),
    [sortedFeatures],
  );

  const visibleFeatures = useMemo(
    () =>
      filterType === 'all'
        ? sortedFeatures
        : sortedFeatures.filter((f) => f.type === filterType),
    [sortedFeatures, filterType],
  );

  return (
    <main
      id="main-content"
      className="flex-1 p-gutter-md lg:p-gutter-lg max-w-7xl w-full mx-auto flex flex-col gap-gutter-lg"
    >
      {/* Page Intro + Quick CTA */}
      <section className="flex flex-col md:flex-row md:items-end justify-between gap-gutter-md">
        <div className="flex flex-col gap-1 max-w-prose">
          <h1 className="font-headline text-headline-lg text-light-on-surface text-balance">
            Sistem Pendukung Keputusan Klinis Pneumonia
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
            Siklus Case-Based Reasoning (CBR 4R) berbasis Random Forest {nTrees} pohon CART tanpa
            X-Ray &amp; WBC.
          </p>
        </div>
        <div className="flex items-center gap-gutter-sm shrink-0">
          <Link
            to="/diagnosis"
            className="inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-2.5 rounded bg-light-primary text-light-on-primary font-label text-label-lg transition-colors duration-state-change ease-state-change hover:bg-light-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2"
          >
            <span className="material-symbols-outlined text-body-lg" aria-hidden="true">
              stethoscope
            </span>
            <span>Mulai Diagnosis Baru</span>
          </Link>
        </div>
      </section>

      {/* CBR 4R Sequential Pipeline */}
      <section aria-labelledby="pipeline-heading" className="flex flex-col gap-gutter-sm">
        <div className="flex items-center justify-between">
          <h2 id="pipeline-heading" className="font-headline text-headline-sm text-light-on-surface">
            Alur Kerja CBR 4R
          </h2>
          <span className="font-mono text-mono-sm text-light-on-surface-variant">
            Retrieve → Reuse → Revise → Retain
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-gutter-md items-stretch">
          {/* 1. Retrieve */}
          <Link
            to="/diagnosis"
            className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-md flex flex-col justify-between gap-gutter-sm transition-colors duration-state-change hover:border-light-primary hover:bg-light-surface-container-low focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
          >
            <div className="flex items-center justify-between">
              <span className="px-2 py-0.5 rounded bg-light-surface-container text-light-primary font-mono text-mono-sm">
                1. RETRIEVE
              </span>
              <span className="material-symbols-outlined text-light-primary" aria-hidden="true">
                manage_search
              </span>
            </div>
            <div>
              <h3 className="font-headline text-headline-sm text-light-on-surface">
                Penelusuran Kasus Mirip
              </h3>
              <p className="font-body text-body-sm text-light-on-surface-variant mt-1">
                Hitung Global Similarity berbobot Gini &amp; RF Proximity terhadap {totalCases} kasus.
              </p>
            </div>
            <span className="font-label text-label-sm text-light-primary inline-flex items-center gap-1">
              Buka Workbench{' '}
              <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                arrow_forward
              </span>
            </span>
          </Link>

          {/* 2. Reuse */}
          <Link
            to="/diagnosis#reuse"
            className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-md flex flex-col justify-between gap-gutter-sm transition-colors duration-state-change hover:border-light-primary hover:bg-light-surface-container-low focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
          >
            <div className="flex items-center justify-between">
              <span className="px-2 py-0.5 rounded bg-light-surface-container text-light-primary font-mono text-mono-sm">
                2. REUSE
              </span>
              <span className="material-symbols-outlined text-light-primary" aria-hidden="true">
                account_tree
              </span>
            </div>
            <div>
              <h3 className="font-headline text-headline-sm text-light-on-surface">
                Voting {nTrees} Pohon CART
              </h3>
              <p className="font-body text-body-sm text-light-on-surface-variant mt-1">
                Klasifikasi mayoritas &amp; inspeksi jalur keputusan Gini per daun.
              </p>
            </div>
            <span className="font-label text-label-sm text-light-primary inline-flex items-center gap-1">
              Lihat Pohon CART{' '}
              <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                arrow_forward
              </span>
            </span>
          </Link>

          {/* 3. Revise */}
          <Link
            to="/revise"
            className="h-full bg-light-surface-container-lowest border border-light-secondary rounded-lg p-gutter-md flex flex-col justify-between gap-gutter-sm transition-colors duration-state-change hover:bg-light-surface-container-low focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-secondary"
          >
            <div className="flex items-center justify-between">
              <span className="px-2 py-0.5 rounded bg-warning-container text-on-warning-container font-mono text-mono-sm">
                3. REVISE
              </span>
              <span className="px-2 py-0.5 rounded-full bg-light-secondary text-light-on-secondary font-mono text-mono-sm tabular-nums">
                {pendingReviseCount} Antrean
              </span>
            </div>
            <div>
              <h3 className="font-headline text-headline-sm text-light-on-surface">
                Validasi &amp; Koreksi Dokter
              </h3>
              <p className="font-body text-body-sm text-light-on-surface-variant mt-1">
                Tinjau hasil diagnosis otomatis, sunting atribut, atau override label.
              </p>
            </div>
            <span className="font-label text-label-sm text-light-secondary inline-flex items-center gap-1">
              Tinjau {pendingReviseCount} Kasus{' '}
              <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                arrow_forward
              </span>
            </span>
          </Link>

          {/* 4. Retain */}
          <Link
            to="/cases"
            className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-md flex flex-col justify-between gap-gutter-sm transition-colors duration-state-change hover:border-light-primary hover:bg-light-surface-container-low focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
          >
            <div className="flex items-center justify-between">
              <span className="px-2 py-0.5 rounded bg-light-surface-container text-light-primary font-mono text-mono-sm">
                4. RETAIN
              </span>
              <span className="material-symbols-outlined text-light-primary" aria-hidden="true">
                model_training
              </span>
            </div>
            <div>
              <h3 className="font-headline text-headline-sm text-light-on-surface">
                Simpan &amp; Latih Ulang RF
              </h3>
              <p className="font-body text-body-sm text-light-on-surface-variant mt-1">
                Tambahkan kasus tervalidasi ke Case Base &amp; perbarui bobot Random Forest.
              </p>
            </div>
            <span className="font-label text-label-sm text-light-primary inline-flex items-center gap-1">
              Jelajahi {totalCases} Kasus{' '}
              <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                arrow_forward
              </span>
            </span>
          </Link>
        </div>
      </section>

      {/* Asymmetric Telemetry: Split Eval KPIs + Gini Feature Importance */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
        {/* Left 5 Cols: Model & Dataset Metrics */}
        <div className="lg:col-span-5 flex flex-col gap-gutter-md">
          <h2 className="font-headline text-headline-sm text-light-on-surface">
            Performa Model &amp; Dataset (70/30 Split)
          </h2>

          {/* Hero Accuracy Card */}
          <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-lg flex flex-col gap-gutter-md">
            <div className="flex items-start justify-between gap-gutter-sm">
              <div>
                <span className="font-label text-label-md text-light-on-surface-variant">
                  Akurasi Uji (Test Split 30%)
                </span>
                <p className="font-display text-display-md text-light-primary tabular-nums mt-1">
                  {loadingMeta ? '—' : `${(splitEval?.test_accuracy ?? 0).toFixed(1)}%`}
                </p>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-success-container text-on-success-container font-mono text-mono-sm tabular-nums">
                OOB {oobAcc.toFixed(1)}%
              </span>
            </div>
            <div className="grid grid-cols-3 gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant">
              <div>
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  Precision
                </span>
                <p className="font-mono text-mono-md text-light-on-surface tabular-nums mt-0.5">
                  {loadingMeta ? '—' : `${(splitEval?.precision ?? 0).toFixed(1)}%`}
                </p>
              </div>
              <div>
                <span className="font-label text-label-sm text-light-on-surface-variant">Recall</span>
                <p className="font-mono text-mono-md text-light-on-surface tabular-nums mt-0.5">
                  {loadingMeta ? '—' : `${(splitEval?.recall ?? 0).toFixed(1)}%`}
                </p>
              </div>
              <div>
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  F1-Score
                </span>
                <p className="font-mono text-mono-md text-light-on-surface tabular-nums mt-0.5">
                  {loadingMeta ? '—' : `${(splitEval?.f1_score ?? 0).toFixed(1)}%`}
                </p>
              </div>
            </div>
          </article>

          {/* Dataset Split Breakdown */}
          <div className="grid grid-cols-2 gap-gutter-md">
            <article className="bg-light-surface-container-low border border-light-outline-variant rounded-lg p-gutter-md flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Total Case Base
              </span>
              <p className="font-headline text-headline-lg text-light-on-surface tabular-nums">
                {totalCases}
              </p>
              <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                {splitEval ? `${splitEval.train_count} Latih / ${splitEval.test_count} Uji` : '70/30 Split'}
              </span>
            </article>
            <article className="bg-light-surface-container-low border border-light-outline-variant rounded-lg p-gutter-md flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Akurasi Latih
              </span>
              <p className="font-headline text-headline-lg text-light-on-surface tabular-nums">
                {loadingMeta ? '—' : `${trainAcc.toFixed(1)}%`}
              </p>
              <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                {nTrees} Pohon • Depth 6
              </span>
            </article>
          </div>

          {/* Formula Note */}
          <div className="rounded-lg bg-light-surface-container p-gutter-md border border-light-outline-variant flex flex-col gap-1">
            <span className="font-label text-label-sm text-light-on-surface">
              Rumus Bobot Global Similarity
            </span>
            <p className="font-mono text-mono-sm text-light-on-surface-variant">
              Global Sim(X, Y) = Σ(wᵢ · sᵢ) / Σ(wᵢ) × 100%
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant mt-1">
              Bobot wᵢ diambil langsung dari Gini Feature Importance hasil pelatihan Random Forest
              saat ini.
            </p>
          </div>
        </div>

        {/* Right 7 Cols: 12 Gini Feature Importances */}
        <div className="lg:col-span-7 bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-lg flex flex-col gap-gutter-md">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-sm border-b border-light-outline-variant pb-gutter-sm">
            <div>
              <h2 className="font-headline text-headline-sm text-light-on-surface">
                Gini Feature Importance (12 Atribut Klinis)
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Diurutkan menurun berdasarkan kontribusi terhadap pemisahan pohon CART.
              </p>
            </div>
            <div
              className="inline-flex rounded bg-light-surface-container p-0.5 border border-light-outline-variant shrink-0"
              role="group"
              aria-label="Filter tipe fitur"
            >
              {(['all', 'Numerik', 'Ordinal'] as const).map((type) => {
                const active = filterType === type;
                return (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setFilterType(type)}
                    className={`px-2.5 py-1 rounded font-label text-label-sm border ${
                      active
                        ? 'bg-light-surface-container-lowest text-light-primary border-light-outline-variant'
                        : 'text-light-on-surface-variant border-transparent'
                    }`}
                  >
                    {type === 'all' ? 'Semua' : type}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col gap-gutter-sm" role="list" aria-label="Daftar bobot fitur Gini">
            {loadingMeta && sortedFeatures.length === 0 ? (
              <p className="font-body text-body-sm text-light-on-surface-variant py-4">
                Memuat bobot fitur Random Forest...
              </p>
            ) : (
              visibleFeatures.map((f, idx) => {
                const pctWidth = Math.round((f.weight / maxWeight) * 100);
                const isTop3 = idx < 3 && filterType === 'all';
                const barColor = isTop3 ? 'bg-light-primary' : 'bg-light-primary-container/70';
                return (
                  <div
                    key={f.key}
                    role="listitem"
                    className="grid grid-cols-12 items-center gap-gutter-sm py-1"
                  >
                    <div className="col-span-5 sm:col-span-4 flex flex-col min-w-0">
                      <span className="font-label text-label-md text-light-on-surface truncate">
                        {f.label}
                      </span>
                      <span className="font-mono text-mono-sm text-light-on-surface-variant">
                        {f.type}
                      </span>
                    </div>
                    <div className="col-span-5 sm:col-span-6">
                      <div className="w-full h-3 rounded-full bg-light-surface-container overflow-hidden">
                        <div
                          className={`h-full rounded-full ${barColor}`}
                          style={{ width: `${pctWidth}%` }}
                        />
                      </div>
                    </div>
                    <div className="col-span-2 text-right">
                      <span className="font-mono text-mono-md text-light-on-surface tabular-nums">
                        {f.weight.toFixed(1)}%
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </section>
    </main>
  );
}

