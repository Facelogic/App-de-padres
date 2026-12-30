/**
 * The first entry while it is not finished; then the app. A notice's path waits meanwhile.
 * A password recovery link (`/recuperar#token=…`) comes first, with or without a session.
 */
import { Outlet, ScrollRestoration, useLocation } from 'react-router';
import { DemoPanel } from './components/DemoPanel';
import { useApp, useAppState } from './hooks/app-context';
import { FaceStep } from './screens/onboarding/FaceStep';
import { InstallScreen } from './screens/onboarding/InstallScreens';
import { InvitationScreen } from './screens/onboarding/InvitationScreen';
import { NoticesScreen } from './screens/onboarding/NoticesScreen';
import { ResetPasswordScreen } from './screens/onboarding/PasswordScreens';
import { SignInScreen } from './screens/onboarding/SignInScreen';

function Current() {
  const { app } = useApp();
  const { loading, failed, profile, step } = useAppState();
  const { pathname, hash } = useLocation();
  const resetToken =
    pathname === '/recuperar' ? new URLSearchParams(hash.slice(1)).get('token') : null;
  if (resetToken) return <ResetPasswordScreen token={resetToken} />;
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
      <div className="screen white center">
        <h1>No pudimos conectarnos</h1>
        <p className="lead">
          Revisa tu internet. Si está bien, vuelve a intentarlo en unos minutos.
        </p>
        <button className="button primary" onClick={() => void app.refresh()}>
          Reintentar
        </button>
      </div>
    );
  }
  if (!profile) return step === 'SIGN_IN' ? <SignInScreen /> : <InvitationScreen />;
  if (step === 'INSTALL') return <InstallScreen profile={profile} />;
  if (step === 'NOTICES') return <NoticesScreen profile={profile} />;
  if (step === 'FACE') return <FaceStep profile={profile} />;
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
