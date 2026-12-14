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
import type { PickupAnswer, Profile } from '@/domain/family/family';
import { activeCodes, type PickupCode } from '@/domain/family/people';
import { jsonSlot } from '../storage/json-slot';
import { statusOf, type ApiClient } from './api-client';
import { guardianPortalApi } from './guardian-portal-api';
import {
  toCaptureSettings,
  toChild,
  toDocumentType,
  toEnrollmentRequest,
  toInvitation,
  toMeUpdate,
  toNewGuardian,
  toPickupPerson,
  toProfile,
  toStudentDay,
} from './guardian-portal-mappers';

const OUTCOME = { true: 'SENT', false: 'FAILED', null: 'NOT_NEEDED' } as const;

export function httpGateways(client: ApiClient, storage: Storage, now = () => Date.now()) {
  const api = guardianPortalApi(client);
  // The API does not return the parent's answer to a pickup: this device remembers it.
  const answers = jsonSlot<Record<string, PickupAnswer>>(storage, 'parents.answers', () => ({}));
  // The API returns a pickup code only once (it keeps its hash): this device remembers it.
  const codesMade = jsonSlot<PickupCode[]>(storage, 'parents.codes', () => []);

  async function profile(): Promise<Profile> {
    const [me, students] = await Promise.all([api.me(), api.students()]);
    return toProfile(me, students);
  }

  const account: AccountGateway = {
    async current() {
      try {
        return await profile();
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
      return ok(await profile());
    },
    async signOut() {
      codesMade.clear();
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
  };

  const family: FamilyGateway = {
    async today() {
      const [me, students] = await Promise.all([api.me(), api.students()]);
      const days = await Promise.all(
        students.map(async (link) => {
          const status = await api.status(link.studentId);
          const detail = status.pickup
            ? await api.statusDetail(link.studentId).catch(() => null)
            : null;
          const answer = status.pickup ? (answers.read()[status.pickup.pickupId] ?? null) : null;
          return toStudentDay(status, toChild(link), me.guardianId, detail, answer);
        }),
      );
      // Unauthorized attempts and reminders are not in the API yet.
      return { students: days, attempts: [], reminders: [] };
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
    markAttemptSeen: async () => {},
    answerReminder: async () => {},
    subscribe() {
      // Without push yet, the screens reload when the app comes back to the front.
      return () => {};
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
    mine: async () => activeCodes(codesMade.read(), now()),
  };

  // Not in the API yet: the screens say so.
  const messages: MessagesGateway = {
    list: async () => null,
    markRead: async () => {},
    acknowledge: async () => {},
  };
  const history: HistoryGateway = { days: async () => null };

  return { account, family, faces, people, codes, messages, history, api };
}
