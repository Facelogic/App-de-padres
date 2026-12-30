/** Every route of the parents' portal (`/api/guardian-portal`) the app uses, one function each. */
import type { ApiClient } from './api-client';
import type {
  AttemptItemDto,
  DocumentTypeDto,
  EnrollmentRequestDto,
  EnrollmentResultDto,
  FaceParametersDto,
  HistoryDayDto,
  InvitationDto,
  LoginDto,
  MeDto,
  MeUpdateDto,
  NewGuardianDto,
  NewGuardianResultDto,
  NotificationDto,
  NotificationsDto,
  OnMyWayDto,
  PageDto,
  PickupCodeDto,
  PickupCodeItemDto,
  PickupCodeRequestDto,
  PickupDetailDto,
  PushKeyDto,
  PushSubscriptionDto,
  RectifyDto,
  RemindersDto,
  ResetLinkDto,
  SchoolMessageDto,
  SchoolMessagesDto,
  StudentGuardianDto,
  StudentLinkDto,
  StudentStatusDto,
} from './guardian-portal-dto';

const PORTAL = '/guardian-portal';
const id = encodeURIComponent;

/** `?a=1&b=2`, without the empty values. */
function query(params: Readonly<Record<string, string | number | undefined>>): string {
  const pairs = Object.entries(params).filter(([, v]) => v !== undefined && v !== '');
  return pairs.length
    ? `?${pairs.map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`).join('&')}`
    : '';
}

/** `dateFrom` and `dateTo` ("YYYY-MM-DD", Lima, both included) and the page. */
export interface DayRange {
  readonly dateFrom: string;
  readonly dateTo: string;
  readonly pageSize: number;
}

export function guardianPortalApi(api: ApiClient) {
  return {
    // 1. Invitation (public)
    validateInvitation: (document: string, code: string) =>
      api.request<InvitationDto>('POST', `${PORTAL}/invitation/validate`, {
        body: { document, code },
      }),
    createAccount: (document: string, code: string, password: string) =>
      api.request<{ email: string }>('POST', `${PORTAL}/account`, {
        body: { document, code, password, confirmPassword: password },
      }),

    // 2. Session
    login: (email: string, password: string) =>
      api.request<LoginDto>('POST', `${PORTAL}/login`, {
        body: { email, password },
        authenticating: true,
      }),
    logout: () => api.request<null>('POST', `${PORTAL}/logout`),
    forgotPassword: (email: string) =>
      api.request<unknown>('POST', `${PORTAL}/password/forgot`, { body: { email } }),
    validateResetLink: (token: string) =>
      api.request<ResetLinkDto>('POST', `${PORTAL}/password/validate`, { body: { token } }),
    resetPassword: (token: string, password: string) =>
      api.request<unknown>('POST', `${PORTAL}/password/reset`, {
        body: { token, password, confirmPassword: password },
      }),

    // 3. Profile
    me: () => api.request<MeDto>('GET', `${PORTAL}/me`),
    updateMe: (change: MeUpdateDto) => api.request<MeDto>('PUT', `${PORTAL}/me`, { body: change }),

    // 4. People who can pick up the students (only for their tutors)
    students: () => api.request<readonly StudentLinkDto[]>('GET', `${PORTAL}/students`),
    guardians: (studentId: string) =>
      api.request<readonly StudentGuardianDto[]>(
        'GET',
        `${PORTAL}/students/${id(studentId)}/guardians`,
      ),
    addGuardian: (studentId: string, guardian: NewGuardianDto) =>
      api.request<NewGuardianResultDto>('POST', `${PORTAL}/students/${id(studentId)}/guardians`, {
        body: guardian,
      }),
    removeGuardian: (studentId: string, guardianId: string) =>
      api.request<null>(
        'DELETE',
        `${PORTAL}/students/${id(studentId)}/guardians/${id(guardianId)}`,
      ),
    documentTypes: () => api.request<readonly DocumentTypeDto[]>('GET', '/document-types'),

    // 5. Face
    enrollMe: (body: EnrollmentRequestDto) =>
      api.request<EnrollmentResultDto>('PUT', `${PORTAL}/me/enrollment`, { body }),
    enrollGuardian: (studentId: string, guardianId: string, body: EnrollmentRequestDto) =>
      api.request<EnrollmentResultDto>(
        'PUT',
        `${PORTAL}/students/${id(studentId)}/guardians/${id(guardianId)}/enrollment`,
        { body },
      ),
    faceParameters: () => api.request<FaceParametersDto>('GET', `${PORTAL}/face-parameters`),

    // 6. Student status
    status: (studentId: string) =>
      api.request<StudentStatusDto>('GET', `${PORTAL}/students/${id(studentId)}/status`),
    statusDetail: (studentId: string) =>
      api.request<PickupDetailDto>('GET', `${PORTAL}/students/${id(studentId)}/status/detail`),
    rectify: (studentId: string, pickupId: string, authorized: boolean, note?: string) =>
      api.request<RectifyDto>(
        'POST',
        `${PORTAL}/students/${id(studentId)}/pickups/${id(pickupId)}/rectify`,
        { body: note ? { authorized, note } : { authorized } },
      ),

    // 7. Temporary pickup code (one person; it lasts what the school chose)
    createPickupCode: (studentId: string, request: PickupCodeRequestDto) =>
      api.request<PickupCodeDto>('POST', `${PORTAL}/students/${id(studentId)}/pickup-codes`, {
        body: request,
      }),
    /** The last 30 days' codes, or only the `VALID` ones. Without the code itself. */
    pickupCodes: (studentId: string, status?: 'VALID') =>
      api.request<readonly PickupCodeItemDto[]>(
        'GET',
        `${PORTAL}/students/${id(studentId)}/pickup-codes${query({ status })}`,
      ),
    /** 403: not a tutor and someone else made it. 409: used, expired or revoked already. */
    revokePickupCode: (studentId: string, codeId: string) =>
      api.request<PickupCodeItemDto>(
        'DELETE',
        `${PORTAL}/students/${id(studentId)}/pickup-codes/${id(codeId)}`,
      ),

    // 8. Web Push
    pushKey: () => api.request<PushKeyDto>('GET', `${PORTAL}/push/public-key`),
    subscribePush: (subscription: PushSubscriptionDto) =>
      api.request<{ id: string }>('POST', `${PORTAL}/push/subscriptions`, { body: subscription }),
    unsubscribePush: (endpoint: string) =>
      api.request<unknown>('DELETE', `${PORTAL}/push/subscriptions`, { body: { endpoint } }),

    // 9. Notices, history, unauthorized attempts and reminders
    notifications: (filters: { readonly type?: string; readonly pageSize?: number }) =>
      api.request<NotificationsDto>('GET', `${PORTAL}/notifications${query(filters)}`),
    markNotificationRead: (notificationId: string) =>
      api.request<NotificationDto>('PUT', `${PORTAL}/notifications/${id(notificationId)}/read`),
    /** Newest first; `unread` counts every page. At most 100 per page. */
    schoolMessages: (pageSize: number) =>
      api.request<SchoolMessagesDto>('GET', `${PORTAL}/messages${query({ pageSize })}`),
    /** Repeating it keeps the first time. 404: the school deleted it. */
    markSchoolMessageRead: (messageId: string) =>
      api.request<SchoolMessageDto>('POST', `${PORTAL}/messages/${id(messageId)}/read`),
    /** One item per day; the page counts days. */
    historyDays: (studentId: string, range: DayRange) =>
      api.request<PageDto<HistoryDayDto>>(
        'GET',
        `${PORTAL}/students/${id(studentId)}/history/days${query({ ...range })}`,
      ),
    unauthorizedAttempts: (studentId: string, range: DayRange) =>
      api.request<PageDto<AttemptItemDto>>(
        'GET',
        `${PORTAL}/students/${id(studentId)}/unauthorized-attempts${query({ ...range })}`,
      ),
    reminders: (studentId: string) =>
      api.request<RemindersDto>('GET', `${PORTAL}/students/${id(studentId)}/reminders`),
    /** Repeating it returns the first answer. 409: picked up already, or no reminder today. */
    onMyWay: (studentId: string) =>
      api.request<OnMyWayDto>('POST', `${PORTAL}/students/${id(studentId)}/reminders/on-my-way`),
  };
}

export type GuardianPortalApi = ReturnType<typeof guardianPortalApi>;
