import { useState } from 'react';
import { OfflineError, SessionExpiredError } from '@/application/shared/errors';
import { useApp } from './app-context';

/** Runs one operation at a time and keeps its failure to show it. */
export function useAction() {
  const { app } = useApp();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function run(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (e) {
      // A 401 with the session still alive is a failure too; if it did end, the sign-in shows.
      if (e instanceof SessionExpiredError) await app.refresh();
      setError(
        e instanceof OfflineError
          ? 'No se pudo completar. Revisa tu internet y vuelve a intentarlo.'
          : 'No se pudo completar: algo falló en el servidor. Vuelve a intentarlo en unos minutos.',
      );
    } finally {
      setBusy(false);
    }
  }
  /** Forgets the failure: a dialog that closes must not open again with it. */
  const clear = () => setError(null);
  return { busy, error, run, clear };
}
