import type { AccountError, InvitationError, SignInError } from '@/application/ports';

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
  LOCKED: 'Demasiados intentos. Espera unos minutos y vuelve a intentarlo.',
};

export const OFFLINE = 'No pudimos conectarnos. Revisa tu internet y vuelve a intentarlo.';
