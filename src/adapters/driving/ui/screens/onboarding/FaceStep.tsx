import type { Profile } from '@/domain/family/family';
import { useApp } from '../../hooks/app-context';
import { FaceRegistrationFlow } from '../face/FaceRegistrationFlow';
import { useStepLabel } from './useStepLabel';

/** The last step of the first entry: registering the face, or leaving it for later. */
export function FaceStep({ profile }: { readonly profile: Profile }) {
  const { app } = useApp();
  const step = useStepLabel('FACE', profile);
  return (
    <FaceRegistrationFlow
      profile={profile}
      entryStep={step}
      onSkip={() => app.answer({ faceAnswered: true })}
      onSent={async () => {
        app.answer({ faceAnswered: true });
        await app.refresh();
      }}
    />
  );
}
