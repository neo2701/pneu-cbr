import React from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { Activity, ClipboardCheck, Database, LayoutDashboard, Stethoscope } from 'lucide-react';
import { Toaster } from 'sonner';

interface LayoutProps {
  totalCases: number | null;
  pendingRevise: number | null;
}

export const Layout: React.FC<LayoutProps> = ({ totalCases, pendingRevise }) => {
  const navItems = [
    { to: '/', label: 'Overview', icon: LayoutDashboard, end: true },
    { to: '/diagnosis', label: 'Diagnosis', icon: Stethoscope },
    {
      to: '/revise',
      label: 'Revise',
      icon: ClipboardCheck,
      badge: pendingRevise,
      badgeHighlight: (pendingRevise ?? 0) > 0,
    },
    { to: '/cases', label: 'Basis Kasus', icon: Database, badge: totalCases },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex h-15 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <NavLink to="/" className="flex items-center gap-2.5 font-semibold tracking-tight text-slate-900">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-700 text-white shadow-xs">
              <Activity className="h-4.5 w-4.5" />
            </span>
            <div className="flex flex-col leading-none">
              <span className="text-sm font-bold">CBR Pneumonia</span>
              <span className="text-[11px] font-medium text-slate-500">Random Forest · 4R Clinical</span>
            </div>
          </NavLink>

          <nav className="flex items-center gap-1 overflow-x-auto">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    [
                      'btn-tactile inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium whitespace-nowrap',
                      isActive
                        ? 'bg-teal-50 text-teal-800 ring-1 ring-inset ring-teal-700/15'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
                    ].join(' ')
                  }
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                  {item.badge !== undefined && item.badge !== null && (
                    <span
                      className={[
                        'tabular-nums rounded-full px-1.5 py-0.5 text-[11px] font-semibold leading-none',
                        item.badgeHighlight
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-slate-200/70 text-slate-700',
                      ].join(' ')}
                    >
                      {item.badge}
                    </span>
                  )}
                </NavLink>
              );
            })}
          </nav>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        <Outlet />
      </main>

      <Toaster position="bottom-right" richColors closeButton />
    </div>
  );
};

