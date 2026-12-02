import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import type { PosePhotos } from '@/application/ports';
import { FACE_POSES } from '@/domain/face/face-capture-model';
import { needsRegistration } from '@/domain/face/face-registration';
import { dateOf, timeOf } from '@/domain/time/time';
import { CheckIcon, ClockIcon } from '../../components/Icons';
import { Screen } from '../../components/Layout';
import { Badge, ErrorText } from '../../components/Pieces';
import { useApp, useSession } from '../../hooks/app-context';
import { useAction } from '../../hooks/useAction';
import { FACE_LABEL, POSE_LABEL } from './face-labels';

const TITLE = {
  NOT_REGISTERED: [
    'Aún no registras tu rostro',
    'Mientras tanto, recoge como siempre: el personal revisa tu DNI.',
  ],
  IN_REVIEW: [
    'Recibimos tus fotos',
    'Pasaron todos los controles. Ahora el colegio las revisa antes de activarlas en la puerta.',
  ],
  ACTIVE: ['Tu rostro está activo', 'La puerta ya puede reconocerte cuando recojas a tus hijos.'],
  REJECTED: [
    'Repite el registro',
    'El colegio no pudo aprobar tus fotos. Mientras tanto, recoge con tu DNI.',
  ],
} as const;

export function MyFaceScreen() {
  const { app } = useApp();
  const { profile } = useSession();
  const { busy, error, run } = useAction();
  const [photos, setPhotos] = useState<PosePhotos>({});
  const dialog = useRef<HTMLDialogElement>(null);
  const { face } = profile;
  const [title, text] = TITLE[face.status];
  const active = face.status === 'ACTIVE';

  useEffect(() => {
    let open = true;
    void app.face.photos().then((p) => {
      if (open) setPhotos(p);
    });
    return () => {
      open = false;
    };
  }, [app, face.status]);

  const erase = () =>
    run(async () => {
      await app.face.erase();
      dialog.current?.close();
      await app.refresh();
    });

  return (
    <Screen
      title="Mi rostro"
      subtitle={`${profile.fullName} · ${profile.school.name}`}
      back="/"
      tab="/quien-recoge"
    >
      <section className={face.status === 'REJECTED' ? 'card warn' : 'card info'}>
        <div className="row">
          <h2 className="big-title">{title}</h2>
          <Badge tone={FACE_LABEL[face.status].tone}>{FACE_LABEL[face.status].text}</Badge>
        </div>
        <p>{text}</p>
        {face.rejectedReason && (
          <p>
            <strong>Motivo:</strong> {face.rejectedReason}
          </p>
        )}
      </section>

      {needsRegistration(face) && (
        <Link className="button primary" to="/registrar-rostro">
          Registrar mi rostro
        </Link>
      )}

      {face.status === 'IN_REVIEW' && face.submittedAt !== null && (
        <>
          <section className="card">
            <h2>Estado del registro</h2>
            <ol className="timeline">
              <li className="done">
                <CheckIcon size={18} />
                <div>
                  <strong>Fotos enviadas</strong>
                  <p>
                    {dateOf(face.submittedAt)}, {timeOf(face.submittedAt)}. Pasaron los controles
                    del celular.
                  </p>
                </div>
              </li>
              <li className="now">
                <ClockIcon size={18} />
                <div>
                  <strong>Revisión del colegio</strong>
                  <p>En curso. Suele tomar menos de un día.</p>
                </div>
              </li>
              <li>
                <span />
                <div>
                  <strong>Activo en la puerta</strong>
                  <p>
                    Tras la aprobación, el personal confirma tu DNI en tu primer recojo, una sola
                    vez.
                  </p>
                </div>
              </li>
            </ol>
          </section>
          <p className="small">
            Mientras tanto, recoge como siempre: el personal revisa tu DNI. Te avisaremos cuando se
            active.
          </p>
        </>
      )}

      {Object.keys(photos).length > 0 && (
        <div className="three">
          {FACE_POSES.map((p) => (
            <div key={p} className="shot-frame small">
              {photos[p] && <img src={photos[p]} alt={`Tu foto: ${POSE_LABEL[p].toLowerCase()}`} />}
              <span className="shot-label">{POSE_LABEL[p]}</span>
            </div>
          ))}
        </div>
      )}

      {(active || face.status === 'IN_REVIEW') && (
        <button className="link danger" onClick={() => dialog.current?.showModal()}>
          Borrar mi rostro
        </button>
      )}
      <dialog ref={dialog} className="dialog" aria-label="Borrar mi rostro">
        <h2>¿Borrar tu rostro?</h2>
        <p>
          Se borran tus fotos y tu huella facial. Para recoger, mostrarás tu DNI. Puedes registrarlo
          de nuevo cuando quieras.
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
