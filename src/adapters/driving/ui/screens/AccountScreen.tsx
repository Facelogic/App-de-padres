/** Cuenta: who entered, the notices, their data and rights, the app (wireframe p. 20). */
import { useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router';
import { listOf } from '@/domain/family/family';
import { maskEnd } from '@/domain/security/credentials';
import { NextIcon } from '../components/Icons';
import { Screen } from '../components/Layout';
import { Avatar, Badge, ErrorText } from '../components/Pieces';
import { useApp, useProfile } from '../hooks/app-context';
import { useAction } from '../hooks/useAction';
import { FACE_LABEL } from './face/face-labels';

function LinkRow({ to, children }: { readonly to: string; readonly children: ReactNode }) {
  return (
    <li>
      <Link className="banner row" to={to}>
        <span>{children}</span>
        <NextIcon />
      </Link>
    </li>
  );
}

export function AccountScreen() {
  const { app } = useApp();
  const profile = useProfile();
  const navigate = useNavigate();
  const { notifier, installer } = app.ports;
  const { busy, error, run } = useAction();
  const [permission, setPermission] = useState(() => notifier.permission());
  const active = permission === 'granted';
  const [first] = profile.children;
  const role = first
    ? `${first.relationship} de ${listOf(profile.children.map((c) => c.firstName))}`
    : '';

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
          <Avatar name={profile.name} />
          <div>
            <h2>{profile.name}</h2>
            {role && <p>{role}</p>}
            <p className="break">{profile.email}</p>
            <p>
              {profile.documentType} {maskEnd(profile.document)}
              {profile.phone && ` · Celular ${maskEnd(profile.phone, 3)}`}
            </p>
          </div>
        </div>
        <Link className="link" to="/cuenta/datos">
          Editar mis datos
        </Link>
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
        <h2>Mis datos y derechos</h2>
        <ul className="list">
          <LinkRow to="/cuenta/mis-datos">Ver lo que guarda el colegio</LinkRow>
          <LinkRow to="/cuenta/autorizaciones">Mis autorizaciones</LinkRow>
          <LinkRow to="/mi-rostro">
            Mi rostro · <strong>{FACE_LABEL[profile.face.status].text.toLowerCase()}</strong>
          </LinkRow>
        </ul>
        <p className="small">Protegidos por la Ley 29733 de datos personales.</p>
      </section>
      <section className="card">
        <h2>La app</h2>
        <p className="small">
          {installer.isStandalone() ? 'Instalada en este celular' : 'Abierta en el navegador'} ·
          Versión {import.meta.env.VITE_APP_VERSION}
        </p>
      </section>
      <ErrorText>{error}</ErrorText>
      <button className="link" disabled={busy} onClick={() => void signOut()}>
        Cerrar sesión
      </button>
    </Screen>
  );
}
