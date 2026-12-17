import { useCallback, useEffect, useState } from 'react';

type Dep = string | number | boolean | null | undefined;

interface AsyncState<T> {
  data: T | null;
  loading: boolean;
  error: string | null;
  refreshing: boolean;
  refresh: () => void;
}

interface StoredResult<T> {
  data: T | null;
  error: string | null;
  key: string;
}

const REFRESH_MIN_MS = 320;

export function useAsyncData<T>(loader: () => Promise<T>, deps: readonly Dep[]): AsyncState<T> {
  const depKey = JSON.stringify(deps);
  const [result, setResult] = useState<StoredResult<T>>({ data: null, error: null, key: '' });
  const [refreshTick, setRefreshTick] = useState(0);
  const [refreshing, setRefreshing] = useState(false);

  const refresh = useCallback(() => {
    setRefreshing(true);
    setRefreshTick((value) => value + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const wait = refreshTick > 0 ? new Promise((resolve) => window.setTimeout(resolve, REFRESH_MIN_MS)) : Promise.resolve();
    Promise.all([loader(), wait])
      .then(([data]) => {
        if (!cancelled) {
          setResult({ data, error: null, key: depKey });
          setRefreshing(false);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setResult({
            data: null,
            error: err instanceof Error ? err.message : 'Không tải được dữ liệu',
            key: depKey,
          });
          setRefreshing(false);
        }
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [depKey, refreshTick]);

  const current = result.key === depKey;
  return {
    data: result.data,
    loading: !current,
    error: current ? result.error : null,
    refreshing,
    refresh,
  };
}
