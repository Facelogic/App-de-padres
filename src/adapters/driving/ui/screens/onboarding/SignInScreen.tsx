import { useState, type FormEvent } from 'react';
import { maskDni } from '@/domain/security/credentials';
import { PIN_LENGTH, isWellFormedPin } from '@/domain/security/pin-lockout';
import { DigitsField } from '../../components/Fields';
import { Logo } from '../../components/Layout';
import { ErrorText } from '../../components/Pieces';
import { useApp } from '../../hooks/app-context';
import { useAction } from '../../hooks/useAction';
import { entryErrorText } from './entry-errors';

export function SignInScreen() {
  const { app } = useApp();
  const { busy, error, run } = useAction();
  const [pin, setPin] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const dni = app.ports.device.lastDni() ?? '';

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!isWellFormedPin(pin)) return setProblem(`El PIN tiene ${String(PIN_LENGTH)} números.`);
    setProblem(null);
    void run(async () => {
      const failure = await app.signIn(dni, pin);
      if (!failure) return;
      setPin('');
      setProblem(entryErrorText(failure, 'El PIN no es correcto.'));
    });
  };

  return (
    <div className="screen white entry">
      <main className="content entry-start">
        <div className="brand">
          <Logo />
          <div>
            <strong>Recojo Seguro</strong>
            <span>DNI {maskDni(dni)}</span>
          </div>
        </div>
        <h1>Escribe tu PIN</h1>
        <form className="form" onSubmit={submit} noValidate>
          <DigitsField
            label="PIN de 6 números"
            value={pin}
            onChange={setPin}
            length={PIN_LENGTH}
            secret
            autoComplete="current-password"
            last
          />
          <ErrorText>{problem ?? error}</ErrorText>
          <button className="button primary" disabled={busy}>
            {busy ? 'Ingresando…' : 'Ingresar'}
          </button>
        </form>
        <p className="small">
          ¿Olvidaste tu PIN? Pide un código nuevo en la secretaría del colegio.
        </p>
        <button className="link" onClick={() => app.forgetDevice()}>
          Usar otro DNI o un código
        </button>
      </main>
    </div>
  );
}
