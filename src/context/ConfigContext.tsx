import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from '../services/api';
import type { AppConfig } from '../types';

type Ctx = {
  config: AppConfig | null;
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  save: (next: Partial<AppConfig>) => Promise<AppConfig>;
  isConfigured: boolean;
};

const ConfigContext = createContext<Ctx | undefined>(undefined);

export function ConfigProvider({ children }: { children: React.ReactNode }) {
  const [config, setConfig] = useState<AppConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const cfg = await api.getConfig();
      setConfig(cfg);
    } catch (e: any) {
      setError(e.message || 'Failed to load config');
    } finally {
      setLoading(false);
    }
  }, []);

  const save = useCallback(async (next: Partial<AppConfig>) => {
    const cfg = await api.saveConfig(next);
    setConfig(cfg);
    return cfg;
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  const isConfigured = Boolean(
    config?.gcp?.projectId && config?.looker?.baseUrl && config?.looker?.clientId
  );

  const value = useMemo<Ctx>(() => ({ config, loading, error, refresh, save, isConfigured }),
    [config, loading, error, refresh, save, isConfigured]);

  return <ConfigContext.Provider value={value}>{children}</ConfigContext.Provider>;
}

export function useConfig() {
  const ctx = useContext(ConfigContext);
  if (!ctx) throw new Error('useConfig must be used within ConfigProvider');
  return ctx;
}
