import { useCallback, useEffect, useState } from 'react';
import { SessionExpiredError } from '@/application/shared/errors';
import { useApp } from './app-context';

/**
 * What a screen reads from the server, loaded when it opens, when something changes and when
 * the app comes back to the front. `load` must keep its identity between renders (useCallback,
 * or a module function).
 */
export function useLoad<T>(load: () => Promise<T>) {
  const { app } = useApp();
  const [data, setData] = useState<T | undefined>(undefined);
  const [failed, setFailed] = useState(false);

  const reload = useCallback(async () => {
    try {
      setData(await load());
      setFailed(false);
    } catch (e) {
      // A 401 with the session still alive (an endpoint closed to families) is a failure too:
      // if the session did end, the app goes to the sign-in and this screen leaves.
      if (e instanceof SessionExpiredError) await app.refresh();
      setFailed(true);
    }
  }, [app, load]);

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible') void reload();
    };
    const first = setTimeout(() => void reload());
    // Something changed (a notice, a message read on another screen).
    const stop = app.ports.family.subscribe(() => void reload());
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearTimeout(first);
      stop();
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [app, reload]);

  return { data, failed, reload };
}
