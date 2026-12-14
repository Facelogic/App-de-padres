import { createContext, useContext, useSyncExternalStore, type ReactNode } from 'react';
import type { DemoControls } from '@/adapters/driven/demo/demo-backend';
import type { ParentsApp } from '@/application/parents-app';
import type { Profile } from '@/domain/family/family';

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

/** The profile of the screens that only exist with a session. */
export function useProfile(): Profile {
  const { profile } = useAppState();
  if (!profile) throw new Error('This screen needs a session.');
  return profile;
}
