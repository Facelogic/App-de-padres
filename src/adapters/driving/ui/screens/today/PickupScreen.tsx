import { useNavigate, useParams } from 'react-router';
import { dateOf, timeOf, weekdayOf } from '@/domain/time/time';
import { Screen } from '../../components/Layout';
import { Badge, ErrorText, PickupPhoto } from '../../components/Pieces';
import { useApp, useProfile } from '../../hooks/app-context';
import { useAction } from '../../hooks/useAction';
import { useToday } from '../../hooks/useToday';
import { NotFound } from './NotFound';
import { METHOD_LONG, collector } from './pickup-text';

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export function PickupScreen() {
  const { id = '' } = useParams();
  const { app } = useApp();
  const profile = useProfile();
  const navigate = useNavigate();
  const { day, failed, reload } = useToday();
  const { busy, error, run } = useAction();
  const found = day?.students.find((s) => s.pickup?.id === id);
  const pickup = found?.pickup;
  if (!found || !pickup) {
    return <NotFound title="Salida" day={day} failed={failed} reload={() => void reload()} />;
  }
  const { student } = found;
  // Only tutors confirm a pickup (rectify).
  const canAnswer = student.canManage;

  const confirm = () =>
    run(async () => {
      await app.ports.family.rectify(pickup, true);
      await reload();
    });
  const report = () =>
    run(async () => {
      await app.ports.family.rectify(pickup, false);
      void navigate(`/salida/${id}/alerta`, { replace: true });
    });

  return (
    <Screen
      title={`Salida de ${student.firstName}`}
      subtitle={`${capital(weekdayOf(pickup.at))} ${dateOf(pickup.at)}, ${timeOf(pickup.at)}`}
      back="/"
      tab="/"
    >
      <PickupPhoto
        large
        url={pickup.photoUrl}
        label={`Foto del momento: ${pickup.by} con ${student.firstName}`}
      />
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
          <div>
            <dt>Recogido por</dt>
            <dd>
              <strong>{collector(pickup)}</strong>
            </dd>
          </div>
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
      <ErrorText>{error}</ErrorText>
      {pickup.answer === 'RECOGNIZED' && <Badge tone="success">Confirmaste esta salida</Badge>}
      {canAnswer &&
        (pickup.answer === 'NOT_RECOGNIZED' ? (
          <button
            className="button danger-outline"
            onClick={() => void navigate(`/salida/${id}/alerta`)}
          >
            Ver la alerta que enviaste
          </button>
        ) : (
          <div className="button-pair">
            <button
              className="button secondary"
              disabled={busy || pickup.answer === 'RECOGNIZED'}
              onClick={() => void confirm()}
            >
              Todo bien
            </button>
            <button className="button danger-outline" disabled={busy} onClick={() => void report()}>
              No reconozco a esta persona
            </button>
          </div>
        ))}
      {canAnswer && (
        <p className="small">
          Si tocas «No reconozco», el colegio recibe una alerta urgente con la foto de la salida.
        </p>
      )}
    </Screen>
  );
}
