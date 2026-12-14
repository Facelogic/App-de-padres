import type { Profile } from '@/domain/family/family';
import { DownloadIcon } from '../../components/Icons';
import { EntryScreen } from '../../components/Layout';
import { useApp, useAppState } from '../../hooks/app-context';
import { useStepLabel } from './useStepLabel';

function IosSteps() {
  return (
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
          Abre <strong>Recojo Seguro</strong> desde el ícono nuevo e ingresa con tu correo y tu
          contraseña.
        </li>
      </ol>
      <p className="small">
        Los avisos en iPhone solo llegan si la app se abre desde ese ícono (iOS 16.4 o superior).
      </p>
    </section>
  );
}

function ChromeSteps() {
  const { installer } = useApp().app.ports;
  useAppState(); // the browser may offer its dialog after the screen opens
  const { app } = useApp();
  const install = async () => {
    if (await installer.prompt()) app.answer({ installAnswered: true });
  };
  return (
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
  );
}

export function InstallScreen({ profile }: { readonly profile: Profile }) {
  const { app } = useApp();
  const step = useStepLabel('INSTALL', profile);
  const done = () => app.answer({ installAnswered: true });
  return (
    <EntryScreen
      school={profile.school.name}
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
      <h1>Hola, {profile.firstName}. Instala la app en tu celular</h1>
      <p className="lead">Se instala desde el navegador, sin tienda de apps.</p>
      {app.ports.installer.platform === 'ios' ? <IosSteps /> : <ChromeSteps />}
    </EntryScreen>
  );
}
