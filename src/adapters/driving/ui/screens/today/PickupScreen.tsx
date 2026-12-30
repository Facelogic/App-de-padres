import { useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import type { RectifyError } from '@/application/ports';
import { dateOf, timeOf, weekdayOf } from '@/domain/time/time';
import { Screen } from '../../components/Layout';
import { Badge, CallLink, ErrorText, PickupPhoto } from '../../components/Pieces';
import { useApp, useProfile } from '../../hooks/app-context';
import { useAction } from '../../hooks/useAction';
import { useToday } from '../../hooks/useToday';
import { NotFound } from './NotFound';
import { METHOD_LONG, capital, collector, leftAlone, photoLabel } from './pickup-text';

const REFUSED: Readonly<Record<RectifyError, string>> = {
  ALREADY_REPORTED:
    'No se guardó tu respuesta: otro tutor ya reportó esta salida y el colegio la está revisando. Si tienes algo que decirle, llama al colegio.',
  NOT_ALLOWED:
    'No se guardó tu respuesta: el colegio no la recibe desde la app. Si no autorizaste esta salida, llama al colegio ahora.',
};

export function PickupScreen() {
  const { id = '' } = useParams();
  const { app } = useApp();
  const profile = useProfile();
  const navigate = useNavigate();
  const { day, failed, reload } = useToday();
  const { busy, error, run } = useAction();
  const [refused, setRefused] = useState<RectifyError | null>(null);
  const found = day?.students.find((s) => s.pickup?.id === id);
  const pickup = found?.pickup;
  if (!found || !pickup) {
    return <NotFound title="Salida" day={day} failed={failed} reload={() => void reload()} />;
  }
  const { student } = found;
  const alone = leftAlone(pickup);
  const reported = pickup.answer === 'NOT_RECOGNIZED';

  const confirm = () =>
    run(async () => {
      setRefused(null);
      const result = await app.ports.family.rectify(pickup, true);
      if (!result.ok) setRefused(result.error);
      await reload();
    });
  const report = () =>
    run(async () => {
      setRefused(null);
      const result = await app.ports.family.rectify(pickup, false);
      if (!result.ok) setRefused(result.error);
      if (result.ok) void navigate(`/salida/${id}/alerta`, { replace: true });
      // The report may be this guardian's own, sent from another phone.
      else await reload();
    });

  return (
    <Screen
      title={`Salida de ${student.firstName}`}
      subtitle={`${capital(weekdayOf(pickup.at))} ${dateOf(pickup.at)}, ${timeOf(pickup.at)}`}
      back="/"
      tab="/"
    >
      <PickupPhoto large url={pickup.photoUrl} label={photoLabel(pickup, student.firstName)} />
      {pickup.photoUrl && pickup.place && (
        <p className="small">
          Cámara de {pickup.place} · {dateOf(pickup.at)} {timeOf(pickup.at)}
        </p>
      )}
      <section className="card">
        <dl className="facts">
          <div>
            <dt>Alumno</dt>
            <dd>
              <strong>
                {student.fullName}
                {student.classroom ? `, ${student.classroom}` : ''}
              </strong>
            </dd>
          </div>
          {!alone && (
            <div>
              <dt>Recogido por</dt>
              <dd>
                <strong>{collector(pickup)}</strong>
              </dd>
            </div>
          )}
          {pickup.method && (
            <div>
              <dt>Validación</dt>
              <dd>{METHOD_LONG[pickup.method]}</dd>
            </div>
          )}
          <div>
            <dt>Lugar</dt>
            <dd>{[profile.school.name, pickup.place].filter(Boolean).join(', ')}</dd>
          </div>
        </dl>
      </section>
      <ErrorText>{error ?? (refused && !reported ? REFUSED[refused] : null)}</ErrorText>
      {refused && !reported && <CallLink school={profile.school} className="button danger" />}
      {pickup.answer === 'RECOGNIZED' && <Badge tone="success">Confirmaste esta salida</Badge>}
      {reported ? (
        <button
          className="button danger-outline"
          onClick={() => void navigate(`/salida/${id}/alerta`)}
        >
          Ver la alerta que enviaste
        </button>
      ) : (
        pickup.canAnswer && (
          <div className={pickup.canReport ? 'button-pair' : 'stack'}>
            <button
              className="button secondary"
              disabled={busy || pickup.answer === 'RECOGNIZED'}
              onClick={() => void confirm()}
            >
              Todo bien
            </button>
            {pickup.canReport && (
              <button
                className="button danger-outline"
                disabled={busy}
                onClick={() => void report()}
              >
                {alone ? 'No autoricé esta salida' : 'No reconozco a esta persona'}
              </button>
            )}
          </div>
        )
      )}
      {pickup.canAnswer && !pickup.canReport && !reported && !refused && (
        <>
          <p className="small">
            {alone ? '¿No autorizaste esta salida?' : '¿No reconoces a esta persona?'} Llama al
            colegio ahora.
          </p>
          <CallLink school={profile.school} className="button danger-outline" />
        </>
      )}
      {pickup.canReport && !reported && (
        <p className="small">
          Si tocas «{alone ? 'No autoricé' : 'No reconozco'}», el colegio recibe una alerta urgente
          {pickup.photoUrl ? ' con la foto de la salida' : ''}.
        </p>
      )}
    </Screen>
  );
}
