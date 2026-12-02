import { Navigate, useNavigate } from 'react-router';
import { needsRegistration } from '@/domain/face/face-registration';
import { useApp, useSession } from '../../hooks/app-context';
import { FaceRegistrationFlow } from './FaceRegistrationFlow';

/** Registering the face later, from Hoy or Mi rostro. */
export function RegisterFaceScreen() {
  const { app } = useApp();
  const { profile } = useSession();
  const navigate = useNavigate();
  if (!needsRegistration(profile.face)) return <Navigate to="/mi-rostro" replace />;
  return (
    <FaceRegistrationFlow
      profile={profile}
      onSkip={() => void navigate('/')}
      onSent={async () => {
        await app.refresh();
        void navigate('/mi-rostro', { replace: true });
      }}
    />
  );
}
