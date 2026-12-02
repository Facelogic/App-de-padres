import { createContext, useContext, useSyncExternalStore, type ReactNode } from 'react';
import type { ParentsApp } from '@/application/parents-app';
import type { SessionInfo } from '@/application/ports';
import type { DemoControls } from '@/adapters/driven/demo/demo-backend';

interface AppContextValue {
  readonly app: ParentsApp;
  readonly demo: DemoControls | null;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ value, children }: { value: AppContextValue; children: ReactNode }) {
  return <AppContext value={value}>{children}</AppContext>;
}

export function useApp(): AppContextValue {
  const value = useContext(AppContext);
  if (!value) throw new Error('useApp is only available inside <AppProvider>.');
  return value;
}

export function useAppState() {
  const { app } = useApp();
  return useSyncExternalStore(app.subscribe, app.getState);
}

/** The session of the screens that only exist with one. */
export function useSession(): SessionInfo {
  const { session } = useAppState();
  if (!session) throw new Error('This screen needs a session.');
  return session;
}
