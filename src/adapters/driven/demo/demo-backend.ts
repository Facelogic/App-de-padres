/**
 * The whole server, inside the browser. Data lives in localStorage so it survives closing the
 * app; the face photos only live in memory and the descriptors are not stored at all. The PIN
 * is stored as typed: this is a demo, the real one is checked and hashed on the server.
 */
import type {
  AccountGateway,
  Clock,
  DeviceNotice,
  EntryError,
  FaceGateway,
  FamilyGateway,
  Notifier,
  PosePhotos,
  SessionInfo,
} from '@/application/ports';
import { fail, ok, type Result } from '@/application/shared/result';
import type { CaptureSettings } from '@/domain/face/face-capture-model';
import type { FaceRegistration } from '@/domain/face/face-registration';
import type { Attempt, Pickup, Reminder, ValidationMethod } from '@/domain/family/family';
import {
  NO_ATTEMPTS,
  afterFailure,
  lockMinutesLeft,
  type PinAttempts,
} from '@/domain/security/pin-lockout';
import { MS_PER_MINUTE, atTime, startOfDay, timeOf, type Instant } from '@/domain/time/time';
import { jsonSlot } from '../storage/json-slot';
import { FREQUENT_ADULTS, GUARDIANS, SCHOOL, STUDENTS, type DemoGuardian } from './demo-data';

/** Values of the provider's face parameters plus the panel's fixed capture rules. */
const CAPTURE_SETTINGS: CaptureSettings = {
  engine: { name: 'human', version: '3.3.6' },
  parametersVersion: 1,
  minDetectionScore: 0.65,
  faceWidth: { min: 0.22, max: 0.78 },
  maxCenterOffset: 0.14,
  brightness: { min: 55, max: 225 },
  minLandmarks: 468,
  frontalUpToDegrees: 8,
  minRotationDegrees: 12,
  maxRotationDegrees: 35,
  minReal: 0.3,
  minLive: 0.3,
  minSelfSimilarity: 50,
  stableFrames: 3,
};

interface AccountRow {
  readonly invitationUsed: boolean;
  readonly pin: string | null;
  readonly face: FaceRegistration;
}

interface DayRow {
  readonly start: Instant;
  readonly entries: Readonly<Record<string, Instant>>;
  readonly pickups: readonly Pickup[];
  readonly attempts: readonly Attempt[];
  readonly reminders: readonly {
    readonly id: string;
    readonly studentId: string;
    readonly at: Instant;
    readonly answers: Readonly<Record<string, Instant>>;
  }[];
}

interface Database {
  readonly session: string | null;
  readonly accounts: Readonly<Record<string, AccountRow>>;
  readonly tries: Readonly<Record<string, PinAttempts>>;
  readonly day: DayRow;
}

export interface DemoControls {
  enter(studentId: string): void;
  exit(studentId: string, method: ValidationMethod): void;
  attempt(studentId: string): void;
  remind(studentId: string): void;
  resolveFace(approved: boolean): void;
  /** Seconds the notices wait, to lock the phone or leave the app meanwhile. */
  setDelay(seconds: number): void;
  reset(): void;
}

export interface DemoBackend {
  readonly account: AccountGateway;
  readonly family: FamilyGateway;
  readonly faces: FaceGateway;
  readonly controls: DemoControls;
}

export function demoBackend(
  storage: Storage,
  clock: Clock,
  notifier: Pick<Notifier, 'show'>,
  latencyMs = 250,
): DemoBackend {
  const listeners = new Set<() => void>();
  let photos: PosePhotos = {};
  let delay = 0;
  let sequence = 0;

  const newId = () => `${clock.now().toString(36)}${(sequence++).toString(36)}`;

  /** The wireframe's times, or a moment ago when that time has not come yet today. */
  function newDay(): DayRow {
    const now = clock.now();
    const moment = (time: string, minutesAgo: number) =>
      Math.max(startOfDay(now), Math.min(atTime(now, time), now - minutesAgo * MS_PER_MINUTE));
    return {
      start: startOfDay(now),
      entries: { lucas: moment('07:28', 20), sofia: moment('07:41', 12) },
      pickups: [
        {
          id: 'salida-lucas',
          studentId: 'lucas',
          at: moment('13:34', 2),
          by: 'Ana Rojas',
          relationship: 'mamá',
          method: 'FACE',
          answer: null,
          answeredAt: null,
        },
      ],
      attempts: [],
      reminders: [],
    };
  }

  const newDatabase = (): Database => ({
    session: null,
    accounts: Object.fromEntries(
      GUARDIANS.map((g) => [
        g.id,
        {
          invitationUsed: false,
          pin: null,
          face: { status: g.face, submittedAt: null, rejectedReason: null },
        },
      ]),
    ),
    tries: {},
    day: newDay(),
  });

  const slot = jsonSlot<Database>(storage, 'parents.demo', newDatabase);

  function read(): Database {
    const db = slot.read();
    return db.day.start === startOfDay(clock.now()) ? db : { ...db, day: newDay() };
  }
  function write(change: Partial<Database>) {
    slot.write({ ...read(), ...change });
    listeners.forEach((l) => l());
  }
  const writeDay = (change: Partial<DayRow>) => write({ day: { ...read().day, ...change } });

  const wait = () => new Promise<void>((done) => setTimeout(done, latencyMs));

  function guardian(id: string): { person: DemoGuardian; account: AccountRow } {
    const person = GUARDIANS.find((g) => g.id === id);
    const account = read().accounts[id];
    if (!person || !account) throw new Error('Unknown guardian.');
    return { person, account };
  }
  function me() {
    const { session } = read();
    if (!session) throw new Error('No session.');
    return guardian(session);
  }
  function writeAccount(id: string, change: Partial<AccountRow>) {
    const { accounts } = read();
    write({ accounts: { ...accounts, [id]: { ...guardian(id).account, ...change } } });
  }

  function info(id: string): SessionInfo {
    const { person, account } = guardian(id);
    const { firstName, fullName, dni, relationship } = person;
    const profile = {
      guardianId: id,
      firstName,
      fullName,
      dni,
      relationship,
      school: SCHOOL,
      children: STUDENTS,
      face: account.face,
    };
    return { pinCreated: account.pin !== null, profile };
  }

  /** Three wrong tries lock that DNI for 5 minutes. */
  function enter(
    dni: string,
    accepts: (person: DemoGuardian, account: AccountRow) => boolean,
    onEnter: (id: string) => void,
  ): Result<SessionInfo, EntryError> {
    const now = clock.now();
    const tries = read().tries[dni] ?? NO_ATTEMPTS;
    const locked = lockMinutesLeft(tries, now);
    if (locked > 0) return fail({ kind: 'LOCKED', minutes: locked });
    const person = GUARDIANS.find((g) => g.dni === dni);
    if (!person || !accepts(person, guardian(person.id).account)) {
      const next = afterFailure(tries, now);
      write({ tries: { ...read().tries, [dni]: next } });
      const minutes = lockMinutesLeft(next, now);
      return fail(minutes > 0 ? { kind: 'LOCKED', minutes } : { kind: 'WRONG' });
    }
    onEnter(person.id);
    write({ session: person.id, tries: { ...read().tries, [dni]: NO_ATTEMPTS } });
    return ok(info(person.id));
  }

  const account: AccountGateway = {
    async current() {
      await wait();
      const { session } = read();
      return session ? info(session) : null;
    },
    async redeemInvitation(dni, code) {
      await wait();
      return enter(
        dni,
        (person, row) => !row.invitationUsed && person.invitation === code,
        (id) => writeAccount(id, { invitationUsed: true }),
      );
    },
    async createPin(pin) {
      await wait();
      writeAccount(me().person.id, { pin });
    },
    async signIn(dni, pin) {
      await wait();
      return enter(
        dni,
        (_, row) => row.pin !== null && row.pin === pin,
        () => {},
      );
    },
    async signOut() {
      await wait();
      write({ session: null });
    },
  };

  function reminderFor(row: DayRow['reminders'][number], myId: string): Reminder {
    return {
      id: row.id,
      studentId: row.studentId,
      at: row.at,
      recipients: GUARDIANS.map((g) => ({
        name: g.fullName,
        relationship: g.relationship,
        isMe: g.id === myId,
        sentAt: row.at,
        answeredAt: row.answers[g.id] ?? null,
      })),
    };
  }

  function answerPickup(id: string, answer: Pickup['answer']) {
    const answeredAt = clock.now();
    writeDay({
      pickups: read().day.pickups.map((p) => (p.id === id ? { ...p, answer, answeredAt } : p)),
    });
  }

  const family: FamilyGateway = {
    async today() {
      await wait();
      const { day } = read();
      const { id } = me().person;
      const others = GUARDIANS.filter((g) => g.id !== id).map(
        (g) => `${g.fullName} (${g.relationship})`,
      );
      return {
        students: STUDENTS.map((student) => ({
          student,
          enteredAt: day.entries[student.id] ?? null,
          pickup: day.pickups.find((p) => p.studentId === student.id) ?? null,
          allowed: ['tú', ...others, ...FREQUENT_ADULTS],
        })),
        attempts: day.attempts,
        reminders: day.reminders.map((r) => reminderFor(r, id)),
      };
    },
    async confirmPickup(id) {
      await wait();
      answerPickup(id, 'RECOGNIZED');
    },
    async reportPickup(id) {
      await wait();
      answerPickup(id, 'NOT_RECOGNIZED');
    },
    async markAttemptSeen(id) {
      writeDay({
        attempts: read().day.attempts.map((a) => (a.id === id ? { ...a, seen: true } : a)),
      });
    },
    async answerReminder(id) {
      await wait();
      const { person } = me();
      writeDay({
        reminders: read().day.reminders.map((r) =>
          r.id === id ? { ...r, answers: { ...r.answers, [person.id]: clock.now() } } : r,
        ),
      });
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };

  const faces: FaceGateway = {
    async captureSettings() {
      await wait();
      return CAPTURE_SETTINGS;
    },
    async submit(submission) {
      await wait();
      photos = submission.photos;
      const face = { status: 'IN_REVIEW', submittedAt: clock.now(), rejectedReason: null } as const;
      writeAccount(me().person.id, { face });
    },
    photos: async () => photos,
    async erase() {
      await wait();
      photos = {};
      const face = { status: 'NOT_REGISTERED', submittedAt: null, rejectedReason: null } as const;
      writeAccount(me().person.id, { face });
    },
  };

  // ---------- Demo panel ----------

  const notify = (notice: DeviceNotice) => void notifier.show(notice, delay);
  const student = (id: string) => {
    const found = STUDENTS.find((s) => s.id === id);
    if (!found) throw new Error('Unknown student.');
    return found;
  };
  const pronoun = (id: string) => (student(id).feminine ? 'La' : 'Lo');

  const controls: DemoControls = {
    enter(id) {
      const at = clock.now();
      const { day } = read();
      writeDay({
        entries: { ...day.entries, [id]: at },
        pickups: day.pickups.filter((p) => p.studentId !== id),
        reminders: day.reminders.filter((r) => r.studentId !== id),
      });
      notify({
        title: `${student(id).firstName} entró al colegio`,
        body: `${timeOf(at)}, ${SCHOOL.door}.`,
        url: '/',
        tag: `entrada-${id}`,
      });
    },
    exit(id, method) {
      const at = clock.now();
      const { day } = read();
      const by =
        method === 'CODE'
          ? { by: 'Miguel Torres', relationship: null }
          : { by: 'Ana Rojas', relationship: 'mamá' };
      const pickup: Pickup = {
        id: newId(),
        studentId: id,
        at,
        ...by,
        method,
        answer: null,
        answeredAt: null,
      };
      writeDay({
        entries: { [id]: at, ...day.entries },
        pickups: [...day.pickups.filter((p) => p.studentId !== id), pickup],
      });
      const who = by.relationship ? `${by.by} (${by.relationship})` : by.by;
      // No photo: it would be visible on the locked screen. It is inside the app.
      notify({
        title: `${student(id).firstName} salió del colegio`,
        body: `${timeOf(at)}. ${pronoun(id)} recogió ${who}. Toca para ver la foto.`,
        url: `/salida/${pickup.id}`,
        tag: `salida-${pickup.id}`,
      });
    },
    attempt(id) {
      const attempt = { id: newId(), studentId: id, at: clock.now(), seen: false };
      writeDay({ attempts: [...read().day.attempts, attempt] });
      const { firstName } = student(id);
      notify({
        title: 'Intento de recojo no autorizado',
        body: `Una persona no registrada intentó recoger a ${firstName}. ${firstName} sigue en el colegio con el personal.`,
        url: `/intento/${attempt.id}`,
        tag: `intento-${attempt.id}`,
      });
    },
    remind(id) {
      const reminder = { id: newId(), studentId: id, at: clock.now(), answers: {} };
      const { day } = read();
      writeDay({
        entries: { [id]: reminder.at, ...day.entries },
        pickups: day.pickups.filter((p) => p.studentId !== id),
        reminders: [...day.reminders.filter((r) => r.studentId !== id), reminder],
      });
      notify({
        title: `${student(id).firstName} sigue en el colegio`,
        body: `Su salida fue a las ${student(id).exitTime}. Toca para responder.`,
        url: `/recordatorio/${reminder.id}`,
        tag: `recordatorio-${reminder.id}`,
      });
    },
    resolveFace(approved) {
      const { session } = read();
      if (!session || guardian(session).account.face.status !== 'IN_REVIEW') return;
      const { face } = guardian(session).account;
      writeAccount(session, {
        face: approved
          ? { ...face, status: 'ACTIVE' }
          : { ...face, status: 'REJECTED', rejectedReason: 'Una de las fotos salió borrosa.' },
      });
      notify({
        title: approved ? 'Tu rostro ya está activo' : 'Repite el registro de tu rostro',
        body: approved
          ? 'La puerta ya puede reconocerte.'
          : 'El colegio no pudo aprobar tus fotos. Toca para ver el motivo.',
        url: '/mi-rostro',
        tag: 'mi-rostro',
      });
    },
    setDelay(seconds) {
      delay = seconds;
    },
    reset() {
      photos = {};
      slot.clear();
    },
  };

  return { account, family, faces, controls };
}
