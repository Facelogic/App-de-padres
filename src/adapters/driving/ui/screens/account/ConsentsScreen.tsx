/** Mis autorizaciones: each one changes on its own, as `PUT /me` allows. */
import { useState } from 'react';
import { Link } from 'react-router';
import type { Consents } from '@/domain/family/family';
import { CONSENT } from '@/domain/face/face-registration';
import { dateOf } from '@/domain/time/time';
import { Screen } from '../../components/Layout';
import { Badge, ErrorText } from '../../components/Pieces';
import { useApp, useProfile } from '../../hooks/app-context';
import { useAction } from '../../hooks/useAction';

export function ConsentsScreen() {
  const { app } = useApp();
  const profile = useProfile();
  const { busy, error, run } = useAction();
  // The box changes at once; if saving fails, it goes back.
  const [shown, setShown] = useState<Partial<Consents>>({});
  const consents = { ...profile.consents, ...shown };

  const change = (c: Partial<Consents>) => {
    setShown({ ...shown, ...c });
    void run(async () => {
      try {
        await app.ports.account.updateConsents(c);
        await app.refresh();
      } finally {
        setShown({});
      }
    });
  };

  return (
    <Screen title="Mis autorizaciones" subtitle={profile.school.name} back="/cuenta" tab="/cuenta">
      <section className="card">
        <div className="row">
          <h2>Registro y uso de tu rostro</h2>
          <Badge tone={consents.biometric ? 'success' : 'gray'}>
            {consents.biometric ? 'Autorizado' : 'No autorizado'}
          </Badge>
        </div>
        <p className="small">
          {consents.biometric
            ? `Para reconocerte en la puerta cuando recojas a tus hijos${profile.biometricSince ? `. Desde el ${dateOf(profile.biometricSince)}` : ''}. Si la retiras, se borra tu rostro.`
            : 'Se da al registrar tu rostro. Sin esta autorización, recoges mostrando tu documento.'}
        </p>
        <Link className="link" to="/mi-rostro">
          {consents.biometric ? 'Retirar la autorización en Mi rostro' : 'Registrar mi rostro'}
        </Link>
      </section>
      <label className="check">
        <input
          type="checkbox"
          checked={consents.imageUse}
          disabled={busy}
          onChange={(e) => change({ imageUse: e.target.checked })}
        />
        <span>
          <strong>Autorizo</strong> que mi foto aparezca en los avisos de salida que reciben los
          otros tutores.
        </span>
      </label>
      <label className="check">
        <input
          type="checkbox"
          checked={consents.receivesPhotos}
          disabled={busy}
          onChange={(e) => change({ receivesPhotos: e.target.checked })}
        />
        <span>
          <strong>Quiero recibir</strong> la foto de quien recoge a mis hijos en los avisos de
          salida.
        </span>
      </label>
      <ErrorText>{error}</ErrorText>
      <p className="small">
        Los cambios se guardan al tocar. Texto de las autorizaciones: versión {CONSENT.version},{' '}
        {CONSENT.date}.
      </p>
    </Screen>
  );
}
