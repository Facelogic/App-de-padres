/** The minimum of Cuenta for phase 1: who entered, the notices and signing out. */
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { maskDni } from '@/domain/security/credentials';
import { listOf } from '@/domain/family/family';
import { NextIcon } from '../components/Icons';
import { Screen } from '../components/Layout';
import { Avatar, Badge, ErrorText } from '../components/Pieces';
import { useApp, useSession } from '../hooks/app-context';
import { useAction } from '../hooks/useAction';
import { FACE_LABEL } from './face/face-labels';

export function AccountScreen() {
  const { app } = useApp();
  const { profile } = useSession();
  const navigate = useNavigate();
  const { notifier } = app.ports;
  const { busy, error, run } = useAction();
  const [permission, setPermission] = useState(() => notifier.permission());
  const active = permission === 'granted';
  const relationship = profile.relationship.charAt(0).toUpperCase() + profile.relationship.slice(1);

  const test = () =>
    run(async () => {
      const answer = active ? permission : await notifier.request();
      setPermission(answer);
      if (answer !== 'granted') return;
      await notifier.show({
        title: 'Aviso de prueba',
        body: 'Los avisos funcionan en este celular.',
        url: '/cuenta',
        tag: 'prueba',
      });
    });

  const signOut = () =>
    run(async () => {
      await app.signOut();
      // The next person to enter starts on Hoy.
      void navigate('/', { replace: true });
    });

  return (
    <Screen title="Cuenta" subtitle={profile.school.name} tab="/cuenta">
      <section className="card">
        <div className="person">
          <Avatar name={profile.fullName} />
          <div>
            <h2>{profile.fullName}</h2>
            <p>
              {relationship} de {listOf(profile.children.map((c) => c.firstName))}
            </p>
            <p>DNI {maskDni(profile.dni)}</p>
          </div>
        </div>
      </section>
      <section className="card">
        <div className="row">
          <h2>Avisos</h2>
          <Badge tone={active ? 'success' : 'notice'}>
            {active ? 'Activos en este celular' : 'Desactivados'}
          </Badge>
        </div>
        {permission === 'denied' || permission === 'unsupported' ? (
          <p className="small">
            Actívalos en los ajustes de tu celular, en Recojo Seguro o en el navegador.
          </p>
        ) : (
          <button className="button secondary" disabled={busy} onClick={() => void test()}>
            {active ? 'Enviar un aviso de prueba' : 'Activar avisos'}
          </button>
        )}
      </section>
      <section className="card">
        <Link className="banner" to="/mi-rostro">
          <div className="row">
            <span>
              Mi rostro · <strong>{FACE_LABEL[profile.face.status].text.toLowerCase()}</strong>
            </span>
            <NextIcon />
          </div>
        </Link>
      </section>
      <ErrorText>{error}</ErrorText>
      <button className="link" disabled={busy} onClick={() => void signOut()}>
        Cerrar sesión
      </button>
    </Screen>
  );
}
