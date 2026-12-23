/**
 * First time: document + the code the school sent by email, then the password. The account is
 * created and the parent enters with it at once.
 */
import type { Invitation } from '@/application/ports';
import {
  formatCode,
  isWellFormedCode,
  isWellFormedDocument,
  normalizeCode,
  normalizeDocument,
  passwordProblem,
} from '@/domain/security/credentials';
import { useState, type FormEvent } from 'react';
import { PasswordField, TextField } from '../../components/Fields';
import { ShieldIcon } from '../../components/Icons';
import { Logo } from '../../components/Layout';
import { ErrorText } from '../../components/Pieces';
import { useApp } from '../../hooks/app-context';
import { ACCOUNT_ERROR, INVITATION_ERROR, failureText } from './entry-errors';
import { PrivacyNote } from './PrivacyNote';

/** One request at a time; what it returns (or why it failed) is the problem to show. */
export function useSubmit() {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  async function submit(action: () => Promise<string | null>) {
    if (busy) return;
    setBusy(true);
    try {
      setProblem(await action());
    } catch (e) {
      setProblem(failureText(e));
    } finally {
      setBusy(false);
    }
  }
  return { busy, problem, setProblem, submit };
}

export function Brand() {
  return (
    <div className="brand">
      <Logo />
      <div>
        <strong>Recojo Seguro</strong>
        <span>Aplicación para familias</span>
      </div>
    </div>
  );
}

export function InvitationScreen() {
  const { app } = useApp();
  const { busy, problem, setProblem, submit } = useSubmit();
  const [document, setDocument] = useState('');
  const [code, setCode] = useState('');
  const [invitation, setInvitation] = useState<Invitation | null>(null);

  const check = (e: FormEvent) => {
    e.preventDefault();
    if (!document) return setProblem('Escribe tu número de documento.');
    if (!isWellFormedDocument(document)) {
      return setProblem('Revisa tu número de documento: tiene de 6 a 15 letras y números.');
    }
    if (!isWellFormedCode(code)) return setProblem('El código tiene 8 letras y números.');
    void submit(async () => {
      const result = await app.validateInvitation(document, code);
      if (!result.ok) return INVITATION_ERROR[result.error];
      setInvitation(result.value);
      return null;
    });
  };

  if (invitation)
    return <CreateAccount invitation={invitation} onBack={() => setInvitation(null)} />;

  return (
    <div className="screen white entry">
      <main className="content entry-start">
        <Brand />
        <h1>Recibe en tu celular la entrada y la salida de tus hijos</h1>
        <p className="lead">
          Con la foto de quien los recoge, la hora y la puerta. No necesitas descargar nada de una
          tienda de apps.
        </p>
        <form className="form" onSubmit={check} noValidate>
          <TextField
            kind="document"
            label="Tu número de documento"
            value={document}
            onChange={setDocument}
            normalize={normalizeDocument}
          />
          <TextField
            kind="code"
            label="Código de invitación"
            value={formatCode(code)}
            onChange={setCode}
            normalize={normalizeCode}
            help="Te lo envió el colegio por correo. Vence a los 3 días."
            last
          />
          <ErrorText>{problem}</ErrorText>
          <button className="button primary" disabled={busy}>
            {busy ? 'Comprobando…' : 'Continuar'}
          </button>
        </form>
        <button className="link" onClick={() => app.showSignIn(true)}>
          Ya tengo cuenta
        </button>
        <p className="small">¿No te llegó el código o venció? Pide al colegio que te lo reenvíe.</p>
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

function CreateAccount({
  invitation,
  onBack,
}: {
  readonly invitation: Invitation;
  readonly onBack: () => void;
}) {
  const { app } = useApp();
  const { busy, problem, setProblem, submit } = useSubmit();
  const [password, setPassword] = useState('');
  const [again, setAgain] = useState('');

  const create = (e: FormEvent) => {
    e.preventDefault();
    const wrong = passwordProblem(password, again);
    if (wrong === 'TOO_SHORT') return setProblem(ACCOUNT_ERROR.TOO_SHORT);
    if (wrong === 'DIFFERENT') return setProblem('Las dos contraseñas no son iguales.');
    void submit(async () => {
      const failure = await app.createAccount(invitation, password);
      return failure ? ACCOUNT_ERROR[failure] : null;
    });
  };

  return (
    <div className="screen white entry">
      <main className="content entry-start">
        <Brand />
        <h1>Hola, {invitation.name.split(' ')[0]}. Elige tu contraseña</h1>
        <section className="card soft">
          <dl className="facts">
            <div>
              <dt>Nombre</dt>
              <dd>
                <strong>{invitation.name}</strong>
              </dd>
            </div>
            <div>
              <dt>Colegio</dt>
              <dd>{invitation.school}</dd>
            </div>
            <div>
              <dt>Tu correo</dt>
              <dd className="break">{invitation.email}</dd>
            </div>
          </dl>
        </section>
        <p className="small">
          Con este correo y tu contraseña vuelves a entrar desde cualquier celular.
        </p>
        <form className="form" onSubmit={create} noValidate>
          {/* Lets the browser save the email together with the password. */}
          <input type="email" autoComplete="username" value={invitation.email} readOnly hidden />
          <PasswordField
            label="Contraseña"
            value={password}
            onChange={setPassword}
            help="Al menos 8 caracteres."
            isNew
          />
          <PasswordField label="Escríbela otra vez" value={again} onChange={setAgain} isNew last />
          <ErrorText>{problem}</ErrorText>
          <button className="button primary" disabled={busy}>
            {busy ? 'Creando tu cuenta…' : 'Crear cuenta'}
          </button>
        </form>
        <button className="link" disabled={busy} onClick={onBack}>
          No soy yo
        </button>
      </main>
    </div>
  );
}
