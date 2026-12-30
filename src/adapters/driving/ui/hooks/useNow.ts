import { useEffect, useState } from 'react';
import { useApp } from './app-context';

/** The time, refreshed every 15 seconds, for what changes on screen when an hour passes. */
export function useNow() {
  const { clock } = useApp().app.ports;
  const [now, setNow] = useState(() => clock.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(clock.now()), 15_000);
    return () => clearInterval(timer);
  }, [clock]);
  return now;
}
