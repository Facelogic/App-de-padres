// Shared with Administrador: change both.
/**
 * FaceEngine with Human (@vladmandic/human), with the configuration MKB used in production.
 *
 * - The library and its models load on demand, the first time a capture starts, so they do
 *   not weigh on the rest of the app.
 * - The version is pinned in package.json and checked when loading: descriptors of another
 *   version are not comparable with the ones the API already stores.
 * - Order of backends: GPU (WebGL), then WebAssembly, then CPU. Without a GPU it still works,
 *   only slower.
 */
import type { Config, FaceResult, Human } from '@vladmandic/human';
import type { FaceEngine, FaceFrame } from '@/application/ports';
import type { FaceEngineVersion, FaceSample } from '@/domain/face/face-capture-model';

const ENGINE: FaceEngineVersion = { name: 'human', version: '3.3.6' };

/** The models of the pinned version, served by the app itself (scripts/copy-models.mjs). */
export const DEFAULT_MODELS_URL = '/models/';

type Backend = 'webgl' | 'wasm' | 'cpu';

type DeepPartial<T> = { [K in keyof T]?: T[K] extends object ? DeepPartial<T[K]> : T[K] };

function configFor(backend: Backend, modelBasePath: string): DeepPartial<Config> {
  return {
    backend,
    modelBasePath,
    debug: false,
    async: true,
    warmup: 'face',
    // No cache: by default Human reuses results while the frame changes little and computes
    // the descriptor every 3 s, which would keep the previous person's face.
    cacheSensitivity: 0,
    filter: { enabled: true, equalization: true, flip: false },
    face: {
      enabled: true,
      detector: {
        rotation: true,
        maxDetected: 3,
        minConfidence: 0.5,
        skipFrames: 0,
        skipTime: 0,
        return: false,
        mask: false,
      },
      mesh: { enabled: true },
      attention: { enabled: false },
      iris: { enabled: false },
      emotion: { enabled: false },
      gear: { enabled: false },
      description: { enabled: true, skipFrames: 0, skipTime: 0, minConfidence: 0.1 },
      antispoof: { enabled: true, skipFrames: 0, skipTime: 0 },
      liveness: { enabled: true, skipFrames: 0, skipTime: 0 },
    },
    body: { enabled: false },
    hand: { enabled: false },
    object: { enabled: false },
    gesture: { enabled: false },
    segmentation: { enabled: false },
  };
}

function webglAvailable(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl2') ?? canvas.getContext('webgl'));
  } catch {
    return false;
  }
}

async function startHuman(modelBasePath: string): Promise<Human> {
  const { Human: HumanClass } = await import('@vladmandic/human');
  const backends: readonly Backend[] = webglAvailable()
    ? ['webgl', 'wasm', 'cpu']
    : ['wasm', 'cpu'];
  let lastError: unknown = null;
  for (const backend of backends) {
    try {
      // Human merges the nested defaults, so a partial configuration is enough.
      const human = new HumanClass(configFor(backend, modelBasePath) as Partial<Config>);
      if (human.version !== ENGINE.version) {
        throw new Error(`Human ${human.version} instead of ${ENGINE.version}`);
      }
      await human.load();
      await human.warmup();
      return human;
    } catch (e) {
      lastError = e;
    }
  }
  throw lastError ?? new Error('Human could not start with any backend.');
}

/** Small copy of the face to measure its light: enough for an average and cheap per frame. */
const LIGHT_SAMPLE = 24;

/** Average luminance (0..255) of the face, or null if the browser cannot read the pixels. */
function brightnessOf(
  frame: FaceFrame,
  face: FaceResult,
  canvas: HTMLCanvasElement,
): number | null {
  const [x, y, width, height] = face.box;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context || width < 2 || height < 2) return null;
  try {
    context.drawImage(frame, x, y, width, height, 0, 0, LIGHT_SAMPLE, LIGHT_SAMPLE);
    const pixels = context.getImageData(0, 0, LIGHT_SAMPLE, LIGHT_SAMPLE).data;
    let sum = 0;
    for (let i = 0; i < pixels.length; i += 4) {
      sum += 0.299 * (pixels[i] ?? 0) + 0.587 * (pixels[i + 1] ?? 0) + 0.114 * (pixels[i + 2] ?? 0);
    }
    return sum / (pixels.length / 4);
  } catch {
    return null;
  }
}

function toSample(face: FaceResult, brightness: number | null): FaceSample {
  const [x, y, width, height] = face.boxRaw;
  const angle = face.rotation?.angle;
  return {
    detectionScore: face.boxScore,
    box: { x, y, width, height },
    yaw: angle ? (angle.yaw * 180) / Math.PI : null,
    landmarks: face.mesh.length,
    brightness,
    real: face.real ?? null,
    live: face.live ?? null,
    descriptor: face.embedding?.length ? face.embedding : null,
  };
}

function lightCanvas(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = LIGHT_SAMPLE;
  canvas.height = LIGHT_SAMPLE;
  return canvas;
}

export function humanFaceEngine({ modelBasePath = DEFAULT_MODELS_URL } = {}): FaceEngine {
  let starting: Promise<Human> | null = null;
  let human: Human | null = null;
  let canvas: HTMLCanvasElement | null = null;

  function ready(): Promise<Human> {
    starting ??= startHuman(modelBasePath).then(
      (h) => (human = h),
      (e: unknown) => {
        starting = null; // a later capture can try again
        throw e;
      },
    );
    return starting;
  }

  return {
    version: ENGINE,
    load: async () => {
      await ready();
    },
    detect: async (frame) => {
      const result = await (await ready()).detect(frame);
      canvas ??= lightCanvas();
      const light = canvas;
      return result.face.map((f) => toSample(f, brightnessOf(frame, f, light)));
    },
    similarity: (a, b) => {
      if (!human) throw new Error('The face engine is not loaded: call load() first.');
      if (a.length === 0 || a.length !== b.length) return 0;
      // Human normalizes it so that above 50 it is considered the same person.
      return human.match.similarity([...a], [...b]) * 100;
    },
  };
}
