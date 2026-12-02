import { useCallback, useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { api } from './lib/api';
import type { MetaResponse, ReviseItem } from './types/cbr';
import { Layout } from './components/Layout';
import { OverviewPage } from './pages/OverviewPage';
import { DiagnosisPage } from './pages/DiagnosisPage';
import { RevisePage } from './pages/RevisePage';
import { CasesPage } from './pages/CasesPage';

export function App() {
  const [meta, setMeta] = useState<MetaResponse | null>(null);
  const [reviseItems, setReviseItems] = useState<ReviseItem[]>([]);
  const [loading, setLoading] = useState(true);

  const refreshGlobal = useCallback(async () => {
    try {
      const [metaRes, revRes] = await Promise.all([api.getMeta(), api.listRevise()]);
      setMeta(metaRes);
      setReviseItems(revRes.items);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshGlobal();
  }, [refreshGlobal]);

  const pendingRevise = reviseItems.filter((x) => x.status !== 'Retained').length;

  return (
    <BrowserRouter>
      <Routes>
        <Route
          element={
            <Layout
              totalCases={meta?.total_cases ?? null}
              pendingRevise={meta ? pendingRevise : null}
            />
          }
        >
          <Route
            path="/"
            element={<OverviewPage meta={meta} reviseItems={reviseItems} loading={loading} />}
          />
          <Route path="/diagnosis" element={<DiagnosisPage onDataChanged={refreshGlobal} />} />
          <Route
            path="/revise"
            element={
              <RevisePage items={reviseItems} loading={loading} onDataChanged={refreshGlobal} />
            }
          />
          <Route path="/cases" element={<CasesPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;
