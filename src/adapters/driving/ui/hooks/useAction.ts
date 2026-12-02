import { useState } from 'react';

/** Runs one operation at a time and keeps its failure to show it. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function run(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch {
      setError('No se pudo completar. Revisa tu internet y vuelve a intentarlo.');
    } finally {
      setBusy(false);
    }
  }
  return { busy, error, run };
}
