import { useCallback } from 'react';
import { useApp } from './app-context';
import { useLoad } from './useLoad';

/** The family's day, kept up to date: on notices, and when the app comes back to the front. */
export function useToday() {
  const { family } = useApp().app.ports;
  const { data, failed, reload } = useLoad(useCallback(() => family.today(), [family]));
  return { day: data ?? null, failed, reload };
}
