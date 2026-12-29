import { useRef } from 'react';
import { Link } from 'react-router';
import { needsRegistration } from '@/domain/face/face-registration';
import { Screen } from '../../components/Layout';
import { Badge, ErrorText } from '../../components/Pieces';
import { useApp, useProfile } from '../../hooks/app-context';
import { useAction } from '../../hooks/useAction';
import { FACE_LABEL } from './face-labels';

const TEXT = {
  NOT_REGISTERED: [
    'Aún no registras tu rostro',
    'Mientras tanto, recoge como siempre: el personal revisa tu documento.',
  ],
  ACTIVE: [
    'Tu rostro está registrado',
    'La puerta ya puede reconocerte cuando recojas a tus hijos. En tu primer recojo, el personal confirma tu documento una sola vez.',
  ],
} as const;

export function MyFaceScreen() {
  const { app } = useApp();
  const profile = useProfile();
  const { busy, error, run, clear } = useAction();
  const dialog = useRef<HTMLDialogElement>(null);
  const { face } = profile;
  const [title, text] = TEXT[face.status];

  const erase = () =>
    run(async () => {
      await app.face.erase();
      dialog.current?.close();
      await app.refresh();
    });

  return (
    <Screen
      title="Mi rostro"
      subtitle={`${profile.name} · ${profile.school.name}`}
      back="/"
      tab="/quien-recoge"
    >
      <section className="card info">
        <div className="row">
          <h2 className="big-title">{title}</h2>
          <Badge tone={FACE_LABEL[face.status].tone}>{FACE_LABEL[face.status].text}</Badge>
        </div>
        <p>{text}</p>
      </section>

      {needsRegistration(face) ? (
        <Link className="button primary" to="/registrar-rostro">
          Registrar mi rostro
        </Link>
      ) : (
        <button className="link danger" onClick={() => dialog.current?.showModal()}>
          Borrar mi rostro
        </button>
      )}
      <dialog ref={dialog} className="dialog" aria-label="Borrar mi rostro" onClose={clear}>
        <h2>¿Borrar tu rostro?</h2>
        <p>
          Retiras tu autorización y se borra tu huella facial. Para recoger, mostrarás tu documento.
          Puedes registrarlo de nuevo cuando quieras.
        </p>
        <ErrorText>{error}</ErrorText>
        <button className="button danger" disabled={busy} onClick={() => void erase()}>
          {busy ? 'Borrando…' : 'Sí, borrar'}
        </button>
        <button
          className="button secondary"
          disabled={busy}
          onClick={() => dialog.current?.close()}
        >
          Cancelar
        </button>
      </dialog>
    </Screen>
  );
}
