import React, { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { useAppContext } from '../context/AppContext';

const PAGE_TITLES: Record<string, string> = {
  '/': 'Overview',
  '/diagnosis': 'Workbench Diagnosis (Retrieve & Reuse)',
  '/revise': 'Antrean Revise & Retain',
  '/cases': 'Arsip Case Base',
};

export function AppLayout({ children }: { children: React.ReactNode }) {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const { meta, pendingReviseCount, user, logoutUser } = useAppContext();
  const location = useLocation();

  const initials = (user?.name ?? 'DR')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('') || 'DR';

  const breadcrumb = PAGE_TITLES[location.pathname] ?? 'Overview';

  useEffect(() => {
    setMobileNavOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape' && mobileNavOpen) {
        setMobileNavOpen(false);
      }
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [mobileNavOpen]);

  const totalCases = meta?.total_cases ?? 573;
  const nTrees = meta?.n_trees ?? 15;
  const oobAcc = meta?.oob_accuracy ?? 93.4;

  const navItems = [
    { to: '/', label: 'Overview', icon: 'dashboard', title: 'Overview', end: true },
    { to: '/diagnosis', label: 'Diagnosis', icon: 'stethoscope', title: 'Diagnosis Workbench' },
    {
      to: '/revise',
      label: 'Revise Queue',
      icon: 'fact_check',
      title: `Revise Queue (${pendingReviseCount} Pending)`,
      badge: pendingReviseCount,
    },
    { to: '/cases', label: 'Case Base', icon: 'database', title: 'Case Base Archive' },
  ];

  return (
    <>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:px-4 focus:py-2 focus:rounded focus:bg-light-primary focus:text-light-on-primary font-label text-label-md"
      >
        Lewati ke konten utama
      </a>

      <div className="min-h-screen flex flex-col lg:flex-row bg-light-surface">
        {/* Mobile Drawer Backdrop */}
        {mobileNavOpen && (
          <div
            onClick={() => setMobileNavOpen(false)}
            className="fixed inset-0 z-40 bg-light-scrim/40 lg:hidden"
            aria-hidden="true"
          />
        )}

        {/* Compact Icon Rail (Desktop) / Drawer (Mobile) */}
        <aside
          aria-label="Navigasi Utama"
          className={`fixed inset-y-0 left-0 z-50 w-64 lg:w-16 lg:sticky lg:top-0 lg:h-screen bg-light-surface-container-low border-r border-light-outline-variant flex flex-col justify-between transform transition-transform duration-220 ease-surface-enter ${
            mobileNavOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
          }`}
        >
          <div className="flex flex-col items-stretch lg:items-center py-4 gap-gutter-lg">
            {/* Brand Mark */}
            <div className="px-4 lg:px-0 flex items-center justify-between lg:justify-center">
              <Link
                to="/"
                className="flex items-center gap-gutter-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary rounded"
                aria-label="PneuCBR Beranda"
              >
                <div className="w-10 h-10 rounded-lg bg-light-primary text-light-on-primary flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-headline-sm" aria-hidden="true">
                    pulmonology
                  </span>
                </div>
                <span className="font-headline text-headline-sm text-light-on-surface lg:hidden">
                  PneuCBR
                </span>
              </Link>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                aria-label="Tutup menu navigasi"
                className="lg:hidden w-9 h-9 rounded flex items-center justify-center text-light-on-surface-variant hover:bg-light-surface-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
              >
                <span className="material-symbols-outlined" aria-hidden="true">
                  close
                </span>
              </button>
            </div>

            {/* Primary Navigation */}
            <nav className="flex flex-col gap-gutter-xs px-3 lg:px-2 w-full">
              {navItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  title={item.title}
                  className={({ isActive }) =>
                    `relative group flex items-center lg:justify-center gap-3 px-3 lg:px-0 py-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary ${
                      isActive
                        ? 'bg-light-primary text-light-on-primary focus-visible:ring-offset-2'
                        : 'text-light-on-surface-variant hover-surface'
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      <span
                        className="material-symbols-outlined text-body-lg"
                        style={isActive ? { fontVariationSettings: "'FILL' 1" } : undefined}
                        aria-hidden="true"
                      >
                        {item.icon}
                      </span>
                      <span className="font-label text-label-md lg:hidden">{item.label}</span>
                      {typeof item.badge === 'number' && item.badge > 0 && (
                        <span className="lg:absolute lg:top-1 lg:right-1 ml-auto px-1.5 py-0.5 rounded-full bg-light-secondary text-light-on-secondary font-mono text-mono-sm leading-none tabular-nums">
                          {item.badge}
                        </span>
                      )}
                    </>
                  )}
                </NavLink>
              ))}
            </nav>
          </div>

          <div className="px-4 lg:px-0 py-4 border-t border-light-outline-variant flex flex-col items-stretch lg:items-center gap-2">
            <div className="flex items-center lg:justify-center gap-3">
              <div
                className="w-8 h-8 rounded-full bg-light-surface-variant text-light-on-surface-variant flex items-center justify-center font-label text-label-sm shrink-0"
                title={`${user?.name ?? 'Klinisi'} (${user?.role ?? 'Poli Paru'})`}
                aria-hidden="true"
              >
                {initials}
              </div>
              <div className="lg:hidden min-w-0">
                <p className="font-label text-label-sm text-light-on-surface truncate">
                  {user?.name ?? 'Klinisi'}
                </p>
                <p className="font-body text-body-sm text-light-on-surface-variant truncate">
                  {user?.role ?? 'Poli Paru'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void logoutUser()}
              title="Keluar"
              aria-label="Keluar dari sistem"
              className="flex items-center lg:justify-center gap-2 px-3 lg:px-0 py-2 rounded-lg text-light-on-surface-variant hover:bg-light-error-container hover:text-light-on-error-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-error"
            >
              <span className="material-symbols-outlined text-body-lg" aria-hidden="true">
                logout
              </span>
              <span className="font-label text-label-md lg:hidden">Keluar</span>
            </button>
          </div>
        </aside>

        {/* Main Workspace Column */}
        <div className="flex-1 min-w-0 flex flex-col">
          {/* Sticky Subheader */}
          <header className="sticky top-0 z-30 h-14 bg-light-surface-container-lowest border-b border-light-outline-variant px-gutter-md lg:px-gutter-lg flex items-center justify-between gap-gutter-md">
            <div className="flex items-center gap-gutter-sm min-w-0">
              <button
                type="button"
                onClick={() => setMobileNavOpen(true)}
                aria-label="Buka menu navigasi"
                className="lg:hidden w-9 h-9 rounded flex items-center justify-center text-light-on-surface-variant hover:bg-light-surface-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
              >
                <span className="material-symbols-outlined" aria-hidden="true">
                  menu
                </span>
              </button>
              <div className="flex items-center gap-gutter-sm min-w-0">
                <span className="font-headline text-headline-sm text-light-on-surface truncate">
                  PneuCBR
                </span>
                <span className="hidden sm:inline-block text-light-outline-variant" aria-hidden="true">
                  /
                </span>
                <span className="hidden sm:inline-block font-body text-body-md text-light-on-surface-variant truncate">
                  {breadcrumb}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-gutter-sm shrink-0">
              <div className="hidden md:flex items-center gap-gutter-xs px-2.5 py-1 rounded-full bg-light-surface-container-low border border-light-outline-variant">
                <span className="w-2 h-2 rounded-full bg-success" aria-hidden="true" />
                <span className="font-mono text-mono-sm text-light-on-surface tabular-nums">
                  {totalCases} Kasus • {nTrees} Pohon • OOB {oobAcc.toFixed(1)}%
                </span>
              </div>
              <Link
                to="/revise"
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-warning-container text-on-warning-container font-label text-label-sm hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-secondary"
              >
                <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                  pending_actions
                </span>
                <span className="tabular-nums">{pendingReviseCount} Pending Revise</span>
              </Link>
            </div>
          </header>

          {children}
        </div>
      </div>
    </>
  );
}
