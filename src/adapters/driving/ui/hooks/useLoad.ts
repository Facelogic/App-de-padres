import { useCallback, useEffect, useRef, useState } from 'react';
import { SessionExpiredError } from '@/application/shared/errors';
import { useApp } from './app-context';

/**
 * What a screen reads from the server, loaded when it opens, when something changes and when
 * the app comes back to the front. `load` must keep its identity between renders (useCallback,
 * or a module function): with another one, what the previous one read is no longer shown (it is
 * another student's), and only the last request's answer counts, whatever order they arrive in.
 */
export function useLoad<T>(load: () => Promise<T>) {
  const { app } = useApp();
  const [state, setState] = useState<{
    readonly load: () => Promise<T>;
    readonly data: T | undefined;
    readonly failed: boolean;
  }>({ load, data: undefined, failed: false });
  const turn = useRef(0);

  const reload = useCallback(async () => {
    const mine = ++turn.current;
    try {
      const data = await load();
      if (mine === turn.current) setState({ load, data, failed: false });
    } catch (e) {
      // A 401 with the session still alive (an endpoint closed to families) is a failure too:
      // if the session did end, the app goes to the sign-in and this screen leaves.
      if (e instanceof SessionExpiredError) await app.refresh();
      if (mine !== turn.current) return;
      // What this same source read before stays on the screen.
      setState((s) => ({ load, data: s.load === load ? s.data : undefined, failed: true }));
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

  const current = state.load === load;
  return {
    data: current ? state.data : undefined,
    failed: current && state.failed,
    reload,
  };
}
