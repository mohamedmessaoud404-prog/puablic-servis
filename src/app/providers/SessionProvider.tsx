import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { Area, Category, PlatformRules, Service, User } from '@/domain/types';
import { useApi, useDataVersion } from './ApiProvider';

type SessionContextValue = {
  user: User | null;
  demoUsers: User[];
  areas: Area[];
  services: Service[];
  categories: Category[];
  rules: PlatformRules | null;
  loading: boolean;
  login: (userId: string) => Promise<User>;
  logout: () => Promise<void>;
};

const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const api = useApi();
  const { dataVersion, bumpDataVersion } = useDataVersion();

  const [user, setUser] = useState<User | null>(null);
  const [demoUsers, setDemoUsers] = useState<User[]>([]);
  const [areas, setAreas] = useState<Area[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [rules, setRules] = useState<PlatformRules | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      api.me(),
      api.listDemoUsers(),
      api.getAreas(),
      api.getServices(),
      api.getCategories(),
      api.getRules(),
    ])
      .then(([meUser, demos, areaList, serviceList, catList, ruleObj]) => {
        if (cancelled) return;
        setUser(meUser);
        setDemoUsers(demos);
        setAreas(areaList);
        setServices(serviceList);
        setCategories(catList);
        setRules(ruleObj);
        setLoading(false);
      })
      .catch(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [api, dataVersion]);

  const login = useCallback(
    async (userId: string) => {
      const logged = await api.login(userId);
      setUser(logged);
      bumpDataVersion();
      return logged;
    },
    [api, bumpDataVersion]
  );

  const logout = useCallback(async () => {
    await api.logout();
    setUser(null);
    bumpDataVersion();
  }, [api, bumpDataVersion]);

  return (
    <SessionContext.Provider
      value={{
        user,
        demoUsers,
        areas,
        services,
        categories,
        rules,
        loading,
        login,
        logout,
      }}
    >
      {children}
    </SessionContext.Provider>
  );
}

export function useSession() {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error('useSession must be used within SessionProvider');
  return ctx;
}
