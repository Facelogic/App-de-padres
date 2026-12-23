import { isWellFormedEmail } from '@/domain/security/credentials';
import { useState, type FormEvent } from 'react';
import { PasswordField, TextField } from '../../components/Fields';
import { Logo } from '../../components/Layout';
import { ErrorText } from '../../components/Pieces';
import { useApp } from '../../hooks/app-context';
import { SIGN_IN_ERROR, failureText } from './entry-errors';
import { ForgotPassword } from './PasswordScreens';

export function SignInScreen() {
  const { app } = useApp();
  const [email, setEmail] = useState(() => app.ports.device.lastEmail() ?? '');
  const [password, setPassword] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [forgot, setForgot] = useState(false);

  if (forgot) return <ForgotPassword email={email} onBack={() => setForgot(false)} />;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!isWellFormedEmail(email)) return setProblem('Escribe tu correo.');
    if (!password) return setProblem('Escribe tu contraseña.');
    setBusy(true);
    setProblem(null);
    try {
      const failure = await app.signIn(email, password);
      if (failure) {
        setPassword('');
        setProblem(SIGN_IN_ERROR[failure]);
      }
    } catch (e) {
      setProblem(failureText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="screen white entry">
      <main className="content entry-start">
        <div className="brand">
          <Logo />
          <div>
            <strong>Recojo Seguro</strong>
            <span>Aplicación para familias</span>
          </div>
        </div>
        <h1>Ingresa a tu cuenta</h1>
        <form className="form" onSubmit={(e) => void submit(e)} noValidate>
          <TextField kind="email" label="Correo" value={email} onChange={setEmail} />
          <PasswordField label="Contraseña" value={password} onChange={setPassword} last />
          <ErrorText>{problem}</ErrorText>
          <button className="button primary" disabled={busy}>
            {busy ? 'Ingresando…' : 'Ingresar'}
          </button>
        </form>
        <button className="link" disabled={busy} onClick={() => setForgot(true)}>
          Olvidé mi contraseña
        </button>
        <button className="link" onClick={() => app.showSignIn(false)}>
          Es mi primera vez: tengo un código
        </button>
      </main>
    </div>
  );
}
