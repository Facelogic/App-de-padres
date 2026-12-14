import { Link, useNavigate, useParams } from 'react-router';
import { WarningIcon } from '../../components/Icons';
import { Screen } from '../../components/Layout';
import { CallLink, ErrorText } from '../../components/Pieces';
import { useApp, useProfile } from '../../hooks/app-context';
import { useAction } from '../../hooks/useAction';
import { useToday } from '../../hooks/useToday';
import { NotFound } from './NotFound';

export function PickupReportedScreen() {
  const { id = '' } = useParams();
  const { app } = useApp();
  const profile = useProfile();
  const navigate = useNavigate();
  const { day, failed, reload } = useToday();
  const { busy, error, run } = useAction();
  const found = day?.students.find((s) => s.pickup?.id === id);
  const pickup = found?.pickup;
  if (!found || !pickup || pickup.answer !== 'NOT_RECOGNIZED') {
    return <NotFound title="Salida" day={day} failed={failed} reload={() => void reload()} />;
  }
  const { firstName } = found.student;
  const withdraw = () =>
    run(async () => {
      await app.ports.family.rectify(pickup, true);
      void navigate(`/salida/${id}`, { replace: true });
    });

  return (
    <Screen
      title={`Salida de ${firstName}`}
      back="/"
      white
      footer={
        <p className="small">
          ¿Fue un error?{' '}
          <button className="link" disabled={busy} onClick={() => void withdraw()}>
            Sí conozco a esta persona
          </button>
          . El colegio verá tu respuesta.
        </p>
      }
    >
      <div className="alert-mark">
        <WarningIcon size={44} />
      </div>
      <h2 className="big-title">Avisamos al colegio</h2>
      <p className="lead">
        El colegio recibió una <strong>alerta urgente</strong> con la foto de la salida de{' '}
        {firstName}.
      </p>
      <section className="card soft">
        <h2>Qué sigue</h2>
        <ol className="steps">
          <li>El colegio revisa la salida y se comunica contigo.</li>
          <li>Si es una emergencia, no esperes: llama ahora.</li>
        </ol>
      </section>
      <ErrorText>{error}</ErrorText>
      <CallLink school={profile.school} className="button danger" />
      <Link className="button secondary" to="/">
        Volver a Hoy
      </Link>
    </Screen>
  );
}
