import type { FacePose } from '@/domain/face/face-capture-model';
import type { FaceStatus } from '@/domain/face/face-registration';

export const POSE_LABEL: Readonly<Record<FacePose, string>> = {
  FRONT: 'De frente',
  RIGHT: 'A un lado',
  LEFT: 'Al otro lado',
};

export const FACE_LABEL: Readonly<
  Record<
    FaceStatus,
    { readonly text: string; readonly tone: 'success' | 'notice' | 'danger' | 'gray' }
  >
> = {
  NOT_REGISTERED: { text: 'Sin registrar', tone: 'gray' },
  IN_REVIEW: { text: 'En revisión', tone: 'notice' },
  ACTIVE: { text: 'Activo', tone: 'success' },
  REJECTED: { text: 'Rechazado', tone: 'danger' },
};
