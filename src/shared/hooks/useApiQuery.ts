import { useEffect, useState } from 'react';
import type { DashboardApi } from '@/data/api';
import { useApi, useDataVersion } from '@/app/providers/ApiProvider';

export function useApiQuery<T>(
  key: string,
  fn: (api: DashboardApi) => Promise<T>,
  enabled = true
) {
  const api = useApi();
  const { dataVersion, bumpDataVersion } = useDataVersion();
  const [state, setState] = useState<{
    data?: T;
    loading: boolean;
    error?: Error;
  }>({ loading: enabled });

  useEffect(() => {
    if (!enabled) {
      setState({ loading: false });
      return;
    }
    let cancelled = false;
    setState((prev) => ({ ...prev, loading: true, error: undefined }));
    fn(api)
      .then((data) => {
        if (!cancelled) setState({ data, loading: false });
      })
      .catch((error) => {
        if (!cancelled) setState({ loading: false, error: error as Error });
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [api, key, dataVersion, enabled]);

  return {
    ...state,
    refetch: bumpDataVersion,
  };
}
