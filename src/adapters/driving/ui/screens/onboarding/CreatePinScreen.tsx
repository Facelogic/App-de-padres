import { useState, type FormEvent } from 'react';
import type { SessionInfo } from '@/application/ports';
import { pinProblem } from '@/domain/security/credentials';
import { PIN_LENGTH } from '@/domain/security/pin-lockout';
import { DigitsField } from '../../components/Fields';
import { EntryScreen } from '../../components/Layout';
import { ErrorText } from '../../components/Pieces';
import { useApp } from '../../hooks/app-context';
import { useAction } from '../../hooks/useAction';
import { useStepLabel } from './useStepLabel';

export function CreatePinScreen({ session }: { readonly session: SessionInfo }) {
  const { app } = useApp();
  const { busy, error, run } = useAction();
  const step = useStepLabel('CREATE_PIN', session);
  const [pin, setPin] = useState('');
  const [again, setAgain] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const { profile } = session;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const wrong = pinProblem(pin, profile.dni);
    if (wrong === 'MALFORMED') return setProblem(`El PIN tiene ${String(PIN_LENGTH)} números.`);
    if (wrong === 'TOO_EASY') return setProblem('Ese PIN es fácil de adivinar. Elige otro.');
    if (pin !== again) return setProblem('Los dos PIN no son iguales.');
    setProblem(null);
    void run(() => app.createPin(pin));
  };

  return (
    <EntryScreen school={profile.school.name} step={step}>
      <h1>Hola, {profile.firstName}. Crea tu PIN</h1>
      <p className="lead">
        Con tu DNI y este PIN vuelves a entrar si cierras sesión o cambias de celular.
      </p>
      <form className="form" onSubmit={submit} noValidate>
        <DigitsField
          label="PIN de 6 números"
          value={pin}
          onChange={setPin}
          length={PIN_LENGTH}
          secret
          autoComplete="new-password"
        />
        <DigitsField
          label="Escríbelo otra vez"
          value={again}
          onChange={setAgain}
          length={PIN_LENGTH}
          secret
          autoComplete="new-password"
          last
        />
        <ErrorText>{problem ?? error}</ErrorText>
        <button className="button primary" disabled={busy}>
          {busy ? 'Guardando…' : 'Guardar PIN'}
        </button>
      </form>
    </EntryScreen>
  );
}
