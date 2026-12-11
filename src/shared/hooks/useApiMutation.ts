import { useCallback, useState } from 'react';
import type { DashboardApi } from '@/data/api';
import { useApi, useDataVersion, useToast } from '@/app/providers/ApiProvider';

export function useApiMutation<I, O>(
  fn: (api: DashboardApi, input: I) => Promise<O>
) {
  const api = useApi();
  const { bumpDataVersion } = useDataVersion();
  const pushToast = useToast();
  const [state, setState] = useState<{ loading: boolean; error?: Error }>({
    loading: false,
  });

  const mutate = useCallback(
    async (input: I) => {
      setState({ loading: true, error: undefined });
      try {
        const out = await fn(api, input);
        setState({ loading: false });
        bumpDataVersion();
        return out;
      } catch (err) {
        const error = err as Error;
        setState({ loading: false, error });
        pushToast(error.message, 'error');
        throw error;
      }
    },
    [api, fn, bumpDataVersion, pushToast]
  );

  return { mutate, ...state };
}
