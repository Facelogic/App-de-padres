import { listOf, type Profile } from '@/domain/family/family';
import { useState } from 'react';
import { BellIcon, WarningIcon } from '../../components/Icons';
import { EntryScreen, Logo } from '../../components/Layout';
import { useApp } from '../../hooks/app-context';
import { useAction } from '../../hooks/useAction';
import { useStepLabel } from './useStepLabel';

export function NoticesScreen({ profile }: { readonly profile: Profile }) {
  const { app } = useApp();
  const { notifier, installer } = app.ports;
  const { busy, run } = useAction();
  const step = useStepLabel('NOTICES', profile);
  const [permission, setPermission] = useState(() => notifier.permission());
  const blocked = permission === 'denied' || permission === 'unsupported';
  const done = () => app.answer({ noticesAnswered: true });
  // The preview speaks of their own child and of them, as the real notice will.
  const child = profile.children[0];
  const several = profile.children.length > 1;

  const activate = () =>
    run(async () => {
      const answer = await notifier.request();
      setPermission(answer);
      if (answer !== 'granted') return;
      await notifier.show({
        title: 'Avisos activados',
        body: 'Así te llegarán los avisos de tus hijos.',
        url: '/',
        tag: 'prueba',
      });
      done();
    });

  return (
    <EntryScreen
      school={profile.school.name}
      step={step}
      footer={
        blocked ? (
          <button className="button primary" onClick={done}>
            Continuar sin avisos
          </button>
        ) : (
          <button className="link centered" onClick={done}>
            Ahora no
          </button>
        )
      }
    >
      <h1>Activa los avisos</h1>
      <p className="lead">
        Te avisaremos cuando {listOf(profile.children.map((c) => c.firstName))}{' '}
        {several ? 'entren y salgan' : 'entre y salga'} del colegio. La foto de quien{' '}
        {several ? 'los recoge' : 'lo recoge'} la ves dentro de la app.
      </p>
      <p className="small">Así te llegará, aunque la app esté cerrada:</p>
      <div className="notice-preview">
        <Logo small />
        <div>
          <small>RECOJO SEGURO · ahora</small>
          <p>
            <strong>{child?.firstName ?? 'Tu hijo'} salió del colegio</strong>
          </p>
          <p className="small">
            13:34. Recogido por {profile.name}
            {child?.relationship ? ` (${child.relationship})` : ''}. Toca para ver la foto.
          </p>
        </div>
      </div>
      {!blocked && (
        <>
          <button className="button primary" disabled={busy} onClick={() => void activate()}>
            <BellIcon /> Activar avisos
          </button>
          <p className="small">
            Tu celular preguntará si permites las notificaciones: elige <strong>Permitir</strong>.
            Al activarlos te llega un aviso de prueba.
          </p>
        </>
      )}
      <div className="note warn" role={blocked ? 'alert' : undefined}>
        <WarningIcon size={26} />
        <p>
          {permission === 'denied'
            ? 'Las notificaciones están bloqueadas. Actívalas en los ajustes de tu celular, en Recojo Seguro o en el navegador.'
            : permission === 'unsupported'
              ? installer.platform === 'ios'
                ? 'En iPhone los avisos solo funcionan al abrir la app desde su ícono (iOS 16.4 o superior).'
                : 'Este navegador no permite avisos.'
              : 'Sin los avisos activos no te llegará la salida al momento.'}
        </p>
      </div>
    </EntryScreen>
  );
}
