import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { WarningIcon } from '../../components/Icons';
import { Screen } from '../../components/Layout';
import { CallLink, ErrorText } from '../../components/Pieces';
import { useApp, useProfile } from '../../hooks/app-context';
import { useAction } from '../../hooks/useAction';
import { useToday } from '../../hooks/useToday';
import { NotFound } from './NotFound';
import { leftAlone } from './pickup-text';

export function PickupReportedScreen() {
  const { id = '' } = useParams();
  const { app } = useApp();
  const profile = useProfile();
  const navigate = useNavigate();
  const { day, failed, reload } = useToday();
  const { busy, error, run } = useAction();
  const [refused, setRefused] = useState(false);
  const found = day?.students.find((s) => s.pickup?.id === id);
  const pickup = found?.pickup;
  if (!found || !pickup || pickup.answer !== 'NOT_RECOGNIZED') {
    return <NotFound title="Salida" day={day} failed={failed} reload={() => void reload()} />;
  }
  const { firstName } = found.student;
  const alone = leftAlone(pickup);
  const withdraw = () =>
    run(async () => {
      const result = await app.ports.family.rectify(pickup, true);
      if (result.ok) void navigate(`/salida/${id}`, { replace: true });
      // Refused: the day says the report is open, and the footer explains what to do.
      else {
        setRefused(true);
        await reload();
      }
    });

  return (
    <Screen
      title={`Salida de ${firstName}`}
      back="/"
      white
      footer={
        pickup.canAnswer && !refused ? (
          <p className="small">
            ¿Fue un error?{' '}
            <button className="link" disabled={busy} onClick={() => void withdraw()}>
              {alone ? 'Sí autoricé esta salida' : 'Sí conozco a esta persona'}
            </button>
            . El colegio verá tu respuesta.
          </p>
        ) : (
          <p className="small">
            ¿Fue un error? Llama al colegio y diles que{' '}
            {alone ? 'sí autorizaste esta salida' : 'sí conoces a esta persona'}. La alerta sigue
            abierta hasta que ellos la cierren.
          </p>
        )
      }
    >
      <div className="alert-mark">
        <WarningIcon size={44} />
      </div>
      <h2 className="big-title">Avisamos al colegio</h2>
      <p className="lead">
        El colegio recibió una <strong>alerta urgente</strong>
        {pickup.photoUrl ? ' con la foto de' : ' por'} la salida de {firstName}.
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
