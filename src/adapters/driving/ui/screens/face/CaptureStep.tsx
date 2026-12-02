import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import type { FrameReport } from '@/application/face/face-registration';
import { nextPose, type QualityCheckKey } from '@/domain/face/face-capture';
import { FACE_POSES, type FacePose } from '@/domain/face/face-capture-model';
import { frameGuidance, poseInstruction } from '@/domain/face/face-guidance';
import { CAPTURE_QUALITY } from '@/domain/face/quality';
import { ArrowIcon, CheckIcon, CloseIcon, MuteIcon, SpeakerIcon } from '../../components/Icons';
import { Screen } from '../../components/Layout';
import { useVoiceGuide, voiceSupported } from '../../hooks/useVoiceGuide';
import { POSE_LABEL } from './face-labels';
import type { FaceCapture } from './useFaceCapture';

const INSTRUCTION: Readonly<Record<FacePose, string>> = {
  FRONT: 'Mira de frente a la cámara',
  RIGHT: 'Gira un poco la cabeza hacia tu derecha',
  LEFT: 'Gira un poco la cabeza hacia tu izquierda',
};

const SHORT_CHECK: Readonly<Record<QualityCheckKey, string>> = {
  face: 'Un solo rostro',
  detection: 'Se ve nítido',
  distance: 'Distancia',
  centered: 'Centrado',
  lighting: 'Luz',
  landmarks: 'Rostro completo',
  antiFraud: 'Rostro real',
};

/** The face box over the mirrored video, which covers its frame. */
function boxStyle(
  report: FrameReport | null,
  video: HTMLVideoElement | null,
): CSSProperties | null {
  const face = report?.assessment.face;
  if (!face || !video || !video.videoWidth || !video.clientWidth) return null;
  const { clientWidth: w, clientHeight: h, videoWidth: vw, videoHeight: vh } = video;
  const scale = Math.max(w / vw, h / vh);
  const left = face.box.x * vw * scale + (w - vw * scale) / 2;
  const top = face.box.y * vh * scale + (h - vh * scale) / 2;
  const width = face.box.width * vw * scale;
  return { left: w - left - width, top, width, height: face.box.height * vh * scale };
}

export function CaptureStep({
  capture,
  entry,
  onClose,
  onSkip,
}: {
  readonly capture: FaceCapture;
  readonly entry: string;
  readonly onClose: () => void;
  readonly onSkip: () => void;
}) {
  const { videoRef, status, progress, report, error, start } = capture;
  const [voice, setVoice] = useState(voiceSupported);
  const [box, setBox] = useState<CSSProperties | null>(null);
  const pose = nextPose(progress.poses);
  const capturing = status === 'capturing';

  const announcement = useMemo(() => (capturing ? poseInstruction(pose) : null), [capturing, pose]);
  const guidance = report ? frameGuidance(report.assessment, report.pose, pose) : null;
  useVoiceGuide({ enabled: voice, announcement, correction: guidance });

  useEffect(() => {
    setBox(boxStyle(report, videoRef.current));
  }, [report, videoRef]);

  const good = (report?.quality ?? 0) >= CAPTURE_QUALITY;
  const step = pose ? FACE_POSES.indexOf(pose) + 1 : FACE_POSES.length;
  const streak = capture.settings ? progress.streak / capture.settings.stableFrames : 0;

  return (
    <Screen
      white
      title="Registrar mi rostro"
      subtitle={`${entry}Captura automática`}
      back={onClose}
      backIcon={<CloseIcon size={26} />}
      aside={
        voiceSupported() && (
          <button className="voice" aria-pressed={voice} onClick={() => setVoice(!voice)}>
            {voice ? <SpeakerIcon /> : <MuteIcon />} Voz
          </button>
        )
      }
    >
      <div className={`camera ${good ? 'good' : ''}`}>
        <video ref={videoRef} playsInline muted autoPlay />
        <div className="oval" />
        {box && <div className="face-box" style={box} />}
        {capturing && <span className="camera-quality">Calidad {report?.quality ?? 0} %</span>}
        {status === 'starting' && (
          <div className="camera-message" role="status">
            <div className="spinner" />
            <p>Preparando la cámara. La primera vez puede tardar un poco.</p>
          </div>
        )}
        {status === 'idle' && (
          <div className="camera-message" role="alert">
            <p>{error ?? 'La cámara está apagada.'}</p>
            <button className="button primary" onClick={() => void start()}>
              Volver a intentar
            </button>
            <button className="button secondary" onClick={onSkip}>
              Registrarlo después
            </button>
          </div>
        )}
      </div>

      {capturing && pose && (
        <>
          <p className={`guidance ${good ? 'good' : ''}`}>
            {guidance?.text ?? 'Busca tu rostro en el óvalo.'}
          </p>
          <section className="pose-now">
            {pose !== 'FRONT' && (
              <span className={pose === 'LEFT' ? 'arrow left' : 'arrow'}>
                <ArrowIcon size={36} />
              </span>
            )}
            <div>
              <div className="row">
                <strong>{POSE_LABEL[pose]}</strong>
                <span className="small">
                  {step} de {FACE_POSES.length}
                </span>
              </div>
              <p>{INSTRUCTION[pose]}</p>
              <div className="bar">
                <span style={{ transform: `scaleX(${String(Math.min(1, streak))})` }} />
              </div>
            </div>
          </section>
          <section className="card quality">
            <div className={`quality-number ${good ? 'good' : ''}`}>{report?.quality ?? 0}</div>
            <ul className="checks two">
              {(report?.assessment.checks ?? []).map((c) => (
                <li
                  key={c.key}
                  className={c.ok === true ? 'ok' : c.ok === false ? 'bad' : 'waiting'}
                >
                  {c.ok === true ? (
                    <CheckIcon size={18} />
                  ) : (
                    <span className="mark">{c.ok === false ? '!' : '·'}</span>
                  )}
                  {SHORT_CHECK[c.key]}
                </li>
              ))}
            </ul>
          </section>
        </>
      )}

      <div className="three">
        {FACE_POSES.map((p) => {
          const done = progress.poses[p] !== undefined;
          return (
            <div
              key={p}
              className={`shot-frame small ${done ? 'done' : p === pose && capturing ? 'now' : ''}`}
            >
              {done && capture.photos[p] && <img src={capture.photos[p]} alt="" />}
              {done && <span className="shot-quality">{capture.qualities[p]} %</span>}
              <span className="shot-label">{POSE_LABEL[p]}</span>
            </div>
          );
        })}
      </div>
    </Screen>
  );
}
