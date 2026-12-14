import { useCallback, useEffect, useRef, useState } from 'react';
import type { FrameReport } from '@/application/face/face-registration';
import {
  NO_PROGRESS,
  discardPose,
  nextPose,
  recordFrame,
  type CaptureProgress,
} from '@/domain/face/face-capture';
import type { CaptureSettings, FacePose } from '@/domain/face/face-capture-model';

/** Photos of each pose, only to show them on this screen: they never leave the phone. */
type PosePhotos = Readonly<Partial<Record<FacePose, string>>>;
import { CaptureRulesUnavailableError } from '@/application/shared/errors';
import { useApp } from '../../hooks/app-context';
import { useCamera } from '../../hooks/useCamera';

export type CaptureStatus = 'idle' | 'starting' | 'capturing' | 'done';

const HAVE_CURRENT_DATA = 2;
const PHOTO_WIDTH = 360;

const nextFrame = () => new Promise<void>((done) => requestAnimationFrame(() => done()));

/** Draws the current frame; it only becomes a photo if that frame is the one kept. */
function draw(video: HTMLVideoElement, canvas: HTMLCanvasElement) {
  canvas.width = PHOTO_WIDTH;
  canvas.height = Math.round((PHOTO_WIDTH * video.videoHeight) / video.videoWidth) || PHOTO_WIDTH;
  canvas.getContext('2d')?.drawImage(video, 0, 0, canvas.width, canvas.height);
}

type Qualities = Readonly<Partial<Record<FacePose, number>>>;

/** Camera, frame analysis and the 3 poses. Everything stays in memory. */
export function useFaceCapture() {
  const { app } = useApp();
  const { videoRef, start: startCamera, stop: stopCamera, error: cameraError } = useCamera();
  const [status, setStatus] = useState<CaptureStatus>('idle');
  const [progress, setProgress] = useState<CaptureProgress>(NO_PROGRESS);
  const [report, setReport] = useState<FrameReport | null>(null);
  const [settings, setSettings] = useState<CaptureSettings | null>(null);
  const [photos, setPhotos] = useState<PosePhotos>({});
  const [qualities, setQualities] = useState<Qualities>({});
  const [seconds, setSeconds] = useState(0);
  const [failure, setFailure] = useState<string | null>(null);

  // The frame loop reads these between renders.
  const rules = useRef<CaptureSettings | null>(null);
  const current = useRef<CaptureProgress>(NO_PROGRESS);
  const loop = useRef(0);
  const best = useRef<{ photo: string; quality: number } | null>(null);
  const spent = useRef(0);

  const update = useCallback((next: CaptureProgress) => {
    current.current = next;
    setProgress(next);
  }, []);

  const finish = useCallback(
    (next: CaptureStatus) => {
      loop.current += 1;
      stopCamera();
      setReport(null);
      setStatus(next);
    },
    [stopCamera],
  );

  const analyze = useCallback(async () => {
    const id = loop.current;
    const startedAt = performance.now();
    const canvas = document.createElement('canvas');
    best.current = null;
    try {
      while (loop.current === id) {
        await nextFrame();
        const video = videoRef.current;
        const settingsNow = rules.current;
        if (loop.current !== id || !video || !settingsNow) return;
        if (video.readyState < HAVE_CURRENT_DATA) continue;
        draw(video, canvas);
        const before = current.current;
        const r = await app.face.analyze(video, before.poses, settingsNow);
        if (loop.current !== id) return;
        const next = recordFrame(before, r.candidate, settingsNow.stableFrames);
        if (!r.candidate) best.current = null;
        else {
          const { pose } = r.candidate;
          if ([next.best, next.poses[pose]].includes(r.candidate) || !best.current) {
            best.current = { photo: canvas.toDataURL('image/jpeg', 0.85), quality: r.quality };
          }
          const kept = best.current;
          if (next.poses[pose]) {
            setPhotos((p) => ({ ...p, [pose]: kept.photo }));
            setQualities((q) => ({ ...q, [pose]: kept.quality }));
            best.current = null;
          }
        }
        update(next);
        setReport(r);
        if (!nextPose(next.poses)) {
          spent.current += performance.now() - startedAt;
          setSeconds(Math.max(1, Math.round(spent.current / 1000)));
          finish('done');
        }
      }
    } catch {
      setFailure('Se interrumpió el análisis de la cámara. Vuelve a abrirla.');
      finish('idle');
    }
  }, [app, finish, update, videoRef]);

  /** Loads the rules and models, turns the camera on and captures the poses that are missing. */
  const start = useCallback(async () => {
    loop.current += 1;
    const id = loop.current;
    setFailure(null);
    setStatus('starting');
    try {
      // The camera first: the permission dialog answers the tap, not a wait.
      const on = await startCamera();
      if (loop.current !== id) return on ? stopCamera() : undefined;
      if (!on) return setStatus('idle');
      const prepared = await app.face.prepare();
      if (loop.current !== id) return;
      rules.current = prepared;
      setSettings(prepared);
    } catch (e) {
      if (loop.current !== id) return;
      setFailure(
        e instanceof CaptureRulesUnavailableError
          ? 'Todavía no se puede registrar el rostro desde la app. Hazlo en la secretaría del colegio.'
          : 'No se pudo iniciar el reconocimiento en este celular. Revisa tu internet y vuelve a intentarlo.',
      );
      finish('idle');
      return;
    }
    setStatus('capturing');
    void analyze();
  }, [analyze, app, finish, startCamera, stopCamera]);

  const cancel = useCallback(() => {
    finish('idle');
    update(NO_PROGRESS);
    setPhotos({});
    setQualities({});
    setFailure(null);
    spent.current = 0;
  }, [finish, update]);

  /** Takes only one pose again. */
  const retake = useCallback(
    (pose: FacePose) => {
      update(discardPose(current.current, pose));
      void start();
    },
    [start, update],
  );

  // Phones stop the camera of an app in the background.
  useEffect(() => {
    const onHidden = () => {
      if (document.visibilityState !== 'hidden') return;
      if (status !== 'capturing') return;
      setFailure('La cámara se apagó al salir de la app. Vuelve a abrirla para seguir.');
      finish('idle');
    };
    document.addEventListener('visibilitychange', onHidden);
    return () => document.removeEventListener('visibilitychange', onHidden);
  }, [finish, status]);

  useEffect(
    () => () => {
      loop.current += 1;
    },
    [],
  );

  return {
    videoRef,
    status,
    progress,
    report,
    settings,
    photos,
    qualities,
    seconds,
    error: failure ?? cameraError,
    start,
    retake,
    cancel,
  };
}

export type FaceCapture = ReturnType<typeof useFaceCapture>;
