import type { ReactNode } from 'react';
import type { School } from '@/domain/family/family';
import { initials } from '@/domain/family/family';
import { PhoneIcon } from './Icons';

export const Avatar = ({ name }: { readonly name: string }) => (
  <span className="avatar" aria-hidden="true">
    {initials(name)}
  </span>
);

export function Badge({
  tone,
  children,
}: {
  readonly tone: 'primary' | 'outline' | 'success' | 'notice' | 'danger' | 'gray' | 'brown';
  readonly children: ReactNode;
}) {
  return <span className={`badge ${tone}`}>{children}</span>;
}

/** The demo has no photos: a drawing where the camera's photo goes. */
export function SamplePhoto({
  label,
  large = false,
}: {
  readonly label: string;
  readonly large?: boolean;
}) {
  return (
    <div className={large ? 'photo large' : 'photo'} role="img" aria-label={label}>
      <svg viewBox="0 0 120 80" aria-hidden="true">
        <circle cx="50" cy="24" r="11" />
        <path d="M30 80V56c0-11 9-18 20-18s20 7 20 18v24Z" />
        <circle cx="80" cy="44" r="8" />
        <path d="M66 80V68c0-8 6-13 14-13s14 5 14 13v12Z" />
      </svg>
      <span>Foto de muestra</span>
    </div>
  );
}

export const CallLink = ({
  school,
  className,
  label = 'Llamar al colegio',
}: {
  readonly school: School;
  readonly className: string;
  readonly label?: string;
}) => (
  <a className={className} href={`tel:${school.phone}`}>
    <PhoneIcon size={20} />
    <span>{label}</span>
  </a>
);

export const ErrorText = ({ children }: { readonly children: ReactNode }) =>
  children ? (
    <p className="error" role="alert">
      {children}
    </p>
  ) : null;

/** While the day loads, or when it could not. */
export function DayPlaceholder({
  failed,
  retry,
}: {
  readonly failed: boolean;
  readonly retry: () => void;
}) {
  if (!failed) {
    return (
      <div className="skeletons" role="status">
        <span className="visually-hidden">Cargando</span>
        <div className="skeleton" />
        <div className="skeleton" />
      </div>
    );
  }
  return (
    <section className="card">
      <h2>No pudimos cargar la información</h2>
      <p>Revisa tu internet y vuelve a intentarlo.</p>
      <button className="button secondary" onClick={retry}>
        Reintentar
      </button>
    </section>
  );
}
