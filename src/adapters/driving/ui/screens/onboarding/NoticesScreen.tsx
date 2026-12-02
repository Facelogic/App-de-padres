import { useState } from 'react';
import type { SessionInfo } from '@/application/ports';
import { listOf } from '@/domain/family/family';
import { BellIcon, WarningIcon } from '../../components/Icons';
import { EntryScreen, Logo } from '../../components/Layout';
import { useApp } from '../../hooks/app-context';
import { useAction } from '../../hooks/useAction';
import { useStepLabel } from './useStepLabel';

export function NoticesScreen({ session }: { readonly session: SessionInfo }) {
  const { app } = useApp();
  const { notifier, installer } = app.ports;
  const { busy, run } = useAction();
  const step = useStepLabel('NOTICES', session);
  const [permission, setPermission] = useState(() => notifier.permission());
  const { profile } = session;
  const blocked = permission === 'denied' || permission === 'unsupported';
  const done = () => app.answer({ noticesAnswered: true });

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
        Te avisaremos cuando {listOf(profile.children.map((c) => c.firstName))} entren y salgan del
        colegio. La foto de quien los recoge la ves dentro de la app.
      </p>
      <p className="small">Así te llegará, aunque la app esté cerrada:</p>
      <div className="notice-preview">
        <Logo small />
        <div>
          <small>RECOJO SEGURO · ahora</small>
          <p>
            <strong>Lucas salió del colegio</strong>
          </p>
          <p className="small">13:34. Lo recogió Ana Rojas (mamá). Toca para ver la foto.</p>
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
              : 'Sin los avisos activos no te llegará la salida al momento. El colegio verá en su panel que no los activaste.'}
        </p>
      </div>
    </EntryScreen>
  );
}
