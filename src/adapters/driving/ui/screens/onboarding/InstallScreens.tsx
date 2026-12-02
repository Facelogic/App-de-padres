import type { SessionInfo } from '@/application/ports';
import { DownloadIcon } from '../../components/Icons';
import { EntryScreen } from '../../components/Layout';
import { useApp, useAppState } from '../../hooks/app-context';
import { useStepLabel } from './useStepLabel';

const IosSteps = () => (
  <section className="card">
    <h2>En iPhone, con Safari</h2>
    <ol className="steps">
      <li>
        Toca <strong>Compartir</strong> (el cuadro con la flecha hacia arriba).
      </li>
      <li>
        Elige <strong>«Agregar a pantalla de inicio»</strong>.
      </li>
      <li>
        Abre <strong>Recojo Seguro</strong> desde el ícono nuevo.
      </li>
    </ol>
    <p className="small">
      Los avisos en iPhone solo llegan si la app se abre desde ese ícono (iOS 16.4 o superior).
    </p>
  </section>
);

/** iPhone: the app is installed before the invitation code is used. */
export function InstallFirstScreen() {
  const { app } = useApp();
  return (
    <EntryScreen
      school="Recojo Seguro"
      footer={
        <button className="link centered" onClick={() => app.acceptBrowser()}>
          Seguir en el navegador, sin avisos
        </button>
      }
    >
      <h1>Primero instala la app en tu iPhone</h1>
      <p className="lead">
        Después, ábrela desde su ícono y escribe ahí tu código de invitación. No lo uses antes:
        sirve una sola vez.
      </p>
      <IosSteps />
    </EntryScreen>
  );
}

export function InstallScreen({ session }: { readonly session: SessionInfo }) {
  const { app } = useApp();
  useAppState(); // the browser may offer its dialog after the screen opens
  const { installer } = app.ports;
  const step = useStepLabel('INSTALL', session);
  const done = () => app.answer({ installAnswered: true });
  const install = async () => {
    if (await installer.prompt()) done();
  };

  return (
    <EntryScreen
      school={session.profile.school.name}
      step={step}
      footer={
        <>
          <button className="button secondary" onClick={done}>
            Ya la instalé
          </button>
          <button className="link centered" onClick={done}>
            Ahora no
          </button>
        </>
      }
    >
      <h1>Instala la app en tu celular</h1>
      <p className="lead">Se instala desde el navegador, sin tienda de apps.</p>
      <section className="card">
        <h2>Con Chrome</h2>
        {installer.canPrompt() && (
          <button className="button primary" onClick={() => void install()}>
            <DownloadIcon /> Instalar app
          </button>
        )}
        <p className="small">
          {installer.canPrompt()
            ? '¿No funciona? Abre el menú ⋮ de Chrome y elige '
            : 'Abre el menú ⋮ de Chrome y elige '}
          «Instalar app» o «Agregar a la pantalla principal».
        </p>
      </section>
    </EntryScreen>
  );
}
