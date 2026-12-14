import { needsRegistration } from '@/domain/face/face-registration';
import type { Profile } from '@/domain/family/family';
import { numberedSteps, type Step } from '@/domain/onboarding/onboarding';
import { useState } from 'react';
import { useApp } from '../../hooks/app-context';

/** "Paso 2 de 3" */
export function useStepLabel(step: Step, profile: Profile): string | null {
  const { installer } = useApp().app.ports;
  // Fixed when the screen opens: installing must not renumber the step being read.
  const [standalone] = useState(() => installer.isStandalone());
  const steps = numberedSteps(standalone, needsRegistration(profile.face));
  const index = steps.indexOf(step);
  return index < 0 ? null : `Paso ${String(index + 1)} de ${String(steps.length)}`;
}
