/** Ver lo que guarda el colegio, and how to correct it (Ley 29733). */
import { Link } from 'react-router';
import { dateOf } from '@/domain/time/time';
import { Screen } from '../../components/Layout';
import { CallLink } from '../../components/Pieces';
import { useProfile } from '../../hooks/app-context';

const yesNo = (value: boolean) => (value ? 'Sí' : 'No');

export function MyDataScreen() {
  const profile = useProfile();
  const { consents } = profile;
  return (
    <Screen
      title="Lo que guarda el colegio"
      subtitle={profile.school.name}
      back="/cuenta"
      tab="/cuenta"
    >
      <section className="card">
        <h2>Tus datos</h2>
        <dl className="facts">
          <div>
            <dt>Nombre</dt>
            <dd>{profile.name}</dd>
          </div>
          <div>
            <dt>{profile.documentType}</dt>
            <dd>{profile.document}</dd>
          </div>
          <div>
            <dt>Correo</dt>
            <dd className="break">{profile.email}</dd>
          </div>
          <div>
            <dt>Celular</dt>
            <dd>{profile.phone ?? 'No registrado'}</dd>
          </div>
          {profile.children.map((c) => (
            <div key={c.id}>
              <dt>{c.fullName}</dt>
              <dd>
                {c.relationship} · {c.canManage ? 'tutor' : 'adulto autorizado'}
              </dd>
            </div>
          ))}
        </dl>
      </section>
      <section className="card">
        <h2>Tu rostro</h2>
        <p className="small">
          {profile.face.status === 'ACTIVE'
            ? 'Una huella facial: números calculados de tus fotos, no una imagen. Las fotos de la captura no salen de tu celular.'
            : 'No guardamos tu rostro.'}
        </p>
        <dl className="facts">
          <div>
            <dt>Autorizado</dt>
            <dd>
              {profile.biometricSince
                ? `Sí, desde el ${dateOf(profile.biometricSince)}`
                : yesNo(consents.biometric)}
            </dd>
          </div>
          <div>
            <dt>Tu foto en avisos</dt>
            <dd>{yesNo(consents.imageUse)}</dd>
          </div>
          <div>
            <dt>Recibir fotos</dt>
            <dd>{yesNo(consents.receivesPhotos)}</dd>
          </div>
        </dl>
      </section>
      <section className="card">
        <h2>Pedir una corrección</h2>
        <p className="small">
          Tu nombre, correo y celular los cambias tú. Tu {profile.documentType} y el vínculo con tus
          hijos los corrige el colegio.
        </p>
        <Link className="button secondary" to="/cuenta/datos">
          Editar mis datos
        </Link>
        <CallLink school={profile.school} className="button secondary" label="Llamar al colegio" />
      </section>
    </Screen>
  );
}
