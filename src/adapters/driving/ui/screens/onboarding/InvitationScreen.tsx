import { useState, type FormEvent } from 'react';
import {
  CODE_LENGTH,
  DNI_LENGTH,
  isWellFormedCode,
  isWellFormedDni,
} from '@/domain/security/credentials';
import { DigitsField } from '../../components/Fields';
import { ShieldIcon } from '../../components/Icons';
import { Logo } from '../../components/Layout';
import { ErrorText } from '../../components/Pieces';
import { useApp } from '../../hooks/app-context';
import { useAction } from '../../hooks/useAction';
import { entryErrorText } from './entry-errors';
import { PrivacyNote } from './PrivacyNote';

export function InvitationScreen() {
  const { app } = useApp();
  const { busy, error, run } = useAction();
  const [dni, setDni] = useState('');
  const [code, setCode] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const [usesPin, setUsesPin] = useState(false);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!isWellFormedDni(dni)) return setProblem('Tu DNI tiene 8 números.');
    if (usesPin) return app.usePin(dni);
    if (!isWellFormedCode(code)) return setProblem('El código tiene 6 números.');
    setProblem(null);
    void run(async () => {
      const failure = await app.redeemInvitation(dni, code);
      if (failure) {
        setProblem(
          entryErrorText(failure, 'El DNI o el código no son correctos, o el código ya se usó.'),
        );
      }
    });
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
        <h1>
          {usesPin
            ? 'Ingresa con tu PIN'
            : 'Recibe en tu celular la entrada y la salida de tus hijos'}
        </h1>
        {!usesPin && (
          <p className="lead">
            Con la foto de quien los recoge, la hora y la puerta. No necesitas descargar nada de una
            tienda de apps.
          </p>
        )}
        <form className="form" onSubmit={submit} noValidate>
          <DigitsField
            label="Tu DNI"
            value={dni}
            onChange={setDni}
            length={DNI_LENGTH}
            last={usesPin}
          />
          {!usesPin && (
            <DigitsField
              label="Código de invitación"
              value={code}
              onChange={setCode}
              length={CODE_LENGTH}
              help="Está en la carta que firmaste en el colegio. Sirve una sola vez."
              last
            />
          )}
          <ErrorText>{problem ?? error}</ErrorText>
          <button className="button primary" disabled={busy}>
            {busy ? 'Comprobando…' : 'Continuar'}
          </button>
        </form>
        <button
          className="link"
          onClick={() => {
            setProblem(null);
            setUsesPin(!usesPin);
          }}
        >
          {usesPin ? 'Tengo un código de invitación' : 'Ya tengo un PIN'}
        </button>
        <p className="small">¿No tienes el código? Pídelo en la secretaría del colegio.</p>
      </main>
      <div className="footer">
        <div className="note">
          <ShieldIcon size={24} />
          <div>
            Solo el colegio ve tus datos y los de tus hijos. <PrivacyNote />
          </div>
        </div>
      </div>
    </div>
  );
}
