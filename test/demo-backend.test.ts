import { beforeEach, describe, expect, it } from 'vitest';
import { demoBackend } from '@/adapters/driven/demo/demo-backend';
import type { DeviceNotice } from '@/application/ports';
import { pendingAttempts, pendingReminders } from '@/domain/family/family';
import { MS_PER_MINUTE, startOfDay } from '@/domain/time/time';

function memoryStorage(): Storage {
  const data = new Map<string, string>();
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
  } as unknown as Storage;
}

let now = 0;
let notices: DeviceNotice[] = [];
let storage: Storage;
const open = () =>
  demoBackend(storage, { now: () => now }, { show: async (n) => void notices.push(n) }, 0);

beforeEach(() => {
  now = Date.parse('2026-12-01T19:31:00Z'); // 14:31 in Lima
  notices = [];
  storage = memoryStorage();
});

describe('entering', () => {
  it('accepts the invitation once and then the PIN', async () => {
    const b = open();
    const first = await b.account.redeemInvitation('41528736', '482915');
    expect(first.ok && first.value.pinCreated).toBe(false);
    await b.account.createPin('739152');
    await b.account.signOut();
    expect((await b.account.redeemInvitation('41528736', '482915')).ok).toBe(false);
    expect((await b.account.signIn('41528736', '739152')).ok).toBe(true);
  });
  it('locks after three wrong tries, for 5 minutes', async () => {
    const b = open();
    await b.account.redeemInvitation('41528736', '000000');
    await b.account.redeemInvitation('41528736', '000000');
    const third = await b.account.redeemInvitation('41528736', '000000');
    expect(third).toEqual({ ok: false, error: { kind: 'LOCKED', minutes: 5 } });
    expect((await b.account.redeemInvitation('41528736', '482915')).ok).toBe(false);
    now += 5 * MS_PER_MINUTE;
    expect((await b.account.redeemInvitation('41528736', '482915')).ok).toBe(true);
  });
  it('keeps the session after closing the app', async () => {
    await open().account.redeemInvitation('41528736', '482915');
    expect((await open().account.current())?.profile.firstName).toBe('Carlos');
  });
});

describe('the day', () => {
  const entered = async () => {
    const b = open();
    await b.account.redeemInvitation('41528736', '482915');
    return b;
  };
  it('reports an exit with a notice that has no photo and opens it', async () => {
    const b = await entered();
    b.controls.exit('sofia', 'FACE');
    const pickup = (await b.family.today()).students.find((s) => s.student.id === 'sofia')?.pickup;
    expect(notices.at(-1)?.url).toBe(`/salida/${pickup?.id ?? ''}`);
    await b.family.reportPickup(pickup?.id ?? '');
    const after = (await b.family.today()).students.find((s) => s.student.id === 'sofia')?.pickup;
    expect(after?.answer).toBe('NOT_RECOGNIZED');
  });
  it('keeps alerts until they are attended', async () => {
    const b = await entered();
    b.controls.attempt('sofia');
    b.controls.remind('sofia');
    const day = await b.family.today();
    expect(pendingAttempts(day)).toHaveLength(1);
    expect(pendingReminders(day)).toHaveLength(1);
    await b.family.markAttemptSeen(day.attempts[0]?.id ?? '');
    await b.family.answerReminder(day.reminders[0]?.id ?? '');
    const after = await b.family.today();
    expect(pendingAttempts(after)).toHaveLength(0);
    expect(pendingReminders(after)).toHaveLength(0);
  });
  it('never shows times that have not come yet', async () => {
    now = startOfDay(now) + 60 * MS_PER_MINUTE; // 01:00
    const b = await entered();
    for (const s of (await b.family.today()).students) {
      expect(s.enteredAt ?? 0).toBeLessThanOrEqual(now);
      expect(s.pickup?.at ?? 0).toBeLessThanOrEqual(now);
    }
  });
  it('starts a new day at midnight and keeps the account', async () => {
    const b = await entered();
    b.controls.attempt('sofia');
    now += 24 * 60 * MS_PER_MINUTE;
    expect((await b.family.today()).attempts).toHaveLength(0);
    expect(await b.account.current()).not.toBeNull();
  });
});

describe('the face', () => {
  it('goes to review, is approved, and is never written to the storage', async () => {
    const b = open();
    await b.account.redeemInvitation('41528736', '482915');
    await b.faces.submit({
      consent: { version: 1, acceptedAt: now, photoInNotices: false },
      engine: { name: 'human', version: '3.3.6' },
      parametersVersion: 1,
      poses: [],
      photos: { FRONT: 'data:image/jpeg;base64,SECRET' },
    });
    expect((await b.account.current())?.profile.face.status).toBe('IN_REVIEW');
    expect(storage.getItem('parents.demo')).not.toContain('SECRET');
    b.controls.resolveFace(true);
    expect((await b.account.current())?.profile.face.status).toBe('ACTIVE');
  });
});
