/** A simulated face that turns to each side, to walk through the capture without a person. */
import type { FaceEngine } from '@/application/ports';
import type { FaceSample } from '@/domain/face/face-capture-model';

const FRAME_MS = 120;
/** Frames each head turn lasts: front, one side, the other side. */
const FRAMES_PER_TURN = 14;
const TURNS = [2, 19, -18] as const;

export function demoFaceEngine(): FaceEngine {
  let frame = 0;
  const descriptor = [1, 0, 0];
  return {
    version: { name: 'human', version: '3.3.6' },
    load: async () => {},
    async detect() {
      await new Promise((done) => setTimeout(done, FRAME_MS));
      const yaw = TURNS[Math.floor(frame / FRAMES_PER_TURN) % TURNS.length] ?? 0;
      // A dark moment at the start of each turn, to see the guidance.
      const brightness = frame % FRAMES_PER_TURN < 4 ? 40 : 130;
      frame += 1;
      const sample: FaceSample = {
        detectionScore: 0.93,
        box: { x: 0.3, y: 0.2, width: 0.4, height: 0.6 },
        yaw,
        landmarks: 468,
        brightness,
        real: 0.9,
        live: 0.9,
        descriptor,
      };
      return [sample];
    },
    similarity: () => 94,
  };
}
