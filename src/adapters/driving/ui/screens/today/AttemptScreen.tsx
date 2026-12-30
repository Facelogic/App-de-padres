import { useEffect } from 'react';
import { Link, useParams } from 'react-router';
import { isInSchool } from '@/domain/family/family';
import { dateOf, timeOf } from '@/domain/time/time';
import { WarningIcon } from '../../components/Icons';
import { Screen } from '../../components/Layout';
import { CallLink } from '../../components/Pieces';
import { useApp, useProfile } from '../../hooks/app-context';
import { useToday } from '../../hooks/useToday';
import { NotFound } from './NotFound';
import { exitText } from './pickup-text';

/** Someone not allowed tried to pick up the student. Opening it marks it as seen. */
export function AttemptScreen() {
  const { id = '' } = useParams();
  const { app } = useApp();
  const profile = useProfile();
  const { day, failed, reload } = useToday();
  const attempt = day?.attempts.find((a) => a.id === id);
  const unseen = attempt?.seen === false;

  useEffect(() => {
    if (unseen) void app.ports.family.markAttemptSeen(id);
  }, [app, id, unseen]);

  const found = day?.students.find((s) => s.student.id === attempt?.studentId);
  if (!attempt || !found) {
    return (
      <NotFound title="Aviso del colegio" day={day} failed={failed} reload={() => void reload()} />
    );
  }
  const { student, pickup, state } = found;

  return (
    <Screen
      title="Aviso del colegio"
      subtitle={`${dateOf(attempt.at)}, ${timeOf(attempt.at)}`}
      back="/"
      tab="/"
    >
      <section className="card alert">
        <WarningIcon size={36} />
        <h2 className="big-title">Intento de recojo no autorizado</h2>
        <p>
          A las {timeOf(attempt.at)}, {attempt.by ?? 'una persona sin autorización'} intentó recoger
          a <strong>{student.fullName}</strong>
          {student.classroom ? `, ${student.classroom}` : ''}.
        </p>
        <p>
          {pickup
            ? `${student.firstName} ${exitText(pickup)}.`
            : isInSchool(state)
              ? `${student.firstName} sigue en el colegio con el personal. No salió con esa persona.`
              : `${student.firstName} no salió con esa persona.`}
        </p>
      </section>
      <section className="card">
        <h2>Qué puedes hacer</h2>
        <ol className="steps">
          <li>Si enviaste a alguien, genera un código de recojo para esa persona.</li>
          <li>Si no, comunícate con el colegio para saber más.</li>
        </ol>
      </section>
      <CallLink school={profile.school} className="button danger" />
      <Link className="button secondary" to="/codigo">
        Generar código de recojo
      </Link>
    </Screen>
  );
}
