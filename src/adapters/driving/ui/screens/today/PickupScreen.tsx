import { useNavigate, useParams } from 'react-router';
import { dateOf, timeOf, weekdayOf } from '@/domain/time/time';
import { Screen } from '../../components/Layout';
import { Badge, ErrorText, SamplePhoto } from '../../components/Pieces';
import { useApp, useSession } from '../../hooks/app-context';
import { useAction } from '../../hooks/useAction';
import { useToday } from '../../hooks/useToday';
import { NotFound } from './NotFound';
import { METHOD_LONG, collector } from './pickup-text';

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export function PickupScreen() {
  const { id = '' } = useParams();
  const { app } = useApp();
  const { profile } = useSession();
  const navigate = useNavigate();
  const { day, failed, reload } = useToday();
  const { busy, error, run } = useAction();
  const found = day?.students.find((s) => s.pickup?.id === id);
  const pickup = found?.pickup;
  if (!found || !pickup) {
    return <NotFound title="Salida" day={day} failed={failed} reload={() => void reload()} />;
  }
  const { student } = found;
  const { school } = profile;

  const confirm = () => run(() => app.ports.family.confirmPickup(id));
  const report = () =>
    run(async () => {
      await app.ports.family.reportPickup(id);
      void navigate(`/salida/${id}/alerta`, { replace: true });
    });

  return (
    <Screen
      title={`Salida de ${student.firstName}`}
      subtitle={`${capital(weekdayOf(pickup.at))} ${dateOf(pickup.at)}, ${timeOf(pickup.at)}`}
      back="/"
      tab="/"
    >
      <SamplePhoto large label={`Foto del momento: ${pickup.by} con ${student.firstName}`} />
      <p className="small">
        Cámara de la {school.door} · {dateOf(pickup.at)} {timeOf(pickup.at)}
      </p>
      <section className="card">
        <dl className="facts">
          <div>
            <dt>Alumno</dt>
            <dd>
              <strong>
                {student.fullName}, {student.classroom}
              </strong>
            </dd>
          </div>
          <div>
            <dt>Recogido por</dt>
            <dd>
              <strong>{collector(pickup)}</strong>
            </dd>
          </div>
          <div>
            <dt>Validación</dt>
            <dd>{METHOD_LONG[pickup.method]}</dd>
          </div>
          <div>
            <dt>Lugar</dt>
            <dd>
              {school.name}, {school.door}
            </dd>
          </div>
        </dl>
      </section>
      <ErrorText>{error}</ErrorText>
      {pickup.answer === 'RECOGNIZED' && pickup.answeredAt !== null && (
        <Badge tone="success">Confirmaste a las {timeOf(pickup.answeredAt)}</Badge>
      )}
      {pickup.answer === 'NOT_RECOGNIZED' ? (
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
      )}
      <p className="small">
        Si tocas «No reconozco», el colegio recibe una alerta urgente con esta foto. Las fotos se
        borran a los 30 días.
      </p>
    </Screen>
  );
}
