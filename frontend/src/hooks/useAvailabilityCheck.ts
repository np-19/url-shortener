import { useCallback, useRef, useState } from 'react';
import { useDebouncedCallback } from './useDebouncedCallback';

interface AvailabilityOptions {
  validate?: (value: string) => string | null;
  checkRemote: (value: string) => Promise<{ available: boolean; message?: string }>;
  takenMessage: string;
  errorMessage: string;
  delayMs?: number;
}

export function useAvailabilityCheck({
  validate,
  checkRemote,
  takenMessage,
  errorMessage,
  delayMs = 450,
}: AvailabilityOptions) {
  const [error, setError] = useState('');
  const [checking, setChecking] = useState(false);
  const [available, setAvailable] = useState<boolean | null>(null);
  const requestCounter = useRef(0);

  const checkNow = useCallback(
    async (raw: string): Promise<boolean> => {
      const normalized = raw.trim();
      if (!normalized) {
        setError('');
        setAvailable(null);
        setChecking(false);
        return true;
      }

      const formatError = validate?.(normalized) ?? null;
      if (formatError) {
        setError(formatError);
        setAvailable(false);
        setChecking(false);
        return false;
      }

      const requestId = ++requestCounter.current;
      setChecking(true);
      setAvailable(null);

      try {
        const result = await checkRemote(normalized);
        if (requestId !== requestCounter.current) return result.available;

        if (!result.available) {
          setError(result.message || takenMessage);
          setAvailable(false);
          return false;
        }

        setError('');
        setAvailable(true);
        return true;
      } catch {
        if (requestId === requestCounter.current) {
          setError(errorMessage);
          setAvailable(false);
        }
        return false;
      } finally {
        if (requestId === requestCounter.current) {
          setChecking(false);
        }
      }
    },
    [checkRemote, errorMessage, takenMessage, validate]
  );

  const { debounced, cancel } = useDebouncedCallback((val: string) => {
    void checkNow(val);
  }, delayMs);

  const reset = useCallback(() => {
    cancel();
    setError('');
    setChecking(false);
    setAvailable(null);
  }, [cancel]);

  return {
    error,
    checking,
    available,
    scheduleCheck: (val: string) => {
      setError('');
      setAvailable(null);
      debounced(val);
    },
    flushCheck: (val: string) => {
      cancel();
      return checkNow(val);
    },
    reset,
  };
}
