import type { DeviceStore } from '@/application/ports';
import { NO_DEVICE_PROGRESS, type DeviceProgress } from '@/domain/onboarding/onboarding';
import { jsonSlot } from './json-slot';

/** Optional fields: data saved by an older version may lack them. */
interface Device {
  readonly lastEmail?: string | null;
  readonly progress?: Readonly<Record<string, DeviceProgress>>;
}

export function localDeviceStore(storage: Storage): DeviceStore {
  const slot = jsonSlot<Device>(storage, 'parents.device', () => ({
    lastEmail: null,
    progress: {},
  }));
  const update = (change: Partial<Device>) => slot.write({ ...slot.read(), ...change });
  return {
    lastEmail: () => slot.read().lastEmail ?? null,
    rememberEmail: (lastEmail) => update({ lastEmail }),
    progress: (id) => ({ ...NO_DEVICE_PROGRESS, ...(slot.read().progress ?? {})[id] }),
    saveProgress: (id, p) => update({ progress: { ...slot.read().progress, [id]: p } }),
  };
}
