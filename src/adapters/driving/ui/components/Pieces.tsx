import { useState, type ReactNode } from 'react';
import type { School } from '@/domain/family/family';
import { initials } from '@/domain/family/family';
import { PhoneIcon } from './Icons';

export const Avatar = ({ name }: { readonly name: string }) => (
  <span className="avatar" aria-hidden="true">
    {initials(name)}
  </span>
);

type Tone = 'primary' | 'outline' | 'success' | 'notice' | 'danger' | 'gray' | 'brown';

export function Badge({ tone, children }: { readonly tone: Tone; readonly children: ReactNode }) {
  return <span className={`badge ${tone}`}>{children}</span>;
}

/** The pickup's photo, or why there is none. */
export function PickupPhoto({
  url,
  label,
  large = false,
}: {
  readonly url: string | null;
  readonly label: string;
  readonly large?: boolean;
}) {
  const className = large ? 'photo large' : 'photo';
  // The link is temporary: it can expire with the app open.
  const [broken, setBroken] = useState<string | null>(null);
  if (!url || broken === url) {
    return (
      <div className={`${className} empty`}>
        <span>Sin foto: no se tomó, el colegio no la comparte o ya venció.</span>
      </div>
    );
  }
  return (
    <div className={className}>
      <img src={url} alt={label} onError={() => setBroken(url)} />
    </div>
  );
}

/** "Llamar al colegio", when the school's phone is known. */
export function CallLink({
  school,
  className,
  label = 'Llamar al colegio',
}: {
  readonly school: School;
  readonly className: string;
  readonly label?: string;
}) {
  if (!school.phone) return null;
  return (
    <a className={className} href={`tel:${school.phone}`}>
      <PhoneIcon size={20} />
      <span>{label}</span>
    </a>
  );
}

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
      <p>Revisa tu internet. Si está bien, vuelve a intentarlo en unos minutos.</p>
      <button className="button secondary" onClick={retry}>
        Reintentar
      </button>
    </section>
  );
}
