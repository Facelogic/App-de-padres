/**
 * The whole server, inside the browser, with the rules of the backend's parents' portal
 * (docs/portal-padres.md). Data lives in localStorage so it survives closing the app. The
 * password is stored as typed: this is a demo, the real one is hashed on the server.
 */
import type {
  AccountGateway,
  Clock,
  CodesGateway,
  DeviceNotice,
  FaceGateway,
  FamilyGateway,
  HistoryGateway,
  MessagesGateway,
  NewPerson,
  Notifier,
  PeopleGateway,
} from '@/application/ports';
import { fail, ok } from '@/application/shared/result';
import { RECOMMENDED_CAPTURE, captureSettings } from '@/domain/face/capture-settings';
import type {
  Attempt,
  Consents,
  Pickup,
  Profile,
  StudentState,
  ValidationMethod,
} from '@/domain/family/family';
import { firstWord } from '@/domain/family/family';
import {
  activeCodes,
  isValidFor,
  type HistoryDay,
  type PickupCode,
  type PickupPerson,
} from '@/domain/family/people';
import { isWellFormedEmail, normalizeCode } from '@/domain/security/credentials';
import {
  MS_PER_DAY,
  MS_PER_MINUTE,
  atTime,
  isoDateOf,
  startOfDay,
  timeOf,
  weekdayOf,
  type Instant,
} from '@/domain/time/time';
import { jsonSlot } from '../storage/json-slot';
import {
  DOCUMENT_TYPES,
  DOOR,
  GRANDMOTHER,
  GUARDIANS,
  MESSAGES,
  SAMPLE_PHOTO,
  SCHOOL,
  STUDENTS,
  type DemoGuardian,
} from './demo-data';

const INVITATION_TTL = 72 * 60 * MS_PER_MINUTE;
const MAX_INVITATION_FAILURES = 5;
const MAX_SIGN_IN_FAILURES = 5;
const SIGN_IN_LOCK = 15 * MS_PER_MINUTE;
/** The demo school's `codeValidity` is `FOUR_HOURS`. */
const CODE_TTL = 4 * 60 * MS_PER_MINUTE;
/** `GUARDIAN_PASSWORD_RESET_TTL_MINUTES`. */
const RESET_TTL = 60 * MS_PER_MINUTE;
/** The school's `intervalMinutes` between pickup reminders. */
const REMINDER_EVERY = 30 * MS_PER_MINUTE;
/** How long "Ya voy en camino" pauses them. */
const ON_MY_WAY_PAUSE = 30 * MS_PER_MINUTE;
/** The school's `codesPerStudentPerDay`. */
const CODES_PER_STUDENT_PER_DAY = 2;
const CODE_LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

interface Details {
  readonly name: string;
  readonly email: string;
  readonly phone: string | null;
}

interface AccountRow {
  readonly invitationSentAt: Instant;
  readonly invitationFailures: number;
  readonly password: string | null;
  readonly hasFace: boolean;
  readonly consents: Consents;
  readonly biometricSince: Instant | null;
  readonly signInFailures: number;
  readonly lockedUntil: Instant | null;
  /** What the guardian changed in Cuenta. */
  readonly details: Details | null;
  /** Message id → when "Enterado" was answered (0: only read). */
  readonly messages: Readonly<Record<string, Instant>>;
}

interface AdultRow {
  readonly id: string;
  readonly name: string;
  readonly documentTypeId: string;
  readonly document: string;
  readonly email: string | null;
  readonly phone: string | null;
  readonly relationship: string;
  readonly validUntil: string | null;
  readonly studentIds: readonly string[];
  readonly hasFace: boolean;
  readonly hasAccount: boolean;
}

interface DayRow {
  readonly start: Instant;
  readonly arrivals: Readonly<Record<string, Instant>>;
  readonly pickups: readonly Omit<Pickup, 'canAnswer' | 'canReport'>[];
  readonly attempts: readonly Attempt[];
  readonly reminders: readonly {
    readonly id: string;
    readonly studentId: string;
    readonly at: Instant;
    readonly answers: Readonly<Record<string, Instant>>;
  }[];
}

/** Change it when Database changes: data saved by an older version starts over. */
const SCHEMA = 2;

interface Database {
  readonly schema: number;
  readonly session: string | null;
  readonly accounts: Readonly<Record<string, AccountRow>>;
  readonly adults: readonly AdultRow[];
  readonly codes: readonly (PickupCode & { readonly guardianId: string })[];
  readonly day: DayRow;
}

export interface DemoControls {
  arrive(studentId: string): void;
  exit(studentId: string, method: ValidationMethod): void;
  attempt(studentId: string): void;
  remind(studentId: string): void;
  /** Seconds the notices wait, to lock the phone or leave the app meanwhile. */
  setDelay(seconds: number): void;
  /** The link of the last recovery email, while it works: the demo sends no email. */
  resetLink(): string | null;
  reset(): void;
}

export interface DemoBackend {
  readonly account: AccountGateway;
  readonly family: FamilyGateway;
  readonly faces: FaceGateway;
  readonly people: PeopleGateway;
  readonly codes: CodesGateway;
  readonly messages: MessagesGateway;
  readonly history: HistoryGateway;
  readonly controls: DemoControls;
}

const withRelationship = (name: string, relationship: string | null) =>
  relationship ? `${name} (${relationship})` : name;

/** As the API answers a refused request: the HTTP adapters turn the status into a reason. */
const refused = (status: number) => new Error(`${String(status)}: refused by the demo backend.`);

export function demoBackend(
  storage: Storage,
  clock: Clock,
  notifier: Pick<Notifier, 'show'>,
  latencyMs = 250,
): DemoBackend {
  const listeners = new Set<() => void>();
  let delay = 0;
  let sequence = 0;

  const newId = () => `${clock.now().toString(36)}${(sequence++).toString(36)}`;
  // Only the last link works, as in the API.
  const lastReset = jsonSlot<{
    readonly token: string;
    readonly guardianId: string;
    readonly expiresAt: Instant;
    readonly used?: boolean;
  } | null>(storage, 'parents.demo-reset', () => null);
  const liveReset = (token: string) => {
    const r = lastReset.read();
    if (!r || r.token !== token) return fail('WRONG' as const);
    if (r.used || clock.now() > r.expiresAt) return fail('EXPIRED' as const);
    return ok(r);
  };

  /** The wireframe's times, or a moment ago when that time has not come yet today. */
  function newDay(): DayRow {
    const now = clock.now();
    const moment = (time: string, minutesAgo: number) =>
      Math.max(startOfDay(now), Math.min(atTime(now, time), now - minutesAgo * MS_PER_MINUTE));
    return {
      start: startOfDay(now),
      arrivals: { lucas: moment('07:28', 20), sofia: moment('07:41', 12) },
      pickups: [
        {
          id: 'salida-lucas',
          studentId: 'lucas',
          at: moment('13:34', 2),
          by: 'Ana Rojas',
          relationship: 'Madre',
          method: 'FACE',
          place: DOOR,
          photoUrl: SAMPLE_PHOTO,
          answer: null,
        },
      ],
      attempts: [],
      reminders: [],
    };
  }

  const newDatabase = (): Database => {
    const now = clock.now();
    const read = Object.fromEntries(
      MESSAGES.filter((m) => m.read).map((m) => [m.id, m.acknowledged ? now : 0]),
    );
    return {
      schema: SCHEMA,
      session: null,
      accounts: Object.fromEntries(
        GUARDIANS.map((g) => [
          g.id,
          {
            invitationSentAt: now,
            invitationFailures: 0,
            password: null,
            hasFace: g.hasFace,
            consents: { biometric: g.hasFace, imageUse: false, receivesPhotos: true },
            biometricSince: g.hasFace ? now - 10 * MS_PER_DAY : null,
            signInFailures: 0,
            lockedUntil: null,
            details: null,
            messages: read,
          },
        ]),
      ),
      adults: [
        {
          ...GRANDMOTHER,
          validUntil: `${isoDateOf(now).slice(0, 4)}-12-31`,
          studentIds: STUDENTS.map((s) => s.id),
          hasAccount: false,
        },
      ],
      codes: [],
      day: newDay(),
    };
  };

  const slot = jsonSlot<Database>(storage, 'parents.demo', newDatabase);
  // Saved at once, so the invitations keep the date they were sent. Data of an older version of
  // the demo (without the fields this one reads) is replaced.
  const saved = slot.read() as Partial<Database>;
  slot.write(saved.schema === SCHEMA ? (saved as Database) : newDatabase());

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

  function row(id: string): AccountRow {
    const found = read().accounts[id];
    if (!found) throw new Error('Unknown guardian.');
    return found;
  }
  function writeAccount(id: string, change: Partial<AccountRow>) {
    write({ accounts: { ...read().accounts, [id]: { ...row(id), ...change } } });
  }
  function me(): DemoGuardian {
    const { session } = read();
    const person = GUARDIANS.find((g) => g.id === session);
    if (!person) throw new Error('401: no session.');
    return person;
  }
  const detailsOf = (g: DemoGuardian): Details =>
    row(g.id).details ?? { name: g.name, email: g.email, phone: g.phone };

  function profileOf(g: DemoGuardian): Profile {
    const r = row(g.id);
    const details = detailsOf(g);
    return {
      guardianId: g.id,
      name: details.name,
      firstName: firstWord(details.name),
      email: details.email,
      phone: details.phone,
      documentType: 'DNI',
      document: g.document,
      school: SCHOOL,
      children: STUDENTS.map((s) => ({
        id: s.id,
        firstName: s.firstName,
        fullName: s.fullName,
        relationship: g.relationship,
        canManage: true,
      })),
      face: { status: r.hasFace ? 'ACTIVE' : 'NOT_REGISTERED' },
      consents: r.consents,
      biometricSince: r.biometricSince,
    };
  }

  /** The invitation of that document, if the code is right and still valid. */
  function checkInvitation(document: string, code: string) {
    const person = GUARDIANS.find((g) => g.document === document);
    if (!person) return fail('WRONG' as const);
    const r = row(person.id);
    const expired = clock.now() - r.invitationSentAt > INVITATION_TTL;
    if (r.password !== null || expired || r.invitationFailures >= MAX_INVITATION_FAILURES) {
      return fail('EXPIRED' as const);
    }
    if (normalizeCode(code) !== person.invitation) {
      writeAccount(person.id, { invitationFailures: r.invitationFailures + 1 });
      return fail('WRONG' as const);
    }
    return ok(person);
  }

  const account: AccountGateway = {
    async current() {
      await wait();
      const { session } = read();
      return session ? profileOf(me()) : null;
    },
    async validateInvitation(document, code) {
      await wait();
      const checked = checkInvitation(document, code);
      if (!checked.ok) return checked;
      const p = checked.value;
      return ok({
        document: p.document,
        code: normalizeCode(code),
        name: detailsOf(p).name,
        email: detailsOf(p).email,
        school: SCHOOL.name,
        expiresAt: row(p.id).invitationSentAt + INVITATION_TTL,
      });
    },
    async createAccount(invitation, password) {
      await wait();
      if (password.length < 8) return fail('TOO_SHORT');
      const checked = checkInvitation(invitation.document, invitation.code);
      if (!checked.ok) return checked;
      writeAccount(checked.value.id, { password });
      return ok(null);
    },
    async signIn(email, password) {
      await wait();
      const person = GUARDIANS.find((g) => detailsOf(g).email === email.toLowerCase());
      if (!person) return fail('WRONG');
      const r = row(person.id);
      if (r.lockedUntil !== null && clock.now() < r.lockedUntil) return fail('LOCKED');
      if (r.password === null || r.password !== password) {
        const failures = r.signInFailures + 1;
        const locked = failures >= MAX_SIGN_IN_FAILURES;
        writeAccount(person.id, {
          signInFailures: locked ? 0 : failures,
          lockedUntil: locked ? clock.now() + SIGN_IN_LOCK : null,
        });
        return fail(locked ? 'LOCKED' : 'WRONG');
      }
      writeAccount(person.id, { signInFailures: 0, lockedUntil: null });
      write({ session: person.id });
      return ok(profileOf(person));
    },
    async signOut() {
      await wait();
      write({ session: null });
    },
    async forgotPassword(email) {
      await wait();
      if (!isWellFormedEmail(email)) return fail('INVALID');
      const person = GUARDIANS.find((g) => detailsOf(g).email === email.trim().toLowerCase());
      // Only accounts get a link; the answer is the same either way.
      if (person && row(person.id).password !== null) {
        const bytes = crypto.getRandomValues(new Uint8Array(16));
        lastReset.write({
          token: [...bytes].map((b) => b.toString(16).padStart(2, '0')).join(''),
          guardianId: person.id,
          expiresAt: clock.now() + RESET_TTL,
        });
      }
      return ok(null);
    },
    async validateResetLink(token) {
      await wait();
      const live = liveReset(token);
      if (!live.ok) return live;
      const person = GUARDIANS.find((g) => g.id === live.value.guardianId);
      if (!person) return fail('WRONG');
      const { name, email } = detailsOf(person);
      return ok({ token, name, email, expiresAt: live.value.expiresAt });
    },
    async resetPassword(link, password) {
      await wait();
      if (password.length < 8) return fail('TOO_SHORT');
      const live = liveReset(link.token);
      if (!live.ok) return live;
      writeAccount(live.value.guardianId, { password, signInFailures: 0, lockedUntil: null });
      lastReset.write({ ...live.value, used: true });
      // Every session of the account closes.
      if (read().session === live.value.guardianId) write({ session: null });
      return ok(null);
    },
    async updateConsents(change) {
      await wait();
      const { id } = me();
      const r = row(id);
      const consents = { ...r.consents, ...change };
      writeAccount(id, {
        consents,
        biometricSince: consents.biometric ? (r.biometricSince ?? clock.now()) : null,
        // Withdrawing the biometric consent deletes the face, as the backend does.
        ...(change.biometric === false ? { hasFace: false } : {}),
      });
      return profileOf(me());
    },
    async updateDetails(details) {
      await wait();
      const person = me();
      const email = details.email.trim().toLowerCase();
      const name = details.name.trim();
      const phone = details.phone?.trim() || null;
      if (!name || name.length > 120 || !isWellFormedEmail(email)) return fail('INVALID');
      if (phone && !/^\+?\d{6,15}$/.test(phone)) return fail('INVALID');
      if (GUARDIANS.some((g) => g.id !== person.id && detailsOf(g).email === email)) {
        return fail('EMAIL_TAKEN');
      }
      writeAccount(person.id, { details: { name, email, phone } });
      return ok(profileOf(person));
    },
  };

  /** Adults who may pick the student up today. */
  const adultsOf = (studentId: string) => {
    const today = isoDateOf(clock.now());
    return read().adults.filter(
      (a) => a.studentIds.includes(studentId) && (a.validUntil === null || a.validUntil >= today),
    );
  };

  /** As the API: only an entry registered today puts the student in school. */
  function stateOf(studentId: string, exitTime: string): StudentState {
    const { day } = read();
    const now = clock.now();
    if (day.pickups.some((p) => p.studentId === studentId)) return 'PICKED_UP';
    if (day.arrivals[studentId] === undefined) return 'OUT_OF_SCHEDULE';
    return now >= atTime(now, exitTime) ? 'PENDING_PICKUP' : 'IN_SCHOOL';
  }

  const family: FamilyGateway = {
    async today() {
      await wait();
      const { day } = read();
      const person = me();
      const others = GUARDIANS.filter((g) => g.id !== person.id).map((g) =>
        withRelationship(detailsOf(g).name, g.relationship),
      );
      return {
        students: STUDENTS.map(({ classroom, entryTime, exitTime, ...student }) => {
          const arrived = day.arrivals[student.id];
          const pickup = day.pickups.find((p) => p.studentId === student.id);
          return {
            student: { ...student, classroom, relationship: person.relationship, canManage: true },
            state: stateOf(student.id, exitTime),
            entryTime,
            exitTime,
            arrivalTime: arrived === undefined ? null : timeOf(arrived),
            pickup: pickup
              ? {
                  ...pickup,
                  canAnswer: pickup.answer !== 'NOT_RECOGNIZED',
                  canReport: pickup.answer !== 'NOT_RECOGNIZED',
                }
              : null,
            allowed: [
              'tú',
              ...others,
              ...adultsOf(student.id).map((a) => withRelationship(a.name, a.relationship)),
            ],
          };
        }),
        attempts: day.attempts,
        reminders: day.reminders.map((r) => ({
          id: r.id,
          studentId: r.studentId,
          at: r.at,
          recipients: GUARDIANS.map((g) => ({
            name: detailsOf(g).name,
            relationship: g.relationship,
            isMe: g.id === person.id,
            sentAt: r.at,
          })),
          onMyWay: GUARDIANS.flatMap((g) => {
            const at = r.answers[g.id];
            return at === undefined
              ? []
              : [
                  {
                    name: detailsOf(g).name,
                    relationship: g.relationship,
                    isMe: g.id === person.id,
                    at,
                    pausedUntil: at + ON_MY_WAY_PAUSE,
                  },
                ];
          }),
          canAnswer: true,
          // The school repeats it every 30 minutes; each answer pauses it.
          nextAt: Math.max(
            r.at + REMINDER_EVERY,
            ...Object.values(r.answers).map((at) => at + ON_MY_WAY_PAUSE),
          ),
        })),
      };
    },
    async rectify(pickup, authorized) {
      await wait();
      // As the API: nothing changes while the report is open, and nobody closes it in the demo.
      const saved = read().day.pickups.find((p) => p.id === pickup.id);
      if (saved?.answer === 'NOT_RECOGNIZED') return fail('ALREADY_REPORTED');
      const answer = authorized ? 'RECOGNIZED' : 'NOT_RECOGNIZED';
      writeDay({
        pickups: read().day.pickups.map((p) => (p.id === pickup.id ? { ...p, answer } : p)),
      });
      return ok(null);
    },
    async markAttemptSeen(id) {
      writeDay({
        attempts: read().day.attempts.map((a) => (a.id === id ? { ...a, seen: true } : a)),
      });
    },
    async answerReminder({ id, studentId }) {
      await wait();
      const person = me();
      const { day } = read();
      if (day.pickups.some((p) => p.studentId === studentId)) return fail('CLOSED');
      writeDay({
        reminders: day.reminders.map((r) =>
          // Repeating it starts another pause.
          r.id === id ? { ...r, answers: { ...r.answers, [person.id]: clock.now() } } : r,
        ),
      });
      return ok(null);
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };

  const faces: FaceGateway = {
    async captureSettings() {
      await wait();
      return captureSettings(RECOMMENDED_CAPTURE, 1);
    },
    async submit() {
      await wait();
      const { id } = me();
      if (!row(id).consents.biometric) throw new Error('400: biometric consent missing.');
      // As the backend: the face is active at once, without a review.
      writeAccount(id, { hasFace: true });
    },
  };

  const typeOf = (id: string) => DOCUMENT_TYPES.find((t) => t.id === id);
  const today = () => isoDateOf(clock.now());

  function isValidPerson(p: NewPerson) {
    return (
      p.name.trim().length > 0 &&
      p.relationship.trim().length > 0 &&
      isWellFormedEmail(p.email) &&
      isValidFor(typeOf(p.documentTypeId), p.document) &&
      (p.validUntil === null || p.validUntil >= today())
    );
  }

  const people: PeopleGateway = {
    async documentTypes() {
      await wait();
      return DOCUMENT_TYPES;
    },
    async list(studentIds) {
      await wait();
      const person = me();
      const tutors: PickupPerson[] = GUARDIANS.map((g) => ({
        id: g.id,
        type: 'TUTOR',
        name: detailsOf(g).name,
        relationship: g.relationship,
        isMe: g.id === person.id,
        document: g.document,
        email: detailsOf(g).email,
        validUntil: null,
        expired: false,
        hasAccount: row(g.id).password !== null,
        hasFace: row(g.id).hasFace,
        studentIds: STUDENTS.map((s) => s.id).filter((id) => studentIds.includes(id)),
      }));
      const adults: PickupPerson[] = read()
        .adults.filter((a) => a.studentIds.some((id) => studentIds.includes(id)))
        .map((a) => ({
          id: a.id,
          type: 'AUTHORIZED',
          name: a.name,
          relationship: a.relationship,
          isMe: false,
          document: a.document,
          email: a.email,
          validUntil: a.validUntil,
          expired: a.validUntil !== null && a.validUntil < today(),
          hasAccount: a.hasAccount,
          hasFace: a.hasFace,
          studentIds: a.studentIds.filter((id) => studentIds.includes(id)),
        }));
      return [...tutors, ...adults];
    },
    async add(studentId, p) {
      await wait();
      me();
      if (!isValidPerson(p)) return fail('INVALID');
      if (GUARDIANS.some((g) => g.document === p.document)) return fail('EXISTS');
      const { adults } = read();
      const known = adults.find((a) => a.document === p.document);
      if (known) {
        if (known.studentIds.includes(studentId) || known.documentTypeId !== p.documentTypeId) {
          return fail('EXISTS');
        }
        // As the backend: someone the school knows is linked as they are, without a new code.
        write({
          adults: adults.map((a) =>
            a.id === known.id ? { ...a, studentIds: [...a.studentIds, studentId] } : a,
          ),
        });
        return ok('NOT_NEEDED');
      }
      write({
        adults: [
          ...adults,
          {
            id: newId(),
            name: p.name.trim(),
            documentTypeId: p.documentTypeId,
            document: p.document,
            email: p.email.trim().toLowerCase(),
            phone: p.phone,
            relationship: p.relationship.trim(),
            validUntil: p.validUntil,
            studentIds: [studentId],
            hasFace: false,
            hasAccount: false,
          },
        ],
      });
      return ok('SENT');
    },
    async remove(studentId, personId) {
      await wait();
      me();
      if (GUARDIANS.some((g) => g.id === personId)) throw refused(403);
      write({
        adults: read()
          .adults.map((a) =>
            a.id === personId
              ? { ...a, studentIds: a.studentIds.filter((id) => id !== studentId) }
              : a,
          )
          .filter((a) => a.studentIds.length > 0),
      });
    },
  };

  function newCode() {
    const values = crypto.getRandomValues(new Uint32Array(8));
    return [...values].map((v) => CODE_LETTERS[v % CODE_LETTERS.length] ?? 'A').join('');
  }

  const codes: CodesGateway = {
    async create(studentId, recipient) {
      await wait();
      const person = me();
      const document = recipient.document;
      if (!recipient.name.trim() || !isValidFor(recipient.documentType, document)) {
        return fail('INVALID');
      }
      const now = clock.now();
      const { codes: all } = read();
      const todays = all.filter((c) => c.studentId === studentId && c.createdAt >= startOfDay(now));
      if (todays.length >= CODES_PER_STUDENT_PER_DAY) return fail('LIMIT');
      const code = {
        id: newId(),
        guardianId: person.id,
        studentId,
        code: newCode(),
        recipientName: recipient.name.trim(),
        documentType: recipient.documentType.name,
        recipientDocument: document,
        createdAt: now,
        expiresAt: now + CODE_TTL,
        requestedBy: null,
        canRevoke: true,
      };
      write({ codes: [...all.filter((c) => c.expiresAt > now - MS_PER_DAY), code] });
      return ok<PickupCode>(code);
    },
    async mine() {
      await wait();
      const person = me();
      return activeCodes(
        read().codes.filter((c) => c.guardianId === person.id),
        clock.now(),
      );
    },
    async revoke(code) {
      await wait();
      const { codes: all } = read();
      // A revoked code stops counting for the day's limit, as in the API.
      if (!all.some((c) => c.id === code.id && c.expiresAt > clock.now())) return fail('GONE');
      write({ codes: all.filter((c) => c.id !== code.id) });
      return ok(null);
    },
  };

  const messages: MessagesGateway = {
    async list() {
      await wait();
      const state = row(me().id).messages;
      const now = clock.now();
      return MESSAGES.map((m) => {
        const answered = state[m.id];
        return {
          id: m.id,
          from: 'Administración',
          audience: m.audience,
          at: Math.min(atTime(now - m.daysAgo * MS_PER_DAY, m.time), now - 30 * MS_PER_MINUTE),
          title: m.title,
          paragraphs: m.paragraphs,
          important: m.important,
          askAcknowledgement: m.askAcknowledgement,
          read: answered !== undefined,
          acknowledgedAt: answered ? answered : null,
        };
      });
    },
    async unread() {
      const state = row(me().id).messages;
      return MESSAGES.filter((m) => state[m.id] === undefined).length;
    },
    async markRead(id) {
      const person = me();
      const state = row(person.id).messages;
      if (state[id] === undefined) writeAccount(person.id, { messages: { ...state, [id]: 0 } });
    },
    async acknowledge(id) {
      await wait();
      const person = me();
      writeAccount(person.id, { messages: { ...row(person.id).messages, [id]: clock.now() } });
    },
  };

  /** Past school days follow a pattern; today is the day's real data. */
  const history: HistoryGateway = {
    async days(studentId) {
      await wait();
      me();
      const index = STUDENTS.findIndex((s) => s.id === studentId);
      const student = STUDENTS[index];
      if (!student) return [];
      const now = clock.now();
      const { day } = read();
      const days: HistoryDay[] = [];
      for (let i = 0; i < 30; i++) {
        const start = startOfDay(now) - i * MS_PER_DAY;
        const weekday = weekdayOf(start);
        if (weekday === 'sábado' || weekday === 'domingo') continue;
        if (i === 0) {
          const arrived = day.arrivals[studentId];
          const pickup = day.pickups.find((p) => p.studentId === studentId);
          if (arrived === undefined) continue;
          days.push({
            day: start,
            entry: { at: arrived, by: 'Carlos Rojas', relationship: 'Padre' },
            exit: pickup
              ? {
                  at: pickup.at,
                  by: pickup.by,
                  relationship: pickup.relationship,
                  pickupId: pickup.id,
                  method: pickup.method,
                  photoUrl: pickup.photoUrl,
                }
              : null,
          });
          continue;
        }
        const turn = i + index * 3;
        if (turn % 11 === 4) {
          days.push({ day: start, entry: null, exit: null });
          continue;
        }
        // Now and then nobody registers the exit.
        const exitMissing = turn % 13 === 6;
        const dropper = turn % 2 === 0 ? GUARDIANS[0] : GUARDIANS[1];
        const [by, relationship, method] =
          turn % 7 === 2
            ? ['Miguel Torres', null, 'CODE' as const]
            : turn % 5 === 1
              ? ['Rosa Díaz', 'Abuela', 'FACE' as const]
              : turn % 3 === 0
                ? ['Carlos Rojas', 'Padre', 'DOCUMENT' as const]
                : ['Ana Rojas', 'Madre', 'FACE' as const];
        days.push({
          day: start,
          entry: {
            at: atTime(start, student.entryTime) - ((turn * 7) % 20) * MS_PER_MINUTE,
            by: dropper?.name ?? null,
            relationship: dropper?.relationship ?? null,
          },
          exit: exitMissing
            ? null
            : {
                at: atTime(start, student.exitTime) + ((turn * 5) % 14) * MS_PER_MINUTE,
                by,
                relationship,
                pickupId: `historial-${studentId}-${String(i)}`,
                method,
                photoUrl: SAMPLE_PHOTO,
              },
        });
      }
      return days;
    },
  };

  // ---------- Demo panel ----------

  const notify = (notice: DeviceNotice) => void notifier.show(notice, delay);
  const student = (id: string) => {
    const found = STUDENTS.find((s) => s.id === id);
    if (!found) throw new Error('Unknown student.');
    return found;
  };

  const controls: DemoControls = {
    arrive(id) {
      const at = clock.now();
      const { day } = read();
      writeDay({
        arrivals: { ...day.arrivals, [id]: at },
        pickups: day.pickups.filter((p) => p.studentId !== id),
        reminders: day.reminders.filter((r) => r.studentId !== id),
      });
      notify({
        title: `${student(id).firstName} entró al colegio`,
        body: `${timeOf(at)}, ${DOOR.toLowerCase()}.`,
        url: '/',
        tag: `entrada-${id}`,
      });
    },
    exit(id, method) {
      const at = clock.now();
      const { day, codes: all } = read();
      // With a code, whoever the latest code of the student is for.
      const code = activeCodes(
        all.filter((c) => c.studentId === id),
        at,
      )[0];
      const by =
        method === 'CODE'
          ? { by: code?.recipientName ?? 'Miguel Torres', relationship: null }
          : { by: 'Ana Rojas', relationship: 'Madre' };
      const pickup: DayRow['pickups'][number] = {
        id: newId(),
        studentId: id,
        at,
        ...by,
        method,
        place: DOOR,
        photoUrl: SAMPLE_PHOTO,
        answer: null,
      };
      write({
        // The code is used once.
        codes: code ? all.filter((c) => c.id !== code.id) : all,
        day: {
          ...day,
          arrivals: { [id]: at, ...day.arrivals },
          pickups: [...day.pickups.filter((p) => p.studentId !== id), pickup],
        },
      });
      // No photo: it would be visible on the locked screen. It is inside the app.
      notify({
        title: `${student(id).firstName} salió del colegio`,
        body: `${timeOf(at)}. Recogido por ${withRelationship(by.by, by.relationship)}. Toca para ver la foto.`,
        url: `/salida/${pickup.id}`,
        tag: `salida-${pickup.id}`,
      });
    },
    attempt(id) {
      const attempt = { id: newId(), studentId: id, at: clock.now(), by: null, seen: false };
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
        arrivals: { [id]: reminder.at, ...day.arrivals },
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
    setDelay(seconds) {
      delay = seconds;
    },
    resetLink() {
      const r = lastReset.read();
      return r && !r.used && clock.now() <= r.expiresAt ? `/recuperar#token=${r.token}` : null;
    },
    reset() {
      slot.clear();
      lastReset.clear();
    },
  };

  return { account, family, faces, people, codes, messages, history, controls };
}
