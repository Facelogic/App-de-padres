/** The first entry while it is not finished; then the app. A notice's path waits meanwhile. */
import { Outlet, ScrollRestoration } from 'react-router';
import { useApp, useAppState } from './hooks/app-context';
import { DemoPanel } from './components/DemoPanel';
import { FaceStep } from './screens/onboarding/FaceStep';
import { CreatePinScreen } from './screens/onboarding/CreatePinScreen';
import { InstallFirstScreen, InstallScreen } from './screens/onboarding/InstallScreens';
import { InvitationScreen } from './screens/onboarding/InvitationScreen';
import { NoticesScreen } from './screens/onboarding/NoticesScreen';
import { SignInScreen } from './screens/onboarding/SignInScreen';

function Current() {
  const { app } = useApp();
  const { loading, failed, session, step } = useAppState();
  if (loading) {
    return (
      <div className="screen center" role="status">
        <div className="spinner" />
        <span className="visually-hidden">Cargando</span>
      </div>
    );
  }
  if (failed) {
    return (
      <div className="screen plain center">
        <h1>No pudimos conectarnos</h1>
        <p className="lead">Revisa tu internet y vuelve a intentarlo.</p>
        <button className="button primary" onClick={() => void app.refresh()}>
          Reintentar
        </button>
      </div>
    );
  }
  if (step === 'INSTALL_FIRST') return <InstallFirstScreen />;
  if (step === 'SIGN_IN') return <SignInScreen />;
  if (step === 'INVITATION' || !session) return <InvitationScreen />;
  if (step === 'CREATE_PIN') return <CreatePinScreen session={session} />;
  if (step === 'INSTALL') return <InstallScreen session={session} />;
  if (step === 'NOTICES') return <NoticesScreen session={session} />;
  if (step === 'FACE') return <FaceStep session={session} />;
  return <Outlet />;
}

export function Root() {
  const { demo } = useApp();
  return (
    <div className="app">
      <Current />
      {demo && <DemoPanel demo={demo} />}
      <ScrollRestoration />
    </div>
  );
}
