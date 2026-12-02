// Shared with Administrador: change both.
import { useCallback, useEffect, useRef, useState } from 'react';

/** Resolution asked of the camera: more pixels on the face give a better descriptor. */
const VIDEO: MediaTrackConstraints = {
  width: { ideal: 1280 },
  height: { ideal: 720 },
  facingMode: 'user',
};

function cameraError(e: unknown): string {
  const name = e instanceof DOMException ? e.name : '';
  if (name === 'NotAllowedError')
    return 'No diste permiso para usar la cámara. Actívalo en los ajustes del celular o del navegador y vuelve a intentarlo.';
  if (name === 'NotFoundError') return 'No se encontró una cámara en este celular.';
  if (name === 'NotReadableError')
    return 'La cámara está en uso por otra aplicación. Ciérrala y vuelve a intentarlo.';
  return 'No se pudo encender la cámara.';
}

/** The device camera in a `<video>`: it starts on demand and always stops when leaving the screen. */
export function useCamera() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const [error, setError] = useState<string | null>(null);

  const stop = useCallback(() => {
    stream.current?.getTracks().forEach((track) => track.stop());
    stream.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
  }, []);

  /** True when the video is playing. */
  const start = useCallback(async (): Promise<boolean> => {
    setError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setError('Este navegador no permite usar la cámara. Usa Chrome o Safari actualizados.');
      return false;
    }
    try {
      stop();
      stream.current = await navigator.mediaDevices.getUserMedia({ video: VIDEO, audio: false });
      const video = videoRef.current;
      if (!video) throw new Error('The video element is not mounted.');
      video.srcObject = stream.current;
      await video.play();
      return true;
    } catch (e) {
      stop();
      setError(cameraError(e));
      return false;
    }
  }, [stop]);

  useEffect(() => stop, [stop]);

  return { videoRef, start, stop, error };
}
