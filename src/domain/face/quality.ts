/**
 * The quality number a parent sees (0..100). It never contradicts the checks: 82 or more means
 * every check passed, and the points above 82 tell how comfortable the detection was.
 */
import type { FrameAssessment } from './face-capture';
import type { CaptureSettings } from './face-capture-model';

export const CAPTURE_QUALITY = 82;

export function qualityScore(a: FrameAssessment, s: CaptureSettings): number {
  if (!a.face) return 0;
  const passed = a.checks.filter((c) => c.ok === true).length / a.checks.length;
  const room = 1 - s.minDetectionScore;
  const margin = Math.max(0, Math.min(1, (a.face.detectionScore - s.minDetectionScore) / room));
  const score = Math.round(CAPTURE_QUALITY * passed + (100 - CAPTURE_QUALITY) * margin);
  return a.ok ? score : Math.min(score, CAPTURE_QUALITY - 1);
}
