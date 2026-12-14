/**
 * Every route of the parents' portal (`/api/guardian-portal`), one function each. The app's
 * gateways use them; the ones of phase 2 (people who pick up, temporary codes) are ready here.
 */
import type { ApiClient } from './api-client';
import type {
  DocumentTypeDto,
  EnrollmentRequestDto,
  EnrollmentResultDto,
  FaceParametersDto,
  InvitationDto,
  LoginDto,
  MeDto,
  MeUpdateDto,
  NewGuardianDto,
  NewGuardianResultDto,
  PickupCodeDto,
  PickupCodeRequestDto,
  PickupDetailDto,
  RectifyDto,
  StudentGuardianDto,
  StudentLinkDto,
  StudentStatusDto,
} from './guardian-portal-dto';

const PORTAL = '/guardian-portal';
const id = encodeURIComponent;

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
    /** Not in the portal's docs: guardians may not be allowed to read it yet. */
    faceParameters: () => api.request<FaceParametersDto>('GET', '/face-parameters'),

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

    // 7. Temporary pickup code (12 hours, one person)
    createPickupCode: (studentId: string, request: PickupCodeRequestDto) =>
      api.request<PickupCodeDto>('POST', `${PORTAL}/students/${id(studentId)}/pickup-codes`, {
        body: request,
      }),
  };
}

export type GuardianPortalApi = ReturnType<typeof guardianPortalApi>;
