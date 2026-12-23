import type {
  AccountError,
  ForgotError,
  InvitationError,
  ResetLinkError,
  SignInError,
} from '@/application/ports';

export const INVITATION_ERROR: Readonly<Record<InvitationError, string>> = {
  WRONG: 'El documento o el código no son correctos. Revisa el correo que te envió el colegio.',
  EXPIRED:
    'Este código ya no sirve: venció, se usó o tuvo demasiados intentos. Pide al colegio que te envíe uno nuevo.',
};

export const ACCOUNT_ERROR: Readonly<Record<AccountError, string>> = {
  ...INVITATION_ERROR,
  TOO_SHORT: 'La contraseña debe tener al menos 8 caracteres.',
  EXISTS: 'Ya tienes una cuenta con este correo o documento. Ingresa con tu contraseña.',
};

export const SIGN_IN_ERROR: Readonly<Record<SignInError, string>> = {
  WRONG: 'El correo o la contraseña no son correctos.',
  NOT_ALLOWED: 'Esta cuenta no está activa o no es de un padre o tutor.',
  LOCKED:
    'Demasiados intentos. Espera unos minutos y vuelve a intentarlo, o recupera tu contraseña.',
};

export const FORGOT_ERROR: Readonly<Record<ForgotError, string>> = {
  INVALID: 'Escribe tu correo.',
  NOT_SENT: 'No pudimos enviar el correo. Vuelve a intentarlo en unos minutos.',
};

export const RESET_LINK_ERROR: Readonly<Record<ResetLinkError, string>> = {
  WRONG: 'Este enlace no es válido. Revisa que lo abriste completo, o pide otro.',
  EXPIRED:
    'Este enlace ya no sirve: vence a la hora, sirve una sola vez y solo vale el último que pediste.',
};

import { OfflineError } from '@/application/shared/errors';

export const OFFLINE = 'No pudimos conectarnos. Revisa tu internet y vuelve a intentarlo.';
export const SERVER_FAILED = 'Algo falló en el servidor. Vuelve a intentarlo en unos minutos.';

/** An unexpected failure in words: no answer is the internet; an error answer is the server. */
export const failureText = (e: unknown) => (e instanceof OfflineError ? OFFLINE : SERVER_FAILED);
