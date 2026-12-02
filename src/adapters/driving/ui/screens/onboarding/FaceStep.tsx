import type { SessionInfo } from '@/application/ports';
import { useApp } from '../../hooks/app-context';
import { FaceRegistrationFlow } from '../face/FaceRegistrationFlow';
import { useStepLabel } from './useStepLabel';

/** The last step of the first entry: registering the face, or leaving it for later. */
export function FaceStep({ session }: { readonly session: SessionInfo }) {
  const { app } = useApp();
  const step = useStepLabel('FACE', session);
  const skip = () => app.answer({ faceAnswered: true });
  return (
    <FaceRegistrationFlow
      profile={session.profile}
      entryStep={step}
      onSkip={skip}
      onSent={async () => {
        app.answer({ faceAnswered: true });
        await app.refresh();
      }}
    />
  );
}
