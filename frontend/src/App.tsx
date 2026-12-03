import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppLayout } from './components/AppLayout';
import { AppProvider, useAppContext } from './context/AppContext';
import { CasesPage } from './pages/CasesPage';
import { DiagnosisPage } from './pages/DiagnosisPage';
import { LoginPage } from './pages/LoginPage';
import { OverviewPage } from './pages/OverviewPage';
import { RevisePage } from './pages/RevisePage';

function AuthenticatedApp() {
  const { user, authLoading } = useAppContext();

  if (authLoading) {
    return (
      <div className="min-h-screen bg-light-surface flex items-center justify-center font-body text-body-md text-light-on-surface-variant">
        Memeriksa sesi klinis...
      </div>
    );
  }

  if (!user) {
    return <LoginPage />;
  }

  return (
    <AppLayout>
      <Routes>
        <Route path="/" element={<OverviewPage />} />
        <Route path="/diagnosis" element={<DiagnosisPage />} />
        <Route path="/revise" element={<RevisePage />} />
        <Route path="/cases" element={<CasesPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AppLayout>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <AppProvider>
        <AuthenticatedApp />
      </AppProvider>
    </BrowserRouter>
  );
}

export default App;
