import { useState, useEffect, useRef, useCallback } from 'react';

/**
 * usePolling — calls `fetchFn` immediately and then every `intervalMs` ms.
 * Automatically clears the interval on unmount.
 * Returns { data, error, loading, refresh }.
 */
export function usePolling(fetchFn, intervalMs = 10_000) {
  const [data,    setData]    = useState(null);
  const [error,   setError]   = useState(null);
  const [loading, setLoading] = useState(true);
  const intervalRef = useRef(null);
  const mountedRef  = useRef(true);

  const refresh = useCallback(async () => {
    try {
      const result = await fetchFn();
      if (mountedRef.current) {
        setData(result);
        setError(null);
      }
    } catch (err) {
      if (mountedRef.current) setError(err.message);
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  }, [fetchFn]);

  useEffect(() => {
    mountedRef.current = true;
    refresh();
    intervalRef.current = setInterval(refresh, intervalMs);
    return () => {
      mountedRef.current = false;
      clearInterval(intervalRef.current);
    };
  }, [refresh, intervalMs]);

  return { data, error, loading, refresh };
}
