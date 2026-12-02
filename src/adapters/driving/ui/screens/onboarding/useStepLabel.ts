import { useState } from 'react';
import { needsRegistration } from '@/domain/face/face-registration';
import { numberedSteps, type Step } from '@/domain/onboarding/onboarding';
import type { SessionInfo } from '@/application/ports';
import { useApp } from '../../hooks/app-context';

/** "Paso 2 de 4" */
export function useStepLabel(step: Step, session: SessionInfo): string | null {
  const { installer } = useApp().app.ports;
  // Fixed when the screen opens: installing must not renumber the step being read.
  const [standalone] = useState(() => installer.isStandalone());
  const steps = numberedSteps(
    { platform: installer.platform, standalone },
    needsRegistration(session.profile.face),
  );
  const index = steps.indexOf(step);
  return index < 0 ? null : `Paso ${String(index + 1)} de ${String(steps.length)}`;
}
