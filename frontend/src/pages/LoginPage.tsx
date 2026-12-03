import React, { useState } from 'react';
import { useAppContext } from '../context/AppContext';

export function LoginPage() {
  const { loginUser } = useAppContext();
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);
    try {
      await loginUser(username.trim(), password);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal masuk ke sistem.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-light-surface flex flex-col items-center justify-center p-gutter-md">
      <div className="w-full max-w-md bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-lg flex flex-col gap-gutter-md shadow-sm">
        <div className="flex items-center gap-gutter-sm border-b border-light-outline-variant pb-gutter-md">
          <div className="w-11 h-11 rounded-lg bg-light-primary text-light-on-primary flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
              pulmonology
            </span>
          </div>
          <div>
            <h1 className="font-headline text-headline-md text-light-on-surface">PneuCBR</h1>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Sistem Pendukung Keputusan Klinis Pneumonia
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md">
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-md text-light-on-surface">Username Klinisi</span>
            <input
              type="text"
              required
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="font-label text-label-md text-light-on-surface">Kata Sandi</span>
            <input
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Masukkan kata sandi"
              className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
            />
          </label>

          {errorMsg && (
            <div
              role="alert"
              className="rounded border border-light-error/30 bg-light-error-container text-light-on-error-container px-3 py-2 font-body text-body-sm"
            >
              {errorMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-2.5 rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2"
          >
            <span className="material-symbols-outlined text-body-lg" aria-hidden="true">
              login
            </span>
            <span>{submitting ? 'Memverifikasi...' : 'Masuk ke Workbench'}</span>
          </button>
        </form>
      </div>
    </div>
  );
}

