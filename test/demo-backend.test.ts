import { beforeEach, describe, expect, it } from 'vitest';
import { demoBackend } from '@/adapters/driven/demo/demo-backend';
import type { DeviceNotice, Invitation } from '@/application/ports';
import { pendingAttempts, pendingReminders } from '@/domain/family/family';
import { MS_PER_MINUTE, startOfDay } from '@/domain/time/time';
import { memoryStorage } from './helpers';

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

async function register(b = open(), password = 'unaClaveSegura') {
  const invitation = await b.account.validateInvitation('41528736', 'k7m2-qx9p');
  if (!invitation.ok) throw new Error('invitation refused');
  await b.account.createAccount(invitation.value, password);
  return { b, invitation: invitation.value };
}

describe('entering', () => {
  it('shows who the invitation is for, creates the account once, then signs in', async () => {
    const { b, invitation } = await register();
    expect(invitation.email).toBe('carlos.rojas@correo.com');
    expect(await b.account.validateInvitation('41528736', 'K7M2QX9P')).toEqual({
      ok: false,
      error: 'EXPIRED',
    });
    const signed = await b.account.signIn('carlos.rojas@correo.com', 'unaClaveSegura');
    expect(signed.ok && signed.value.firstName).toBe('Carlos');
  });
  it('recovers the password with the last link, once, within the hour', async () => {
    const { b } = await register();
    expect(await b.account.forgotPassword('nadie@correo.com')).toEqual({ ok: true, value: null });
    expect(b.controls.resetLink()).toBeNull();
    await b.account.forgotPassword('carlos.rojas@correo.com');
    const first = b.controls.resetLink()?.split('token=')[1] ?? '';
    await b.account.forgotPassword('Carlos.Rojas@correo.com ');
    const token = b.controls.resetLink()?.split('token=')[1] ?? '';
    expect(await b.account.validateResetLink(first)).toEqual({ ok: false, error: 'WRONG' });
    const link = await b.account.validateResetLink(token);
    if (!link.ok) throw new Error('link refused');
    expect(link.value).toMatchObject({ name: 'Carlos Rojas', email: 'carlos.rojas@correo.com' });
    expect(await b.account.resetPassword(link.value, 'corta')).toEqual({
      ok: false,
      error: 'TOO_SHORT',
    });
    expect(await b.account.resetPassword(link.value, 'otraClaveNueva')).toEqual({
      ok: true,
      value: null,
    });
    expect((await b.account.signIn('carlos.rojas@correo.com', 'unaClaveSegura')).ok).toBe(false);
    expect((await b.account.signIn('carlos.rojas@correo.com', 'otraClaveNueva')).ok).toBe(true);
    expect(await b.account.validateResetLink(token)).toEqual({ ok: false, error: 'EXPIRED' });
    expect(b.controls.resetLink()).toBeNull();
    await b.account.forgotPassword('carlos.rojas@correo.com');
    now += 61 * MS_PER_MINUTE;
    expect(b.controls.resetLink()).toBeNull();
  });

  it('voids the invitation after 5 wrong codes', async () => {
    const b = open();
    for (let i = 0; i < 5; i++) await b.account.validateInvitation('41528736', 'AAAAAAAA');
    expect((await b.account.validateInvitation('41528736', 'K7M2QX9P')).ok).toBe(false);
  });
  it('lets the invitation expire after 3 days', async () => {
    const b = open();
    expect((await b.account.validateInvitation('41528736', 'K7M2QX9P')).ok).toBe(true);
    now += 73 * 60 * MS_PER_MINUTE;
    expect(await b.account.validateInvitation('41528736', 'K7M2QX9P')).toEqual({
      ok: false,
      error: 'EXPIRED',
    });
  });
  it('refuses short passwords and locks after wrong ones', async () => {
    const b = open();
    const invitation = (await b.account.validateInvitation('41528736', 'K7M2QX9P')) as {
      value: Invitation;
    };
    expect(await b.account.createAccount(invitation.value, 'corta')).toEqual({
      ok: false,
      error: 'TOO_SHORT',
    });
    await b.account.createAccount(invitation.value, 'unaClaveSegura');
    for (let i = 0; i < 4; i++) await b.account.signIn('carlos.rojas@correo.com', 'mala-clave');
    expect(await b.account.signIn('carlos.rojas@correo.com', 'mala-clave')).toEqual({
      ok: false,
      error: 'LOCKED',
    });
  });
  it('keeps the session after closing the app', async () => {
    const { b } = await register();
    await b.account.signIn('carlos.rojas@correo.com', 'unaClaveSegura');
    expect((await open().account.current())?.firstName).toBe('Carlos');
  });
});

describe('the day', () => {
  const entered = async () => {
    const { b } = await register();
    await b.account.signIn('carlos.rojas@correo.com', 'unaClaveSegura');
    return b;
  };
  it('reports an exit with a notice that has no photo and opens it', async () => {
    const b = await entered();
    b.controls.exit('sofia', 'FACE');
    const pickup = (await b.family.today()).students.find((s) => s.student.id === 'sofia')?.pickup;
    expect(notices.at(-1)?.url).toBe(`/salida/${pickup?.id ?? ''}`);
    if (!pickup) throw new Error('no pickup');
    await b.family.rectify(pickup, false);
    const after = (await b.family.today()).students.find((s) => s.student.id === 'sofia')?.pickup;
    expect(after).toMatchObject({ answer: 'NOT_RECOGNIZED', canAnswer: false });
    // The school has the alert open: the answer cannot be taken back from the app.
    expect(await b.family.rectify(pickup, true)).toEqual({ ok: false, error: 'ALREADY_REPORTED' });
  });
  it('names the states as the backend', async () => {
    const b = await entered();
    const states = (await b.family.today()).students.map((s) => s.state);
    expect(states).toEqual(['PICKED_UP', 'PENDING_PICKUP']);
  });
  it('keeps alerts until they are attended', async () => {
    const b = await entered();
    b.controls.attempt('sofia');
    b.controls.remind('sofia');
    const day = await b.family.today();
    expect(pendingAttempts(day)).toHaveLength(1);
    expect(pendingReminders(day, now)).toHaveLength(1);
    await b.family.markAttemptSeen(day.attempts[0]?.id ?? '');
    const reminder = day.reminders[0];
    if (!reminder) throw new Error('no reminder');
    expect(await b.family.answerReminder(reminder)).toEqual({ ok: true, value: null });
    const after = await b.family.today();
    expect(after.reminders[0]).toMatchObject({
      nextAt: now + 30 * MS_PER_MINUTE,
      onMyWay: [{ isMe: true, at: now, pausedUntil: now + 30 * MS_PER_MINUTE }],
    });
    expect(pendingAttempts(after)).toHaveLength(0);
    expect(pendingReminders(after, now)).toHaveLength(0);
    // Still at school when the pause ends: the notice is back, and answering starts another pause.
    now += 30 * MS_PER_MINUTE;
    expect(pendingReminders(after, now)).toHaveLength(1);
    expect(await b.family.answerReminder(reminder)).toEqual({ ok: true, value: null });
    const again = await b.family.today();
    expect(again.reminders[0]?.onMyWay).toMatchObject([{ isMe: true, at: now }]);
    expect(pendingReminders(again, now)).toHaveLength(0);
  });
  it('never shows times that have not come yet', async () => {
    now = startOfDay(now) + 60 * MS_PER_MINUTE; // 01:00
    const b = await entered();
    for (const s of (await b.family.today()).students) {
      expect(s.pickup?.at ?? 0).toBeLessThanOrEqual(now);
    }
  });
});

describe('the face', () => {
  it('needs the consent, is active at once, and withdrawing it deletes it', async () => {
    const { b } = await register();
    await b.account.signIn('carlos.rojas@correo.com', 'unaClaveSegura');
    const submission = {
      engine: { name: 'human', version: '3.3.6' },
      parametersVersion: 1,
      poses: [],
    };
    await expect(b.faces.submit(submission)).rejects.toThrow();
    await b.account.updateConsents({ biometric: true });
    await b.faces.submit(submission);
    expect((await b.account.current())?.face.status).toBe('ACTIVE');
    await b.account.updateConsents({ biometric: false });
    expect((await b.account.current())?.face.status).toBe('NOT_REGISTERED');
  });
});

describe('phase 2', () => {
  const entered = async () => {
    const { b } = await register();
    await b.account.signIn('carlos.rojas@correo.com', 'unaClaveSegura');
    return b;
  };
  const dni = { id: 'dni', name: 'DNI', minLength: 8, maxLength: 8 };

  it('adds an adult who can then pick up, and removes them', async () => {
    const b = await entered();
    const jorge = {
      name: 'Jorge Ramírez',
      documentTypeId: 'dni',
      document: '41234567',
      email: 'jorge@correo.com',
      phone: null,
      relationship: 'Tío',
      validUntil: null,
    };
    expect(await b.people.add('sofia', { ...jorge, document: '4123' })).toEqual({
      ok: false,
      error: 'INVALID',
    });
    expect(await b.people.add('sofia', jorge)).toEqual({ ok: true, value: 'SENT' });
    expect(await b.people.add('sofia', jorge)).toEqual({ ok: false, error: 'EXISTS' });
    expect(await b.people.add('lucas', jorge)).toEqual({ ok: true, value: 'NOT_NEEDED' });
    const sofia = (await b.family.today()).students.find((s) => s.student.id === 'sofia');
    expect(sofia?.allowed).toContain('Jorge Ramírez (Tío)');
    const added = (await b.people.list(['lucas', 'sofia'])).find((p) => p.name === 'Jorge Ramírez');
    expect(added?.studentIds).toEqual(['sofia', 'lucas']);
    await b.people.remove('sofia', added?.id ?? '');
    await b.people.remove('lucas', added?.id ?? '');
    expect((await b.people.list(['lucas', 'sofia'])).some((p) => p.name === 'Jorge Ramírez')).toBe(
      false,
    );
    await expect(b.people.remove('sofia', 'ana')).rejects.toThrow('403');
  });

  it('makes codes for 4 hours, two per student a day, and the exit uses them', async () => {
    const b = await entered();
    const rosa = { name: 'Rosa Quispe', documentType: dni, document: '43218765' };
    const made = await b.codes.create('sofia', rosa);
    if (!made.ok) throw new Error('code refused');
    expect(made.value.code).toMatch(/^[A-Z2-9]{8}$/);
    expect(made.value.expiresAt - made.value.createdAt).toBe(4 * 60 * MS_PER_MINUTE);
    expect(await b.codes.mine()).toHaveLength(1);
    await b.codes.create('sofia', rosa);
    expect(await b.codes.create('sofia', rosa)).toEqual({ ok: false, error: 'LIMIT' });
    b.controls.exit('sofia', 'CODE');
    const pickup = (await b.family.today()).students.find((s) => s.student.id === 'sofia')?.pickup;
    expect(pickup?.by).toBe('Rosa Quispe');
    expect(await b.codes.mine()).toHaveLength(1);
  });

  it('keeps messages read and acknowledged per guardian', async () => {
    const b = await entered();
    const list = await b.messages.list();
    expect(list.filter((m) => !m.read)).toHaveLength(1);
    expect(await b.messages.unread()).toBe(1);
    await b.messages.markRead('clausura');
    await b.messages.acknowledge('clausura');
    expect(await b.messages.unread()).toBe(0);
    const after = (await b.messages.list()).find((m) => m.id === 'clausura');
    expect(after?.read).toBe(true);
    expect(after?.acknowledgedAt).toBe(now);
  });

  it('shows 30 days of school days, newest first, without weekends', async () => {
    const b = await entered();
    const days = (await b.history.days('lucas')) ?? [];
    expect(days.length).toBeGreaterThan(15);
    expect(days[0]?.day).toBe(startOfDay(now));
    expect(days.every((d, i) => i === 0 || d.day < (days[i - 1]?.day ?? 0))).toBe(true);
  });

  it('changes the email, which is also the sign-in', async () => {
    const b = await entered();
    const changed = await b.account.updateDetails({
      name: 'Carlos Rojas Díaz',
      email: 'carlos@nuevo.com',
      phone: null,
    });
    expect(changed.ok && changed.value.email).toBe('carlos@nuevo.com');
    expect(
      await b.account.updateDetails({ name: 'Carlos', email: 'ana.rojas@correo.com', phone: null }),
    ).toEqual({ ok: false, error: 'EMAIL_TAKEN' });
    await b.account.signOut();
    expect((await b.account.signIn('carlos@nuevo.com', 'unaClaveSegura')).ok).toBe(true);
  });
});

describe('data of an older demo', () => {
  it('starts over instead of reading fields it does not have', async () => {
    storage.setItem(
      'parents.demo',
      JSON.stringify({ session: 'carlos', accounts: { carlos: { pin: '739152' } } }),
    );
    const b = open();
    expect(await b.account.current()).toBeNull();
    expect((await b.account.validateInvitation('41528736', 'K7M2QX9P')).ok).toBe(true);
  });
});
