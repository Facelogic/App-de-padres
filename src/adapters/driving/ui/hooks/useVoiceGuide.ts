// Shared with Administrador: change both.
import { useCallback, useEffect, useRef } from 'react';
import type { Guidance } from '@/domain/face/face-guidance';

/** A correction must last this long before it is said: the analysis changes on every frame. */
const STABLE_MS = 800;
/** An instruction the person has not followed is said again after this time. */
const REPEAT_MS = 6000;
/** After a new pose is announced, corrections wait this long so the person can turn. */
const ANNOUNCEMENT_MS = 3000;

/** Spanish accents in order of preference; any Spanish voice is better than none. */
const ACCENTS = ['es-pe', 'es-419', 'es-us', 'es-mx', 'es-es'];

export const voiceSupported = (): boolean =>
  typeof window !== 'undefined' && 'speechSynthesis' in window;

function spanishVoice(): SpeechSynthesisVoice | null {
  const voices = window.speechSynthesis
    .getVoices()
    .filter((v) => v.lang.toLowerCase().startsWith('es'));
  for (const accent of ACCENTS) {
    const voice = voices.find((v) => v.lang.toLowerCase() === accent);
    if (voice) return voice;
  }
  return voices[0] ?? null;
}

/**
 * Says the capture instructions with the browser's voice (Web Speech API).
 * - `announcement` (a new pose, or the end) is said at once, cutting off what was being said.
 * - `correction` (what to fix in the current frame) is said once it lasts a moment, without
 *   cutting anything off, and again every few seconds while it does not change.
 */
export function useVoiceGuide({
  enabled,
  announcement,
  correction,
}: {
  readonly enabled: boolean;
  readonly announcement: Guidance | null;
  readonly correction: Guidance | null;
}): void {
  const lastSaid = useRef({ key: '', at: 0 });
  const quietUntil = useRef(0);
  const latestCorrection = useRef<Guidance | null>(null);

  const say = useCallback((g: Guidance, interrupt: boolean) => {
    const speech = window.speechSynthesis;
    if (interrupt) speech.cancel();
    else if (speech.speaking || speech.pending) return;
    const utterance = new SpeechSynthesisUtterance(g.text);
    utterance.lang = 'es-PE';
    const voice = spanishVoice();
    if (voice) utterance.voice = voice;
    speech.speak(utterance);
    lastSaid.current = { key: g.key, at: Date.now() };
  }, []);

  useEffect(() => {
    latestCorrection.current = correction;
  });

  useEffect(() => {
    if (!enabled || !announcement || !voiceSupported()) return;
    say(announcement, true);
    quietUntil.current = Date.now() + ANNOUNCEMENT_MS;
  }, [enabled, announcement, say]);

  const correctionKey = correction?.key ?? null;
  useEffect(() => {
    if (!enabled || !correctionKey || !voiceSupported()) return;
    const speak = () => {
      const g = latestCorrection.current;
      if (!g || g.key !== correctionKey || Date.now() < quietUntil.current) return;
      if (lastSaid.current.key === g.key && Date.now() - lastSaid.current.at < REPEAT_MS) return;
      say(g, false);
    };
    const first = setTimeout(speak, Math.max(STABLE_MS, quietUntil.current - Date.now()));
    const again = setInterval(() => {
      if (latestCorrection.current?.repeat) speak();
    }, REPEAT_MS);
    return () => {
      clearTimeout(first);
      clearInterval(again);
    };
  }, [enabled, correctionKey, say]);

  // Silence when the voice is turned off or the screen closes.
  useEffect(() => {
    if (!enabled || !voiceSupported()) return;
    return () => window.speechSynthesis.cancel();
  }, [enabled]);
}
