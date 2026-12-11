import React, { createContext, useCallback, useContext } from 'react';
import { useApi, useDataVersion } from './ApiProvider';

type ClockContextValue = {
  nowIso: () => string;
};

const ClockContext = createContext<ClockContextValue | null>(null);

export function ClockProvider({ children }: { children: React.ReactNode }) {
  const api = useApi();
  const { dataVersion } = useDataVersion();

  const nowIso = useCallback(() => {
    void dataVersion;
    return api.dev.getNow();
  }, [api, dataVersion]);

  return <ClockContext.Provider value={{ nowIso }}>{children}</ClockContext.Provider>;
}

export function useMockClock() {
  const ctx = useContext(ClockContext);
  if (!ctx) throw new Error('useMockClock must be used within ClockProvider');
  return ctx;
}
