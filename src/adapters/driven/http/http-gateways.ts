/** The app's ports over the parents' portal API. */
import type {
  AccountGateway,
  CodesGateway,
  FaceGateway,
  FamilyGateway,
  HistoryGateway,
  InvitationOutcome,
  MessagesGateway,
  PeopleGateway,
} from '@/application/ports';
import { CaptureRulesUnavailableError, SessionExpiredError } from '@/application/shared/errors';
import { fail, ok } from '@/application/shared/result';
import type { Attempt, PickupAnswer, Profile, Reminder } from '@/domain/family/family';
import { activeCodes, type PickupCode } from '@/domain/family/people';
import { MS_PER_DAY, isoDateOf, type Instant } from '@/domain/time/time';
import { webPush } from '../device/web-push';
import { jsonSlot } from '../storage/json-slot';
import { statusOf, type ApiClient } from './api-client';
import { guardianPortalApi, type DayRange } from './guardian-portal-api';
import {
  answerOf,
  toAttempt,
  toCaptureSettings,
  toChild,
  toDocumentType,
  toEnrollmentRequest,
  toHistoryDays,
  toInvitation,
  toMeUpdate,
  toNewGuardian,
  toPickupCode,
  toPickupPerson,
  toProfile,
  toReminder,
  toStudentDay,
} from './guardian-portal-mappers';

const OUTCOME = { true: 'SENT', false: 'FAILED', null: 'NOT_NEEDED' } as const;

export function httpGateways(client: ApiClient, storage: Storage, now = () => Date.now()) {
  const api = guardianPortalApi(client);
  // The API does not return the parent's answer to a pickup: this device remembers it.
  const answers = jsonSlot<Record<string, PickupAnswer>>(storage, 'parents.answers', () => ({}));
  // The API returns a pickup code only once (it keeps its hash): this device remembers it.
  const codesMade = jsonSlot<PickupCode[]>(storage, 'parents.codes', () => []);
  // Opened on this device: the API only knows it when the notice reached this guardian.
  const attemptsSeen = jsonSlot<Record<string, true>>(storage, 'parents.attempts-seen', () => ({}));
  // "Ya voy en camino" has no route in the API yet: this device remembers it.
  const remindersAnswered = jsonSlot<Record<string, Instant>>(
    storage,
    'parents.reminders-answered',
    () => ({}),
  );
  // The notices behind the day's attempts (pickupId → notice), to mark them read when opened.
  const attemptNotices = new Map<string, { readonly id: string; readonly read: boolean }>();
  const reminderNotices = new Set<string>();

  const push = webPush({
    publicKey: () => api.pushKey(),
    save: (subscription) => api.subscribePush(subscription),
    remove: (endpoint) => api.unsubscribePush(endpoint),
  });
  /** The server drops subscriptions that expire: each entry sends this device's again. */
  const keepPush = () => void push.enable().catch(() => false);

  /**
   * `GET /me` first: without a session it is the only call (one 401, not two); with one, the
   * students follow.
   */
  async function profile(): Promise<Profile> {
    const me = await api.me();
    return toProfile(me, await api.students());
  }

  /** From `days` days ago to today, in Lima, as the lists of the API filter them. */
  const lastDays = (days: number, pageSize: number): DayRange => ({
    dateFrom: isoDateOf(now() - (days - 1) * MS_PER_DAY),
    dateTo: isoDateOf(now()),
    pageSize,
  });

  /** Read state of the day's attempt notices; none when the list fails. */
  async function readAttemptNotices() {
    attemptNotices.clear();
    const list = await api
      .notifications({ type: 'UNAUTHORIZED_ALERT', pageSize: 50 })
      .catch(() => null);
    for (const n of list?.items ?? []) {
      if (n.pickupId) attemptNotices.set(n.pickupId, { id: n.id, read: n.read });
    }
  }

  const account: AccountGateway = {
    async current() {
      try {
        const found = await profile();
        keepPush();
        return found;
      } catch (e) {
        if (e instanceof SessionExpiredError) return null;
        throw e;
      }
    },
    async validateInvitation(document, code) {
      try {
        return ok(toInvitation(await api.validateInvitation(document, code), code));
      } catch (e) {
        if (statusOf(e) === 400) return fail('WRONG');
        if (statusOf(e) === 410) return fail('EXPIRED');
        throw e;
      }
    },
    async createAccount(invitation, password) {
      try {
        await api.createAccount(invitation.document, invitation.code, password);
        return ok(null);
      } catch (e) {
        if (statusOf(e) === 400) return fail(password.length < 8 ? 'TOO_SHORT' : 'WRONG');
        if (statusOf(e) === 409) return fail('EXISTS');
        if (statusOf(e) === 410) return fail('EXPIRED');
        throw e;
      }
    },
    async signIn(email, password) {
      try {
        await api.login(email, password);
      } catch (e) {
        if (statusOf(e) === 401 || statusOf(e) === 400) return fail('WRONG');
        if (statusOf(e) === 403) return fail('NOT_ALLOWED');
        if (statusOf(e) === 423) return fail('LOCKED');
        throw e;
      }
      keepPush();
      return ok(await profile());
    },
    async signOut() {
      codesMade.clear();
      attemptsSeen.clear();
      remindersAnswered.clear();
      // This device stops getting the notices of the account that leaves.
      await push.disable().catch(() => undefined);
      try {
        await api.logout();
      } catch (e) {
        // An ended session is already signed out.
        if (!(e instanceof SessionExpiredError)) throw e;
      }
    },
    async updateConsents(change) {
      const me = await api.updateMe(toMeUpdate(change));
      return toProfile(me, await api.students());
    },
    async updateDetails(details) {
      try {
        const me = await api.updateMe({
          name: details.name.trim(),
          email: details.email.trim(),
          phone: details.phone?.trim() || null,
        });
        return ok(toProfile(me, await api.students()));
      } catch (e) {
        if (statusOf(e) === 400) return fail('INVALID');
        if (statusOf(e) === 409) return fail('EMAIL_TAKEN');
        throw e;
      }
    },
    async forgotPassword(email) {
      try {
        await api.forgotPassword(email.trim());
        return ok(null);
      } catch (e) {
        if (statusOf(e) === 400) return fail('INVALID');
        if (statusOf(e) === 502) return fail('NOT_SENT');
        throw e;
      }
    },
    async validateResetLink(token) {
      try {
        const dto = await api.validateResetLink(token);
        return ok({ token, ...dto, expiresAt: Date.parse(dto.expiresAt) });
      } catch (e) {
        if (statusOf(e) === 400 || statusOf(e) === 404) return fail('WRONG');
        if (statusOf(e) === 410) return fail('EXPIRED');
        throw e;
      }
    },
    async resetPassword(link, password) {
      try {
        await api.resetPassword(link.token, password);
        return ok(null);
      } catch (e) {
        if (statusOf(e) === 400) return fail(password.length < 8 ? 'TOO_SHORT' : 'WRONG');
        if (statusOf(e) === 404) return fail('WRONG');
        if (statusOf(e) === 410) return fail('EXPIRED');
        throw e;
      }
    },
  };

  const family: FamilyGateway = {
    async today() {
      const [me, students] = await Promise.all([api.me(), api.students()]);
      const today = lastDays(1, 20);
      // Each extra list is optional: without it the day still shows.
      const results = await Promise.all(
        students.map(async (link) => {
          const status = await api.status(link.studentId);
          const pickupId = status.pickup?.pickupId ?? null;
          const known = pickupId ? answers.read()[pickupId] : undefined;
          const [detail, history, attempts, reminders] = await Promise.all([
            pickupId ? api.statusDetail(link.studentId).catch(() => null) : null,
            pickupId && !known ? api.history(link.studentId, today).catch(() => null) : null,
            link.canManage
              ? api.unauthorizedAttempts(link.studentId, today).catch(() => null)
              : null,
            api.reminders(link.studentId).catch(() => null),
          ]);
          const fromApi = history?.items.find((i) => i.pickupId === pickupId);
          const answer = known ?? (fromApi ? answerOf(fromApi) : null);
          const child = toChild(link);
          const reminder = reminders
            ? toReminder(reminders, link.studentId, {
                name: me.name,
                relationship: child.relationship,
                answeredAt: (id) => remindersAnswered.read()[id] ?? null,
              })
            : null;
          return {
            day: toStudentDay(status, child, me.guardianId, detail, answer),
            attempts: attempts?.items ?? [],
            reminder,
          };
        }),
      );
      if (results.some((r) => r.attempts.length > 0)) await readAttemptNotices();
      const seen = attemptsSeen.read();
      const attempts: Attempt[] = results.flatMap((r) =>
        r.attempts.map((a) =>
          toAttempt(
            a,
            r.day.student.id,
            seen[a.pickupId] === true || attemptNotices.get(a.pickupId)?.read === true,
          ),
        ),
      );
      const reminders = results.flatMap((r) => (r.reminder ? [r.reminder] : []));
      // Its id is the notice's when this guardian got it; otherwise "<student>-<number>".
      reminderNotices.clear();
      reminders
        .filter((r: Reminder) => !r.id.startsWith(`${r.studentId}-`))
        .forEach((r) => reminderNotices.add(r.id));
      return { students: results.map((r) => r.day), attempts, reminders };
    },
    async rectify(pickup, authorized) {
      try {
        await api.rectify(
          pickup.studentId,
          pickup.id,
          authorized,
          authorized ? undefined : 'No reconozco a esta persona',
        );
      } catch (e) {
        // 409: there is a pending alert for this pickup already, which is what was asked.
        if (statusOf(e) !== 409) throw e;
      }
      answers.write({
        ...answers.read(),
        [pickup.id]: authorized ? 'RECOGNIZED' : 'NOT_RECOGNIZED',
      });
    },
    async markAttemptSeen(id) {
      attemptsSeen.write({ ...attemptsSeen.read(), [id]: true });
      const notice = attemptNotices.get(id);
      if (notice && !notice.read) {
        await api.markNotificationRead(notice.id).catch(() => null);
        attemptNotices.set(id, { ...notice, read: true });
      }
    },
    async answerReminder(id) {
      remindersAnswered.write({ ...remindersAnswered.read(), [id]: now() });
      if (reminderNotices.has(id)) {
        await api.markNotificationRead(id).catch(() => null);
      }
    },
    subscribe(listener) {
      // A push that arrives with the app open: the service worker tells the page.
      if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return () => {};
      const onMessage = (event: MessageEvent<unknown>) => {
        if ((event.data as { type?: unknown } | null)?.type === 'notice') listener();
      };
      navigator.serviceWorker.addEventListener('message', onMessage);
      return () => navigator.serviceWorker.removeEventListener('message', onMessage);
    },
  };

  const faces: FaceGateway = {
    async captureSettings() {
      try {
        return toCaptureSettings(await api.faceParameters());
      } catch (e) {
        if (statusOf(e) === 403 || statusOf(e) === 404) throw new CaptureRulesUnavailableError();
        throw e;
      }
    },
    async submit(submission) {
      await api.enrollMe(toEnrollmentRequest(submission));
    },
  };

  const people: PeopleGateway = {
    async documentTypes() {
      return (await api.documentTypes()).map(toDocumentType);
    },
    async list(studentIds) {
      const me = await api.me();
      const lists = await Promise.all(
        studentIds.map(async (studentId) => {
          const [guardians, status] = await Promise.all([
            api.guardians(studentId),
            api.status(studentId).catch(() => null),
          ]);
          return guardians.map((g) => toPickupPerson(g, studentId, me.guardianId, status));
        }),
      );
      return lists.flat();
    },
    async add(studentId, person) {
      try {
        const { invitationSent } = await api.addGuardian(studentId, toNewGuardian(person));
        return ok<InvitationOutcome>(OUTCOME[String(invitationSent) as 'true' | 'false' | 'null']);
      } catch (e) {
        if (statusOf(e) === 400) return fail('INVALID');
        if (statusOf(e) === 409) return fail('EXISTS');
        throw e;
      }
    },
    async remove(studentId, personId) {
      await api.removeGuardian(studentId, personId);
    },
  };

  const codes: CodesGateway = {
    async create(studentId, recipient) {
      try {
        const dto = await api.createPickupCode(studentId, {
          recipientName: recipient.name.trim(),
          recipientDocumentTypeId: recipient.documentType.id,
          recipientDocument: recipient.document,
        });
        const code: PickupCode = {
          id: dto.id,
          studentId,
          code: dto.code,
          recipientName: dto.recipientName,
          documentType: recipient.documentType.name,
          recipientDocument: dto.recipientDocument,
          createdAt: now(),
          expiresAt: Date.parse(dto.expiresAt),
          requestedBy: null,
          canRevoke: true,
        };
        codesMade.write([...activeCodes(codesMade.read(), now()), code]);
        return ok(code);
      } catch (e) {
        if (statusOf(e) === 400) return fail('INVALID');
        if (statusOf(e) === 403) return fail('NOT_ALLOWED');
        if (statusOf(e) === 409) return fail('LIMIT');
        throw e;
      }
    },
    async mine() {
      const students = await api.students();
      const made = new Map(codesMade.read().map((c) => [c.id, c.code]));
      const lists = await Promise.all(
        students.map(async ({ studentId }) =>
          (await api.pickupCodes(studentId, 'VALID')).map((dto) =>
            toPickupCode(dto, studentId, made.get(dto.id) ?? null),
          ),
        ),
      );
      return activeCodes(lists.flat(), now());
    },
    async revoke(code) {
      try {
        await api.revokePickupCode(code.studentId, code.id);
      } catch (e) {
        if (statusOf(e) === 403) return fail('NOT_ALLOWED');
        if (statusOf(e) === 404 || statusOf(e) === 409) return fail('GONE');
        throw e;
      }
      codesMade.write(codesMade.read().filter((c) => c.id !== code.id));
      return ok(null);
    },
  };

  // The API has no messages from the school to the families: the screen says so.
  const messages: MessagesGateway = {
    list: async () => null,
    markRead: async () => {},
    acknowledge: async () => {},
  };
  const history: HistoryGateway = {
    async days(studentId) {
      const { items } = await api.history(studentId, lastDays(30, 100));
      return toHistoryDays(items);
    },
  };

  return { account, family, faces, people, codes, messages, history, push, api };
}
