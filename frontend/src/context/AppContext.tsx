import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  fetchMe,
  fetchMeta,
  fetchReviseCases,
  login as apiLogin,
  logout as apiLogout,
  setUnauthorizedHandler,
} from '../api/client';
import type { AuthUser, MetaResponse } from '../types/cbr';

interface AppContextValue {
  user: AuthUser | null;
  authLoading: boolean;
  meta: MetaResponse | null;
  pendingReviseCount: number;
  loadingMeta: boolean;
  loginUser: (username: string, password: string) => Promise<void>;
  logoutUser: () => Promise<void>;
  refreshGlobalState: () => Promise<void>;
}

const AppContext = createContext<AppContextValue>({
  user: null,
  authLoading: true,
  meta: null,
  pendingReviseCount: 0,
  loadingMeta: true,
  loginUser: async () => {},
  logoutUser: async () => {},
  refreshGlobalState: async () => {},
});

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [meta, setMeta] = useState<MetaResponse | null>(null);
  const [pendingReviseCount, setPendingReviseCount] = useState(0);
  const [loadingMeta, setLoadingMeta] = useState(true);

  const refreshGlobalState = useCallback(async () => {
    try {
      const [metaData, reviseData] = await Promise.all([fetchMeta(), fetchReviseCases()]);
      setMeta(metaData);
      setPendingReviseCount(reviseData.items.filter((i) => i.status === 'Revise').length);
    } catch (err) {
      console.error('Failed to load global state:', err);
    } finally {
      setLoadingMeta(false);
    }
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      setUser(null);
      setMeta(null);
      setPendingReviseCount(0);
    });
    return () => setUnauthorizedHandler(null);
  }, []);

  useEffect(() => {
    let active = true;
    async function initAuth() {
      try {
        const res = await fetchMe();
        if (!active) return;
        setUser(res.user);
        await refreshGlobalState();
      } catch {
        if (!active) return;
        setUser(null);
        setLoadingMeta(false);
      } finally {
        if (active) setAuthLoading(false);
      }
    }
    void initAuth();
    return () => {
      active = false;
    };
  }, [refreshGlobalState]);

  const loginUser = useCallback(
    async (username: string, password: string) => {
      const res = await apiLogin(username, password);
      setUser(res.user);
      setLoadingMeta(true);
      await refreshGlobalState();
    },
    [refreshGlobalState],
  );

  const logoutUser = useCallback(async () => {
    try {
      await apiLogout();
    } finally {
      setUser(null);
      setMeta(null);
      setPendingReviseCount(0);
    }
  }, []);

  return (
    <AppContext.Provider
      value={{
        user,
        authLoading,
        meta,
        pendingReviseCount,
        loadingMeta,
        loginUser,
        logoutUser,
        refreshGlobalState,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useAppContext(): AppContextValue {
  return useContext(AppContext);
}
