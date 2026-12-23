/**
 * Password recovery (backend docs/portal-padres.md §2): the parent asks for a link by email,
 * and the link (`/recuperar#token=…`, valid for an hour) lets them choose a new password. The
 * token travels in the fragment, so it never reaches a server until the app sends it.
 */
import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import type { ResetLink } from '@/application/ports';
import { isWellFormedEmail, passwordProblem } from '@/domain/security/credentials';
import { PasswordField, TextField } from '../../components/Fields';
import { ErrorText } from '../../components/Pieces';
import { useApp } from '../../hooks/app-context';
import { ACCOUNT_ERROR, FORGOT_ERROR, RESET_LINK_ERROR, failureText } from './entry-errors';
import { Brand, useSubmit } from './InvitationScreen';

/** "Olvidé mi contraseña": the email, then "Revisa tu correo". */
export function ForgotPassword({
  email: typed,
  onBack,
}: {
  readonly email: string;
  readonly onBack: () => void;
}) {
  const { app } = useApp();
  const { busy, problem, setProblem, submit } = useSubmit();
  const [email, setEmail] = useState(typed);
  const [sentTo, setSentTo] = useState<string | null>(null);

  const send = (e?: FormEvent) => {
    e?.preventDefault();
    if (!isWellFormedEmail(email)) return setProblem(FORGOT_ERROR.INVALID);
    void submit(async () => {
      const result = await app.forgotPassword(email);
      if (!result.ok) return FORGOT_ERROR[result.error];
      setSentTo(email.trim());
      return null;
    });
  };

  return (
    <div className="screen white entry">
      <main className="content entry-start">
        <Brand />
        {sentTo ? (
          <>
            <h1>Revisa tu correo</h1>
            <section className="card soft">
              <p>
                Si <strong className="break">{sentTo}</strong> tiene una cuenta, te enviamos un
                enlace para elegir una nueva contraseña.
              </p>
              <p className="small">
                Ábrelo en este celular. Vence en 1 hora y solo sirve el último que pediste.
              </p>
            </section>
            <ErrorText>{problem}</ErrorText>
            <button className="button secondary" disabled={busy} onClick={() => send()}>
              {busy ? 'Enviando…' : 'No me llegó: enviar otra vez'}
            </button>
            <p className="small">
              Revisa también la carpeta de spam. Si pides otro, espera un minuto entre uno y otro.
            </p>
          </>
        ) : (
          <>
            <h1>Recupera tu contraseña</h1>
            <p className="lead">Te enviaremos un enlace a tu correo para que elijas una nueva.</p>
            <form className="form" onSubmit={send} noValidate>
              <TextField kind="email" label="Tu correo" value={email} onChange={setEmail} last />
              <ErrorText>{problem}</ErrorText>
              <button className="button primary" disabled={busy}>
                {busy ? 'Enviando…' : 'Enviar enlace'}
              </button>
            </form>
          </>
        )}
        <button className="link" disabled={busy} onClick={onBack}>
          Volver a ingresar
        </button>
      </main>
    </div>
  );
}

type Checked =
  | { readonly state: 'checking' }
  | { readonly state: 'valid'; readonly link: ResetLink }
  | { readonly state: 'invalid'; readonly message: string };

/** The link of the email: whose account it is, and the new password twice. */
export function ResetPasswordScreen({ token }: { readonly token: string }) {
  const { app } = useApp();
  const navigate = useNavigate();
  const [checked, setChecked] = useState<Checked>({ state: 'checking' });
  const [asking, setAsking] = useState(false);

  useEffect(() => {
    let current = true;
    app.validateResetLink(token).then(
      (result) => {
        if (!current) return;
        setChecked(
          result.ok
            ? { state: 'valid', link: result.value }
            : { state: 'invalid', message: RESET_LINK_ERROR[result.error] },
        );
      },
      (e: unknown) => {
        if (current) setChecked({ state: 'invalid', message: failureText(e) });
      },
    );
    return () => {
      current = false;
    };
  }, [app, token]);

  /** Leaves the link (and its token) behind, to the sign-in. */
  const toSignIn = () => {
    app.showSignIn(true);
    void navigate('/', { replace: true });
  };

  if (asking) return <ForgotPassword email="" onBack={toSignIn} />;
  if (checked.state === 'checking') {
    return (
      <div className="screen center" role="status">
        <div className="spinner" />
        <span className="visually-hidden">Revisando el enlace</span>
      </div>
    );
  }
  if (checked.state === 'invalid') {
    return (
      <div className="screen white entry">
        <main className="content entry-start">
          <Brand />
          <h1>No pudimos usar este enlace</h1>
          <p className="lead">{checked.message}</p>
          <button className="button primary" onClick={() => setAsking(true)}>
            Pedir otro enlace
          </button>
          <button className="link" onClick={toSignIn}>
            Volver a ingresar
          </button>
        </main>
      </div>
    );
  }
  return (
    <NewPassword
      link={checked.link}
      onDone={() => void navigate('/', { replace: true })}
      onCancel={toSignIn}
    />
  );
}

function NewPassword({
  link,
  onDone,
  onCancel,
}: {
  readonly link: ResetLink;
  readonly onDone: () => void;
  readonly onCancel: () => void;
}) {
  const { app } = useApp();
  const { busy, problem, setProblem, submit } = useSubmit();
  const [password, setPassword] = useState('');
  const [again, setAgain] = useState('');

  const save = (e: FormEvent) => {
    e.preventDefault();
    const wrong = passwordProblem(password, again);
    if (wrong === 'TOO_SHORT') return setProblem(ACCOUNT_ERROR.TOO_SHORT);
    if (wrong === 'DIFFERENT') return setProblem('Las dos contraseñas no son iguales.');
    void submit(async () => {
      const failure = await app.resetPassword(link, password);
      if (failure === 'TOO_SHORT') return ACCOUNT_ERROR.TOO_SHORT;
      if (failure) return RESET_LINK_ERROR[failure];
      onDone();
      return null;
    });
  };

  return (
    <div className="screen white entry">
      <main className="content entry-start">
        <Brand />
        <h1>Hola, {link.name.split(' ')[0]}. Elige una nueva contraseña</h1>
        <section className="card soft">
          <dl className="facts">
            <div>
              <dt>Nombre</dt>
              <dd>
                <strong>{link.name}</strong>
              </dd>
            </div>
            <div>
              <dt>Tu correo</dt>
              <dd className="break">{link.email}</dd>
            </div>
          </dl>
        </section>
        <p className="small">
          Al guardarla entras con ella, y se cierra tu sesión en los demás celulares.
        </p>
        <form className="form" onSubmit={save} noValidate>
          {/* Lets the browser save the email together with the new password. */}
          <input type="email" autoComplete="username" value={link.email} readOnly hidden />
          <PasswordField
            label="Nueva contraseña"
            value={password}
            onChange={setPassword}
            help="Al menos 8 caracteres."
            isNew
          />
          <PasswordField label="Escríbela otra vez" value={again} onChange={setAgain} isNew last />
          <ErrorText>{problem}</ErrorText>
          <button className="button primary" disabled={busy}>
            {busy ? 'Guardando…' : 'Guardar contraseña'}
          </button>
        </form>
        <button className="link" disabled={busy} onClick={onCancel}>
          No soy yo
        </button>
      </main>
    </div>
  );
}
