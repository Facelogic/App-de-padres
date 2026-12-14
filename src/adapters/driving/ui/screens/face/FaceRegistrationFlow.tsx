import { useState } from 'react';
import { FACE_POSES, type FacePose } from '@/domain/face/face-capture-model';
import { CONSENT } from '@/domain/face/face-registration';
import { CAPTURE_QUALITY } from '@/domain/face/quality';
import type { Profile } from '@/domain/family/family';
import { CameraIcon, CheckIcon, MobileIcon, PersonIcon, SunIcon } from '../../components/Icons';
import { Screen } from '../../components/Layout';
import { ErrorText } from '../../components/Pieces';
import { useApp } from '../../hooks/app-context';
import { useAction } from '../../hooks/useAction';
import { CaptureStep } from './CaptureStep';
import { POSE_LABEL } from './face-labels';
import { useFaceCapture, type FaceCapture } from './useFaceCapture';

interface FlowProps {
  readonly profile: Profile;
  /** "Paso 4 de 4" of the first entry. */
  readonly entryStep?: string | null;
  readonly onSkip: () => void;
  readonly onSent: () => Promise<void>;
}

type Stage = 'consent' | 'prepare' | 'capture' | 'review';

/** Consent, preparation, capture and review. Nothing is kept until the photos are sent. */
export function FaceRegistrationFlow({ profile, entryStep, onSkip, onSent }: FlowProps) {
  const { app } = useApp();
  const capture = useFaceCapture();
  const { busy, error, run } = useAction();
  const [stage, setStage] = useState<Stage>('consent');
  const [authorized, setAuthorized] = useState(false);
  const [imageUse, setImageUse] = useState(profile.consents.imageUse);

  const shown: Stage = stage === 'capture' && capture.status === 'done' ? 'review' : stage;
  const entry = entryStep ? `${entryStep} · ` : '';
  const skip = (
    <button className="link centered" onClick={onSkip}>
      Ahora no
    </button>
  );
  const openCamera = () => {
    setStage('capture');
    void capture.start();
  };
  const closeCamera = () => {
    capture.cancel();
    setStage('prepare');
  };
  const retake = (pose: FacePose) => {
    setStage('capture');
    capture.retake(pose);
  };
  const restart = () => {
    capture.cancel();
    openCamera();
  };
  const send = () =>
    run(async () => {
      const { settings } = capture;
      if (!settings) throw new Error('There is no capture.');
      await app.face.submit(capture.progress.poses, imageUse, settings);
      await onSent();
    });

  if (shown === 'consent') {
    return (
      <Screen
        white
        title="Registrar mi rostro"
        subtitle={`${entry}Consentimiento`}
        back={entryStep ? undefined : onSkip}
        footer={
          <>
            <button
              className="button primary"
              disabled={!authorized}
              onClick={() => setStage('prepare')}
            >
              Aceptar y continuar
            </button>
            {skip}
          </>
        }
      >
        <Consent profile={profile} />
        <label className="check">
          <input
            type="checkbox"
            checked={authorized}
            onChange={(e) => setAuthorized(e.target.checked)}
          />
          <span>
            <strong>Autorizo</strong> el registro y uso de mi rostro (dato biométrico) para el
            recojo de mis hijos. <strong>Necesario para registrarlo.</strong>
          </span>
        </label>
        <label className="check">
          <input
            type="checkbox"
            checked={imageUse}
            onChange={(e) => setImageUse(e.target.checked)}
          />
          <span>
            <strong>Autorizo</strong> que mi foto aparezca en los avisos de salida que reciben los
            otros tutores. Opcional.
          </span>
        </label>
        <p className="small">
          Registrar tu rostro es voluntario: sin él, recoges mostrando tu documento. Texto versión{' '}
          {CONSENT.version}, del {CONSENT.date}. Si cambia, te lo pediremos de nuevo.
        </p>
      </Screen>
    );
  }

  if (shown === 'prepare') {
    return (
      <Screen
        white
        title="Registrar mi rostro"
        subtitle={`${entry}Preparación`}
        back={() => setStage('consent')}
        footer={
          <>
            <button className="button primary" onClick={openCamera}>
              <CameraIcon /> Abrir la cámara
            </button>
            <p className="small centered-text">
              Tu celular pedirá permiso para usar la cámara: elige Permitir.
            </p>
            {skip}
          </>
        }
      >
        <Preparation />
      </Screen>
    );
  }

  if (shown === 'capture') {
    return <CaptureStep capture={capture} entry={entry} onClose={closeCamera} onSkip={onSkip} />;
  }

  return (
    <Screen
      white
      title="Registrar mi rostro"
      subtitle={`${entry}Revisión`}
      back={closeCamera}
      footer={
        <>
          <ErrorText>{error}</ErrorText>
          <button className="button primary" disabled={busy} onClick={() => void send()}>
            {busy ? 'Enviando…' : 'Enviar al colegio'}
          </button>
          <button className="button secondary" disabled={busy} onClick={restart}>
            Empezar de nuevo
          </button>
        </>
      }
    >
      <Review capture={capture} busy={busy} onRetake={retake} />
    </Screen>
  );
}

function Consent({ profile }: { readonly profile: Profile }) {
  const children = profile.children.map((c) => `a ${c.firstName}`).join(' o ') || 'a tus hijos';
  return (
    <>
      <div>
        <h2 className="big-title">Antes de empezar</h2>
        <p className="lead">Esto es lo que pasa con tu rostro. Léelo con calma.</p>
      </div>
      <dl className="consent">
        <dt>Qué guardamos</dt>
        <dd>
          Una huella facial: números calculados de 3 fotos de tu rostro. Las fotos no salen de tu
          celular.
        </dd>
        <dt>Para qué</dt>
        <dd>
          Solo para reconocerte en la puerta del {profile.school.name} cuando recojas {children}.
        </dd>
        <dt>Quién lo ve</dt>
        <dd>Solo el sistema de reconocimiento del colegio. No se comparte con nadie más.</dd>
        <dt>Hasta cuándo</dt>
        <dd>Mientras autorices su uso. Si retiras la autorización, se borra.</dd>
        <dt>Tus derechos</dt>
        <dd>
          Borrar tu rostro desde Mi rostro, o pedir al colegio ver o corregir tus datos (Ley 29733).
        </dd>
      </dl>
    </>
  );
}

const TIPS = [
  { Icon: SunIcon, title: 'Luz de frente', text: 'Sin una ventana a tu espalda.' },
  { Icon: PersonIcon, title: 'Rostro despejado', text: 'Sin lentes oscuros, gorra ni mascarilla.' },
  { Icon: MobileIcon, title: 'A la altura de los ojos', text: 'Brazo estirado y celular quieto.' },
  { Icon: PersonIcon, title: 'Solo tú', text: 'Que no aparezca nadie más.' },
] as const;

/** The head turned: where the features sit inside the oval. */
const TURN: Readonly<Record<FacePose, number>> = { FRONT: 0, RIGHT: 7, LEFT: -7 };

function Preparation() {
  return (
    <>
      <h2 className="big-title">Prepárate. Toma 1 minuto</h2>
      <div className="tips">
        {TIPS.map(({ Icon, title, text }) => (
          <div key={title} className="tip">
            <Icon size={28} />
            <strong>{title}</strong>
            <p>{text}</p>
          </div>
        ))}
      </div>
      <h2>Vas a hacer 3 poses</h2>
      <div className="three">
        {FACE_POSES.map((pose, i) => (
          <div key={pose} className="pose-card">
            <svg viewBox="0 0 60 70" aria-hidden="true">
              <ellipse cx="30" cy="35" rx="21" ry="27" />
              <g transform={`translate(${String(TURN[pose])} 0)`}>
                <path d="M23 28v.1M37 28v.1M30 30v9M24 46h12" />
              </g>
            </svg>
            <span>
              <strong>{i + 1}.</strong> {POSE_LABEL[pose]}
            </span>
          </div>
        ))}
      </div>
      <p className="small">
        Gira solo la cabeza, sin mover los hombros. La foto se toma sola cuando la calidad llega a{' '}
        {CAPTURE_QUALITY} %: no hay botón ni fotos de la galería. Te guiamos por voz.
      </p>
    </>
  );
}

function Review({
  capture,
  busy,
  onRetake,
}: {
  readonly capture: FaceCapture;
  readonly busy: boolean;
  readonly onRetake: (pose: FacePose) => void;
}) {
  const { app } = useApp();
  const { poses } = capture.progress;
  const agreement = app.face.agreement(poses);
  const turns = FACE_POSES.map(
    (p) => `${String(Math.round(Math.abs(poses[p]?.quality.yaw ?? 0)))}°`,
  );
  return (
    <>
      <div>
        <h2 className="big-title">Revisa tus 3 fotos</h2>
        <p className="lead">Si alguna no se ve bien, repítela.</p>
      </div>
      <div className="three">
        {FACE_POSES.map((pose) => (
          <div key={pose} className="shot">
            <div className="shot-frame done">
              {capture.photos[pose] && (
                <img
                  src={capture.photos[pose]}
                  alt={`Tu foto: ${POSE_LABEL[pose].toLowerCase()}`}
                />
              )}
              <span className="shot-quality">{capture.qualities[pose]} %</span>
            </div>
            <strong>{POSE_LABEL[pose]}</strong>
            <button className="link" disabled={busy} onClick={() => onRetake(pose)}>
              Repetir
            </button>
          </div>
        ))}
      </div>
      <section className="card soft">
        <h2>Revisado en tu celular</h2>
        <ul className="checks">
          <li>
            <CheckIcon size={20} /> Las 3 fotos son de la misma persona
            {agreement === null ? '' : ` (${String(Math.round(agreement))} %)`}
          </li>
          <li>
            <CheckIcon size={20} /> Rostro real y en vivo en las 3
          </li>
          <li>
            <CheckIcon size={20} /> Giros correctos: {turns[0]}, {turns[1]} y {turns[2]} al lado
            contrario
          </li>
          <li>
            <CheckIcon size={20} /> Tomadas en {capture.seconds} segundos
          </li>
        </ul>
      </section>
      <p className="small">
        Solo se envía tu huella facial, no las fotos. El sistema la vuelve a revisar y, si está
        bien, la puerta ya podrá reconocerte.
      </p>
    </>
  );
}
