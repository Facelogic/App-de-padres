import { describe, expect, it } from 'vitest';
import { fetchApiClient } from '@/adapters/driven/http/api-client';
import { httpGateways } from '@/adapters/driven/http/http-gateways';
import { CaptureRulesUnavailableError } from '@/application/shared/errors';
import { pendingReminders } from '@/domain/family/family';
import { memoryStorage } from './helpers';

interface Call {
  readonly method: string;
  readonly url: string;
  readonly body: unknown;
  readonly credentials: RequestCredentials | undefined;
}

type Route = readonly [status: number, body: unknown];

/** A fake API: "METHOD /path" → [status, body]. Everything sent is kept in `calls`. */
function fakeApi(routes: Readonly<Record<string, Route>>, now = () => Date.now()) {
  const calls: Call[] = [];
  const fetchFn = (async (input: string, init?: RequestInit) => {
    const url = String(input).replace('https://api.test/api', '');
    const method = init?.method ?? 'GET';
    calls.push({
      method,
      url,
      body: init?.body ? JSON.parse(String(init.body)) : undefined,
      credentials: init?.credentials,
    });
    const [status, body] = routes[`${method} ${url}`] ?? [404, { error: 'No existe' }];
    return new Response(JSON.stringify(body), { status });
  }) as typeof fetch;
  const gateways = httpGateways(
    fetchApiClient('https://api.test/api', fetchFn),
    memoryStorage(),
    now,
  );
  return { calls, ...gateways };
}

const ok = (data: unknown): Route => [200, { status: true, data }];
const P = '/guardian-portal';

const ME = {
  guardianId: 'g1',
  userId: 'u1',
  name: 'María Torres Díaz',
  email: 'maria.torres@correo.com',
  phone: '+51987654321',
  documentTypeId: 't1',
  documentType: 'DNI',
  document: '45678912',
  school: { id: 's1', name: 'Colegio San Martín', phone: '014567890' },
  receivesPhotos: true,
  imageUseAuthorized: false,
  biometricConsent: true,
  biometricConsentAt: '2026-12-11T15:30:00.000Z',
  hasFaceEnrollment: false,
  appStatus: 'INSTALLED',
};
const STUDENTS = [
  {
    studentId: 'st1',
    firstName: 'Lucía',
    lastName: 'Torres Ramos',
    type: 'TUTOR',
    relationship: 'Madre',
    canManage: true,
  },
];
const STATUS = {
  student: { id: 'st1', firstName: 'Lucía', lastName: 'Torres Ramos', grade: '3°', section: 'A' },
  date: '2026-12-11',
  entryTime: '07:45',
  exitTime: '13:30',
  arrivalTime: '07:38',
  status: 'PICKED_UP',
  statusLabel: 'Recogido',
  pickupPersons: [
    {
      guardianId: 'g1',
      name: 'María Torres Díaz',
      relationship: 'Madre',
      type: 'TUTOR',
      hasFaceEnrollment: true,
    },
    {
      guardianId: 'g2',
      name: 'Jorge Ramírez Soto',
      relationship: 'Tío',
      type: 'AUTHORIZED',
      hasFaceEnrollment: false,
    },
  ],
  pickup: {
    pickupId: 'p1',
    pickedUpBy: 'Jorge Ramírez Soto',
    guardianId: 'g2',
    relationship: 'Tío',
    occurredAt: '2026-12-11T18:42:00.000Z',
    time: '13:42',
    photoUrl: 'https://fotos.test/p1.jpg',
  },
};
/** The status once this guardian answered "¿lo reconoces?". */
const answered = (answer: 'CONFIRMED' | 'DISPUTED', canAnswer: boolean) => ({
  ...STATUS,
  pickup: { ...STATUS.pickup, recognition: { answer, answeredAt: null, canAnswer } },
});
const DETAIL = {
  pickupId: 'p1',
  code: 'RET-20261211-000042',
  pickedUpBy: 'Jorge Ramírez Soto',
  guardianId: 'g2',
  relationship: 'Tío',
  occurredAt: '2026-12-11T18:42:00.000Z',
  time: '13:42',
  method: 'NATIONAL_ID',
  validation: 'MANUAL',
  validationLabel: 'Manual',
  station: { id: 'e1', name: 'Puerta principal', code: 'EST-01' },
  school: 'Colegio San Martín',
};

describe('account', () => {
  it('validates the invitation and turns 400 and 410 into reasons', async () => {
    const api = fakeApi({
      [`POST ${P}/invitation/validate`]: ok({
        name: 'María Torres Díaz',
        email: 'maria.torres@correo.com',
        documentType: 'DNI',
        document: '45678912',
        school: 'Colegio San Martín',
        expiresAt: '2026-12-14T15:30:00.000Z',
      }),
    });
    const result = await api.account.validateInvitation('45678912', 'K7M2QX9P');
    expect(result.ok && result.value.email).toBe('maria.torres@correo.com');
    expect(api.calls[0]).toMatchObject({
      body: { document: '45678912', code: 'K7M2QX9P' },
      credentials: 'include',
    });

    const wrong = fakeApi({
      [`POST ${P}/invitation/validate`]: [400, { error: 'Código incorrecto' }],
    });
    expect(await wrong.account.validateInvitation('1', 'X')).toEqual({ ok: false, error: 'WRONG' });
    const gone = fakeApi({ [`POST ${P}/invitation/validate`]: [410, { error: 'Expiró' }] });
    expect(await gone.account.validateInvitation('1', 'X')).toEqual({
      ok: false,
      error: 'EXPIRED',
    });
  });

  it('creates the account with the confirmation the backend asks for', async () => {
    const api = fakeApi({
      [`POST ${P}/account`]: [201, { status: true, data: { email: 'm@c.com' } }],
    });
    const invitation = {
      document: '45678912',
      code: 'K7M2QX9P',
      name: '',
      email: '',
      school: '',
      expiresAt: 0,
    };
    expect(await api.account.createAccount(invitation, 'unaClaveSegura')).toEqual({
      ok: true,
      value: null,
    });
    expect(api.calls[0]?.body).toEqual({
      document: '45678912',
      code: 'K7M2QX9P',
      password: 'unaClaveSegura',
      confirmPassword: 'unaClaveSegura',
    });
    const taken = fakeApi({ [`POST ${P}/account`]: [409, { error: 'Ya existe' }] });
    expect(await taken.account.createAccount(invitation, 'unaClaveSegura')).toEqual({
      ok: false,
      error: 'EXISTS',
    });
  });

  it('signs in and reads the profile; 401, 403 and 423 are reasons', async () => {
    const api = fakeApi({
      [`POST ${P}/login`]: ok({ expiresAt: '', user: {} }),
      [`GET ${P}/me`]: ok(ME),
      [`GET ${P}/students`]: ok(STUDENTS),
    });
    const result = await api.account.signIn('maria.torres@correo.com', 'unaClaveSegura');
    expect(result.ok && result.value).toMatchObject({
      firstName: 'María',
      face: { status: 'NOT_REGISTERED' },
      children: [{ id: 'st1', firstName: 'Lucía', relationship: 'Madre', canManage: true }],
    });
    for (const [status, reason] of [
      [401, 'WRONG'],
      [403, 'NOT_ALLOWED'],
      [423, 'LOCKED'],
    ] as const) {
      const failing = fakeApi({ [`POST ${P}/login`]: [status, { error: '…' }] });
      expect(await failing.account.signIn('a@b.com', 'x')).toEqual({ ok: false, error: reason });
    }
  });

  it('recovers the password: forgot, validate and reset, with their reasons', async () => {
    const api = fakeApi({
      [`POST ${P}/password/forgot`]: ok({ sent: true }),
      [`POST ${P}/password/validate`]: ok({
        name: 'María Torres Díaz',
        email: 'maria.torres@correo.com',
        expiresAt: '2026-12-11T15:00:00.000Z',
      }),
      [`POST ${P}/password/reset`]: ok(null),
    });
    expect(await api.account.forgotPassword(' maria.torres@correo.com ')).toEqual({
      ok: true,
      value: null,
    });
    expect(api.calls[0]?.body).toEqual({ email: 'maria.torres@correo.com' });
    const link = await api.account.validateResetLink('tok');
    expect(link).toEqual({
      ok: true,
      value: {
        token: 'tok',
        name: 'María Torres Díaz',
        email: 'maria.torres@correo.com',
        expiresAt: Date.parse('2026-12-11T15:00:00.000Z'),
      },
    });
    if (!link.ok) throw new Error('no link');
    expect(await api.account.resetPassword(link.value, 'nuevaClave1')).toEqual({
      ok: true,
      value: null,
    });
    expect(api.calls.at(-1)?.body).toEqual({
      token: 'tok',
      password: 'nuevaClave1',
      confirmPassword: 'nuevaClave1',
    });
    const refused = fakeApi({
      [`POST ${P}/password/forgot`]: [502, { error: 'Sin correo' }],
      [`POST ${P}/password/validate`]: [410, { error: 'Vencido' }],
      [`POST ${P}/password/reset`]: [404, { error: 'No existe' }],
    });
    expect(await refused.account.forgotPassword('a@b.com')).toEqual({
      ok: false,
      error: 'NOT_SENT',
    });
    const unconfigured = fakeApi({
      [`POST ${P}/password/forgot`]: [503, { error: 'Sin configurar' }],
    });
    expect(await unconfigured.account.forgotPassword('a@b.com')).toEqual({
      ok: false,
      error: 'NOT_SENT',
    });
    expect(await refused.account.validateResetLink('tok')).toEqual({ ok: false, error: 'EXPIRED' });
    expect(await refused.account.resetPassword(link.value, 'nuevaClave1')).toEqual({
      ok: false,
      error: 'WRONG',
    });
  });

  it('has no session when /me answers 401', async () => {
    const api = fakeApi({
      [`GET ${P}/me`]: [401, { error: 'No autenticado' }],
      [`GET ${P}/students`]: [401, {}],
    });
    expect(await api.account.current()).toBeNull();
    // Only /me: no second 401 for the students.
    expect(api.calls.map((c) => c.url)).toEqual([`${P}/me`]);
  });

  it('sends only the consents that change', async () => {
    const api = fakeApi({ [`PUT ${P}/me`]: ok(ME), [`GET ${P}/students`]: ok(STUDENTS) });
    await api.account.updateConsents({ biometric: false });
    expect(api.calls[0]).toMatchObject({ method: 'PUT', body: { biometricConsent: false } });
  });
});

describe('the day', () => {
  it('reads each student status and the pickup detail', async () => {
    const api = fakeApi({
      [`GET ${P}/me`]: ok(ME),
      [`GET ${P}/students`]: ok(STUDENTS),
      [`GET ${P}/students/st1/status`]: ok(STATUS),
      [`GET ${P}/students/st1/status/detail`]: ok(DETAIL),
    });
    const [day] = (await api.family.today()).students;
    expect(day).toMatchObject({
      state: 'PICKED_UP',
      arrivalTime: '07:38',
      exitTime: '13:30',
      student: { classroom: '3° A' },
      allowed: ['tú', 'Jorge Ramírez Soto (Tío)'],
      pickup: {
        id: 'p1',
        by: 'Jorge Ramírez Soto',
        method: 'DOCUMENT',
        place: 'Puerta principal',
        photoUrl: 'https://fotos.test/p1.jpg',
        at: Date.parse('2026-12-11T18:42:00.000Z'),
      },
    });
  });

  it('adds the attempts, the last reminder and the answer given on another phone', async () => {
    const now = Date.parse('2026-12-11T20:00:00.000Z');
    const today = 'dateFrom=2026-12-11&dateTo=2026-12-11&pageSize=20';
    const api = fakeApi(
      {
        [`GET ${P}/me`]: ok(ME),
        [`GET ${P}/students`]: ok(STUDENTS),
        [`GET ${P}/students/st1/status`]: ok(answered('CONFIRMED', true)),
        [`GET ${P}/students/st1/status/detail`]: ok(DETAIL),
        [`GET ${P}/students/st1/unauthorized-attempts?${today}`]: ok({
          items: [
            { pickupId: 'd1', occurredAt: '2026-12-11T18:00:00.000Z', attemptedBy: 'Luis Paz' },
            { pickupId: 'd2', occurredAt: '2026-12-11T17:00:00.000Z' },
          ],
          pagination: { page: 1, pageSize: 20, total: 2, totalPages: 1 },
        }),
        [`GET ${P}/notifications?type=UNAUTHORIZED_ALERT&pageSize=50`]: ok({
          items: [
            { id: 'n1', pickupId: 'd1', read: false },
            { id: 'n2', pickupId: 'd2', read: true },
          ],
          pagination: { page: 1, pageSize: 50, total: 2, totalPages: 1 },
          unread: 1,
        }),
        [`PUT ${P}/notifications/n1/read`]: ok({ id: 'n1', read: true }),
        [`PUT ${P}/notifications/r2/read`]: ok({ id: 'r2', read: true }),
        [`POST ${P}/students/st1/reminders/on-my-way`]: ok({ guardianId: 'g1', byMe: true }),
        [`GET ${P}/students/st1/reminders`]: ok({
          date: '2026-12-11',
          settings: { enabled: true, intervalMinutes: 30, total: 3 },
          exitTime: '13:30',
          firstReminderTime: '14:00',
          onMyWay: [],
          items: [
            {
              attemptNumber: 1,
              total: 3,
              sentAt: '2026-12-11T19:00:00.000Z',
              receivedByMe: true,
              notificationId: 'r1',
              delivered: true,
              read: true,
            },
            {
              attemptNumber: 2,
              total: 3,
              sentAt: '2026-12-11T19:30:00.000Z',
              receivedByMe: true,
              notificationId: 'r2',
              delivered: true,
              read: false,
            },
            {
              attemptNumber: 3,
              total: 3,
              sentAt: null,
              receivedByMe: false,
              notificationId: null,
              delivered: null,
              read: null,
            },
          ],
        }),
      },
      () => now,
    );
    const day = await api.family.today();
    expect(day.students[0]?.pickup?.answer).toBe('RECOGNIZED');
    expect(day.attempts.map((a) => [a.id, a.seen])).toEqual([
      ['d1', false],
      ['d2', true],
    ]);
    expect(day.attempts.map((a) => a.by)).toEqual(['Luis Paz', null]);
    expect(day.reminders).toEqual([
      {
        id: 'r2',
        studentId: 'st1',
        at: Date.parse('2026-12-11T19:30:00.000Z'),
        nextAt: Date.parse('2026-12-11T20:00:00.000Z'),
        recipients: [
          {
            name: 'María Torres Díaz',
            relationship: 'Madre',
            isMe: true,
            sentAt: Date.parse('2026-12-11T19:30:00.000Z'),
          },
        ],
        onMyWay: [],
        canAnswer: true,
      },
    ]);
    await api.family.markAttemptSeen('d1');
    expect(api.calls.at(-1)).toMatchObject({ method: 'PUT', url: `${P}/notifications/n1/read` });
    const [reminder] = day.reminders;
    if (!reminder) throw new Error('no reminder');
    expect(await api.family.answerReminder(reminder)).toEqual({ ok: true, value: null });
    expect(api.calls.slice(-2)).toMatchObject([
      { method: 'POST', url: `${P}/students/st1/reminders/on-my-way` },
      { method: 'PUT', url: `${P}/notifications/r2/read` },
    ]);
    expect((await api.family.today()).attempts.every((a) => a.seen)).toBe(true);
  });

  it("shows another tutor's answer, and tells when a reminder takes no answer", async () => {
    const api = fakeApi({
      [`GET ${P}/me`]: ok(ME),
      [`GET ${P}/students`]: ok(STUDENTS),
      [`GET ${P}/students/st1/status`]: ok({ ...STATUS, status: 'IN_SCHOOL', pickup: null }),
      [`GET ${P}/students/st1/reminders`]: ok({
        date: '2026-12-11',
        settings: { enabled: true, intervalMinutes: 30, total: 3 },
        exitTime: '13:30',
        firstReminderTime: '14:00',
        onMyWay: [
          {
            guardianId: 'g3',
            name: 'Pedro Torres',
            relationship: 'Padre',
            byMe: false,
            respondedAt: '2026-12-11T19:05:00.000Z',
            pausedUntil: '2026-12-11T19:35:00.000Z',
          },
        ],
        items: [
          {
            attemptNumber: 1,
            total: 3,
            sentAt: '2026-12-11T19:00:00.000Z',
            receivedByMe: false,
            notificationId: null,
            delivered: null,
            read: null,
          },
        ],
      }),
      [`POST ${P}/students/st1/reminders/on-my-way`]: [409, { error: 'Sin recordatorio' }],
    });
    const day = await api.family.today();
    const [reminder] = day.reminders;
    if (!reminder) throw new Error('no reminder');
    expect(reminder).toMatchObject({
      canAnswer: false,
      // Not at 14:30: the answer pauses it until 14:35.
      nextAt: Date.parse('2026-12-11T19:35:00.000Z'),
      recipients: [],
      onMyWay: [
        {
          name: 'Pedro Torres',
          relationship: 'Padre',
          isMe: false,
          at: Date.parse('2026-12-11T19:05:00.000Z'),
          pausedUntil: Date.parse('2026-12-11T19:35:00.000Z'),
        },
      ],
    });
    expect(pendingReminders(day, Date.parse('2026-12-11T19:34:00.000Z'))).toHaveLength(0);
    expect(pendingReminders(day, Date.parse('2026-12-11T19:35:00.000Z'))).toHaveLength(1);
    expect(await api.family.answerReminder(reminder)).toEqual({ ok: false, error: 'CLOSED' });
  });

  it('rectifies a pickup and shows the answer the server has', async () => {
    const routes: Record<string, Route> = {
      [`GET ${P}/me`]: ok(ME),
      [`GET ${P}/students`]: ok(STUDENTS),
      [`GET ${P}/students/st1/status`]: ok(STATUS),
      [`GET ${P}/students/st1/status/detail`]: ok(DETAIL),
      [`POST ${P}/students/st1/pickups/p1/rectify`]: ok({
        pickupId: 'p1',
        authorized: false,
        alertId: 'a1',
      }),
    };
    const api = fakeApi(routes);
    const pickup = (await api.family.today()).students[0]?.pickup;
    if (!pickup) throw new Error('no pickup');
    expect(await api.family.rectify(pickup, false)).toEqual({ ok: true, value: null });
    expect(api.calls.at(-1)?.body).toEqual({
      authorized: false,
      note: 'No reconozco a esta persona',
    });
    routes[`GET ${P}/students/st1/status`] = ok(answered('DISPUTED', false));
    expect((await api.family.today()).students[0]?.pickup).toMatchObject({
      answer: 'NOT_RECOGNIZED',
      canAnswer: false,
    });
  });

  it('does not offer to report when the school takes no reports, and says so if it is refused', async () => {
    const recognition = { answer: null, answeredAt: null, canAnswer: true, canDispute: false };
    const api = fakeApi({
      [`GET ${P}/me`]: ok(ME),
      [`GET ${P}/students`]: ok(STUDENTS),
      [`GET ${P}/students/st1/status`]: ok({
        ...STATUS,
        pickup: { ...STATUS.pickup, recognition },
      }),
      [`GET ${P}/students/st1/status/detail`]: ok(DETAIL),
      [`POST ${P}/students/st1/pickups/p1/rectify`]: [403, { error: 'No permite' }],
    });
    const pickup = (await api.family.today()).students[0]?.pickup;
    if (!pickup) throw new Error('no pickup');
    expect(pickup).toMatchObject({ canAnswer: true, canReport: false });
    expect(await api.family.rectify(pickup, false)).toEqual({ ok: false, error: 'NOT_ALLOWED' });
  });

  it('does not take a refused answer as given: the report is still open', async () => {
    const api = fakeApi({
      [`GET ${P}/me`]: ok(ME),
      [`GET ${P}/students`]: ok(STUDENTS),
      [`GET ${P}/students/st1/status`]: ok(answered('DISPUTED', false)),
      [`GET ${P}/students/st1/status/detail`]: ok(DETAIL),
      [`POST ${P}/students/st1/pickups/p1/rectify`]: [409, { status: false }],
    });
    const pickup = (await api.family.today()).students[0]?.pickup;
    if (!pickup) throw new Error('no pickup');
    const refused = { ok: false, error: 'ALREADY_REPORTED' };
    expect(await api.family.rectify(pickup, true)).toEqual(refused);
    expect(await api.family.rectify(pickup, false)).toEqual(refused);
    expect((await api.family.today()).students[0]?.pickup?.answer).toBe('NOT_RECOGNIZED');
  });
});

describe('opening the app', () => {
  const routes = {
    [`GET ${P}/me`]: ok(ME),
    [`GET ${P}/students`]: ok(STUDENTS),
    [`GET ${P}/students/st1/status`]: ok({ ...STATUS, pickup: null }),
    [`POST ${P}/logout`]: ok(null),
  };
  const timesMe = (calls: readonly Call[]) => calls.filter((c) => c.url === `${P}/me`).length;

  it('shows the first day with what the entry read, and reads again for the next one', async () => {
    const api = fakeApi(routes);
    await api.account.current();
    expect((await api.family.today()).students).toHaveLength(STUDENTS.length);
    expect(timesMe(api.calls)).toBe(1);
    await api.family.today();
    expect(timesMe(api.calls)).toBe(2);
  });

  it('does not use an old read, nor the one of an account that signed out', async () => {
    let now = Date.parse('2026-12-11T20:00:00.000Z');
    const api = fakeApi(routes, () => now);
    await api.account.current();
    now += 60_000;
    await api.family.today();
    expect(timesMe(api.calls)).toBe(2);
    await api.account.current();
    await api.account.signOut();
    await api.family.today();
    expect(timesMe(api.calls)).toBe(4);
  });
});

describe('a server failure', () => {
  const failingOnce = () => {
    const methods: string[] = [];
    const client = fetchApiClient('https://api.test/api', (async (
      _: string,
      init?: RequestInit,
    ) => {
      methods.push(init?.method ?? 'GET');
      return methods.length === 1
        ? new Response('{"error":"Error interno del servidor"}', { status: 500 })
        : new Response('{"status":true,"data":"ok"}', { status: 200 });
    }) as typeof fetch);
    return { methods, client };
  };

  it('reads once more, and never repeats what saves', async () => {
    const read = failingOnce();
    expect(await read.client.request('GET', '/x')).toBe('ok');
    expect(read.methods).toEqual(['GET', 'GET']);
    const save = failingOnce();
    await expect(save.client.request('POST', '/x', { body: {} })).rejects.toThrow();
    expect(save.methods).toEqual(['POST']);
  });
});

describe('removing a person', () => {
  it('takes one removed already as done, and any other failure as a failure', async () => {
    const api = fakeApi({
      [`DELETE ${P}/students/st1/guardians/g8`]: [404, { error: 'No encontrado' }],
      [`DELETE ${P}/students/st1/guardians/g9`]: [500, { error: 'Falló' }],
    });
    await expect(api.people.remove('st1', 'g8')).resolves.toBeUndefined();
    await expect(api.people.remove('st1', 'g9')).rejects.toThrow();
  });
});

describe('the face', () => {
  it('builds the capture rules from the face parameters, or says they are not available', async () => {
    const api = fakeApi({
      [`GET ${P}/face-parameters`]: ok({
        version: 7,
        enrollHeadOn: 9,
        enrollMinimalLateral: 14,
        enrollMaximumLateral: 33,
        recongnitionMinimumAntiFraudStaff: 0.4,
      }),
    });
    expect(await api.faces.captureSettings()).toMatchObject({
      parametersVersion: 7,
      frontalUpToDegrees: 9,
      minRotationDegrees: 14,
      maxRotationDegrees: 33,
      minReal: 0.4,
    });
    const denied = fakeApi({ [`GET ${P}/face-parameters`]: [403, { error: 'Sin permiso' }] });
    await expect(denied.faces.captureSettings()).rejects.toBeInstanceOf(
      CaptureRulesUnavailableError,
    );
  });

  it('sends the poses without a person, to /me/enrollment', async () => {
    const api = fakeApi({
      [`PUT ${P}/me/enrollment`]: [201, { status: true, data: { id: 'e1', created: true } }],
    });
    const quality = {
      detectionScore: 0.9,
      yaw: 2,
      faceWidth: 0.4,
      brightness: 120,
      real: 0.9,
      live: 0.9,
    };
    await api.faces.submit({
      engine: { name: 'human', version: '3.3.6' },
      parametersVersion: 7,
      poses: [{ pose: 'FRONT', descriptor: [0.1, 0.2], quality }],
    });
    expect(api.calls[0]).toMatchObject({
      method: 'PUT',
      url: `${P}/me/enrollment`,
      body: {
        consent: true,
        parametersVersion: 7,
        poses: [{ pose: 'FRONT', descriptor: [0.1, 0.2] }],
      },
    });
    expect(api.calls[0]?.body).not.toHaveProperty('person');
  });
});

describe('phase 2 routes', () => {
  it('are ready: people who pick up and temporary codes', async () => {
    const api = fakeApi({
      [`POST ${P}/students/st1/guardians`]: [
        201,
        { status: true, data: { id: 'g9', invitationSent: true } },
      ],
      [`DELETE ${P}/students/st1/guardians/g9`]: ok(null),
      [`POST ${P}/students/st1/pickup-codes`]: [
        201,
        {
          status: true,
          data: {
            id: 'c1',
            code: 'K7M2QX9P',
            recipientName: 'Rosa',
            recipientDocument: '43218765',
            expiresAt: '',
          },
        },
      ],
    });
    expect(
      await api.api.addGuardian('st1', {
        name: 'Jorge',
        documentTypeId: 't1',
        document: '41234567',
        email: 'j@c.com',
        relationship: 'Tío',
      }),
    ).toEqual({ id: 'g9', invitationSent: true });
    await api.api.removeGuardian('st1', 'g9');
    const code = await api.api.createPickupCode('st1', {
      recipientName: 'Rosa',
      recipientDocumentTypeId: 't1',
      recipientDocument: '43218765',
    });
    expect(code.code).toBe('K7M2QX9P');
  });
});

describe('phase 2 screens', () => {
  const GUARDIANS = [
    {
      id: 'g1',
      type: 'TUTOR',
      name: 'María Torres Díaz',
      document: '45678912',
      email: 'm@c.com',
      phone: null,
      relationship: 'Madre',
      canPickUp: true,
      validUntil: null,
      expired: false,
      hasAccount: true,
    },
    {
      id: 'g2',
      type: 'AUTHORIZED',
      name: 'Jorge Ramírez Soto',
      document: '41234567',
      email: null,
      phone: null,
      relationship: 'Tío',
      canPickUp: true,
      validUntil: '2026-12-31T00:00:00.000Z',
      expired: false,
      hasAccount: false,
    },
  ];

  it('lists who picks up, with their face from the status', async () => {
    const api = fakeApi({
      [`GET ${P}/me`]: ok(ME),
      [`GET ${P}/students/st1/guardians`]: ok(GUARDIANS),
      [`GET ${P}/students/st1/status`]: ok(STATUS),
    });
    const [me, jorge] = await api.people.list(['st1']);
    expect(me).toMatchObject({ isMe: true, type: 'TUTOR', hasFace: true });
    expect(jorge).toMatchObject({ type: 'AUTHORIZED', validUntil: '2026-12-31', hasFace: false });
  });

  it('adds a person and says whether the invitation was sent', async () => {
    const person = {
      name: ' Jorge ',
      documentTypeId: 't1',
      document: '41234567',
      email: 'j@c.com',
      phone: null,
      relationship: 'Tío',
      validUntil: null,
    };
    const sent = fakeApi({
      [`POST ${P}/students/st1/guardians`]: [
        201,
        { status: true, data: { id: 'g9', invitationSent: null } },
      ],
    });
    expect(await sent.people.add('st1', person)).toEqual({ ok: true, value: 'NOT_NEEDED' });
    expect(sent.calls[0]?.body).toEqual({
      name: 'Jorge',
      documentTypeId: 't1',
      document: '41234567',
      email: 'j@c.com',
      relationship: 'Tío',
    });
    const taken = fakeApi({ [`POST ${P}/students/st1/guardians`]: [409, { error: 'Ya existe' }] });
    expect(await taken.people.add('st1', person)).toEqual({ ok: false, error: 'EXISTS' });
  });

  it('remembers the codes it made until they expire, and forgets them on sign-out', async () => {
    const api = fakeApi({
      [`POST ${P}/students/st1/pickup-codes`]: [
        201,
        {
          status: true,
          data: {
            id: 'c1',
            code: 'K7M2QX9P',
            recipientName: 'Rosa',
            recipientDocument: '43218765',
            expiresAt: '2999-01-01T00:00:00.000Z',
          },
        },
      ],
      [`POST ${P}/logout`]: ok(null),
      [`GET ${P}/students`]: ok(STUDENTS),
      [`GET ${P}/students/st1/pickup-codes?status=VALID`]: ok([
        {
          id: 'c1',
          recipientName: 'Rosa',
          recipientDocumentTypeId: 't1',
          recipientDocumentType: 'DNI',
          recipientDocument: '43218765',
          requestedBy: { guardianId: 'g1', name: 'María Torres Díaz' },
          createdByMe: true,
          createdAt: '2026-12-11T14:00:00.000Z',
          expiresAt: '2999-01-01T00:00:00.000Z',
          status: 'VALID',
          usedAt: null,
          pickupId: null,
          canRevoke: true,
        },
        {
          id: 'c2',
          recipientName: 'Pedro',
          recipientDocumentTypeId: 't1',
          recipientDocumentType: 'DNI',
          recipientDocument: '41112222',
          requestedBy: { guardianId: 'g3', name: 'Luis Torres' },
          createdByMe: false,
          createdAt: '2026-12-11T13:00:00.000Z',
          expiresAt: '2999-01-01T00:00:00.000Z',
          status: 'VALID',
          usedAt: null,
          pickupId: null,
          canRevoke: false,
        },
      ]),
    });
    const dni = { id: 't1', name: 'DNI', minLength: 8, maxLength: 8 };
    const made = await api.codes.create('st1', {
      name: 'Rosa',
      documentType: dni,
      document: '43218765',
    });
    expect(made.ok && made.value.code).toBe('K7M2QX9P');
    expect(api.calls[0]?.body).toEqual({
      recipientName: 'Rosa',
      recipientDocumentTypeId: 't1',
      recipientDocument: '43218765',
    });
    // The API lists every code that works; only the one made here comes with its text.
    expect(await api.codes.mine()).toMatchObject([
      { id: 'c1', code: 'K7M2QX9P', requestedBy: null, canRevoke: true },
      { id: 'c2', code: null, requestedBy: 'Luis Torres', canRevoke: false },
    ]);
    await api.account.signOut();
    expect((await api.codes.mine()).map((c) => c.code)).toEqual([null, null]);
    for (const [status, reason] of [
      [403, 'NOT_ALLOWED'],
      [409, 'LIMIT'],
      [422, 'CLOSED_TODAY'],
    ] as const) {
      const refused = fakeApi({
        [`POST ${P}/students/st1/pickup-codes`]: [status, { error: '…' }],
      });
      expect(
        await refused.codes.create('st1', {
          name: 'Rosa',
          documentType: dni,
          document: '43218765',
        }),
      ).toEqual({ ok: false, error: reason });
    }
  });

  it('updates the details; 409 is an email of another account', async () => {
    const api = fakeApi({ [`PUT ${P}/me`]: [409, { error: 'Correo en uso' }] });
    expect(await api.account.updateDetails({ name: 'María', email: 'x@c.com', phone: '' })).toEqual(
      { ok: false, error: 'EMAIL_TAKEN' },
    );
    expect(api.calls[0]?.body).toEqual({ name: 'María', email: 'x@c.com', phone: null });
  });

  it('revokes a code; 403 and 409 are reasons', async () => {
    const code = {
      id: 'c1',
      studentId: 'st1',
      code: null,
      recipientName: 'Rosa',
      documentType: 'DNI',
      recipientDocument: '43218765',
      createdAt: 0,
      expiresAt: 1,
      requestedBy: null,
      canRevoke: true,
    };
    const api = fakeApi({ [`DELETE ${P}/students/st1/pickup-codes/c1`]: ok({ id: 'c1' }) });
    expect(await api.codes.revoke(code)).toEqual({ ok: true, value: null });
    for (const [status, reason] of [
      [403, 'NOT_ALLOWED'],
      [409, 'GONE'],
    ] as const) {
      const refused = fakeApi({
        [`DELETE ${P}/students/st1/pickup-codes/c1`]: [status, { error: '…' }],
      });
      expect(await refused.codes.revoke(code)).toEqual({ ok: false, error: reason });
    }
  });

  it("reads the school's messages and their unread count", async () => {
    const item = (id: string, audience: string, read: boolean) => ({
      id,
      title: 'Reunión',
      body: 'Estimadas familias:\n\nTraer:\n- cuaderno\n- lápiz\n',
      sentBy: read ? null : 'Ana Quispe',
      audience,
      sentAt: '2026-12-30T15:00:00.000Z',
      readAt: read ? '2026-12-30T16:00:00.000Z' : null,
    });
    const page = (items: unknown[]) =>
      ok({ items, pagination: { page: 1, pageSize: 100, total: 2, totalPages: 1 }, unread: 7 });
    const api = fakeApi({
      [`GET ${P}/messages?pageSize=100`]: page([
        item('m2', '1° A Primaria', false),
        item('m1', 'Todo el colegio', true),
      ]),
      [`GET ${P}/messages?pageSize=1`]: page([]),
    });
    const [second, first] = await api.messages.list();
    expect(second).toMatchObject({
      id: 'm2',
      from: 'Ana Quispe',
      audience: '1° A Primaria',
      at: Date.parse('2026-12-30T15:00:00.000Z'),
      paragraphs: ['Estimadas familias:', 'Traer:\n- cuaderno\n- lápiz\n'],
      read: false,
      askAcknowledgement: false,
    });
    expect(first).toMatchObject({ from: null, audience: 'Todo el colegio', read: true });
    expect(await api.messages.unread()).toBe(7);
  });

  it('a message read tells the open screens, only once it is saved', async () => {
    const api = fakeApi({ [`POST ${P}/messages/m1/read`]: ok({ id: 'm1' }) });
    let changes = 0;
    const stop = api.family.subscribe(() => void (changes += 1));
    await api.messages.markRead('m1');
    expect(changes).toBe(1);
    await expect(api.messages.markRead('deleted')).rejects.toThrow();
    stop();
    await api.messages.markRead('m1');
    expect(changes).toBe(1);
  });

  it('reads the history of the last 30 days: the entry and the last exit of each day', async () => {
    const now = Date.parse('2026-12-11T20:00:00.000Z');
    const item = (pickupId: string, occurredAt: string) => ({
      pickupId,
      code: 'RET',
      date: occurredAt.slice(0, 10),
      time: '13:42',
      occurredAt,
      status: 'APPROVED',
      pickedUpBy: 'Jorge Ramírez Soto',
      guardianId: 'g2',
      relationship: 'Tío',
      method: 'FACE',
      station: { id: 'e1', name: 'Puerta principal' },
      photoUrl: null,
      recognition: { answer: null, answeredAt: null },
    });
    const api = fakeApi(
      {
        [`GET ${P}/students/st1/history/days?dateFrom=2026-11-12&dateTo=2026-12-11&pageSize=30`]:
          ok({
            items: [
              {
                date: '2026-12-11',
                arrival: { occurredAt: '2026-12-11T12:45:00.000Z', droppedOffBy: 'Rosa Ramos' },
                pickups: [],
              },
              {
                date: '2026-12-10',
                arrival: null,
                pickups: [
                  item('p2', '2026-12-10T18:40:00.000Z'),
                  item('p1', '2026-12-10T15:00:00.000Z'),
                ],
              },
            ],
            pagination: { page: 1, pageSize: 30, total: 2, totalPages: 1 },
          }),
      },
      () => now,
    );
    expect(await api.history.days('st1')).toEqual([
      {
        day: Date.parse('2026-12-11T05:00:00.000Z'),
        entry: {
          at: Date.parse('2026-12-11T12:45:00.000Z'),
          by: 'Rosa Ramos',
          relationship: null,
        },
        exit: null,
      },
      {
        day: Date.parse('2026-12-10T05:00:00.000Z'),
        entry: null,
        exit: {
          at: Date.parse('2026-12-10T18:40:00.000Z'),
          by: 'Jorge Ramírez Soto',
          relationship: 'Tío',
          pickupId: 'p2',
          method: 'FACE',
          photoUrl: null,
        },
      },
    ]);
  });
});
