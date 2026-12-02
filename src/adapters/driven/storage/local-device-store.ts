import type { DeviceStore } from '@/application/ports';
import { NO_DEVICE_PROGRESS, type DeviceProgress } from '@/domain/onboarding/onboarding';
import { jsonSlot } from './json-slot';

interface Device {
  readonly lastDni: string | null;
  readonly browserAccepted: boolean;
  readonly progress: Readonly<Record<string, DeviceProgress>>;
}

export function localDeviceStore(storage: Storage): DeviceStore {
  const slot = jsonSlot<Device>(storage, 'parents.device', () => ({
    lastDni: null,
    browserAccepted: false,
    progress: {},
  }));
  const update = (change: Partial<Device>) => slot.write({ ...slot.read(), ...change });
  return {
    lastDni: () => slot.read().lastDni,
    rememberDni: (lastDni) => update({ lastDni }),
    progress: (id) => ({ ...NO_DEVICE_PROGRESS, ...slot.read().progress[id] }),
    saveProgress: (id, p) => update({ progress: { ...slot.read().progress, [id]: p } }),
    browserAccepted: () => slot.read().browserAccepted,
    acceptBrowser: () => update({ browserAccepted: true }),
  };
}
