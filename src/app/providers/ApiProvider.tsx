import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { X } from 'lucide-react';
import type { DashboardApi } from '@/data/api';
import { createMockApi } from '@/data/mock/mockApi';

type ToastKind = 'success' | 'error' | 'info';
type ToastItem = { id: string; message: string; kind: ToastKind };

type ApiContextValue = {
  api: DashboardApi;
  dataVersion: number;
  bumpDataVersion: () => void;
  pushToast: (message: string, kind?: ToastKind) => void;
};

const ApiContext = createContext<ApiContextValue | null>(null);

export function ApiProvider({ children }: { children: React.ReactNode }) {
  const api = useMemo(() => createMockApi(), []);
  const [dataVersion, setDataVersion] = useState(0);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const bumpDataVersion = useCallback(() => {
    setDataVersion((v) => v + 1);
  }, []);

  const pushToast = useCallback((message: string, kind: ToastKind = 'info') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { id, message, kind }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3800);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const value = useMemo(
    () => ({ api, dataVersion, bumpDataVersion, pushToast }),
    [api, dataVersion, bumpDataVersion, pushToast]
  );

  return (
    <ApiContext.Provider value={value}>
      {children}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          className="fixed top-4 end-4 z-[9999] flex flex-col gap-2 max-w-sm pointer-events-none"
        >
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className={`pointer-events-auto flex items-center justify-between gap-3 rounded-lg border px-4 py-3 text-sm font-medium shadow-md transition-all ${
                toast.kind === 'error'
                  ? 'border-red-200 bg-red-50 text-red-900'
                  : toast.kind === 'success'
                  ? 'border-emerald-200 bg-[#0F2A22] text-white'
                  : 'border-[#E2DDD1] bg-white text-[#111C18]'
              }`}
            >
              <span>{toast.message}</span>
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                className="opacity-70 hover:opacity-100 shrink-0"
                aria-label="Dismiss"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </ApiContext.Provider>
  );
}

export function useApi(): DashboardApi {
  const ctx = useContext(ApiContext);
  if (!ctx) throw new Error('useApi must be used within ApiProvider');
  return ctx.api;
}

export function useDataVersion() {
  const ctx = useContext(ApiContext);
  if (!ctx) throw new Error('useDataVersion must be used within ApiProvider');
  return { dataVersion: ctx.dataVersion, bumpDataVersion: ctx.bumpDataVersion };
}

export function useToast() {
  const ctx = useContext(ApiContext);
  if (!ctx) throw new Error('useToast must be used within ApiProvider');
  return ctx.pushToast;
}
