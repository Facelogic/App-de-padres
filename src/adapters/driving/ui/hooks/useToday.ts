import { useCallback, useEffect, useState } from 'react';
import { SessionExpiredError } from '@/application/shared/errors';
import type { FamilyDay } from '@/domain/family/family';
import { useApp } from './app-context';

/** The family's day, kept up to date: on notices, and when the app comes back to the front. */
export function useToday() {
  const { app } = useApp();
  const [day, setDay] = useState<FamilyDay | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    try {
      setDay(await app.ports.family.today());
      setFailed(false);
    } catch (e) {
      if (e instanceof SessionExpiredError) await app.refresh();
      else setFailed(true);
    }
  }, [app]);

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible') void load();
    };
    const first = setTimeout(() => void load());
    const stop = app.ports.family.subscribe(() => {
      void load();
    });
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearTimeout(first);
      stop();
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [app, load]);

  return { day, failed, reload: load };
}
