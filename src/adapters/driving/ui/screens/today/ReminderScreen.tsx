import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { isPaused } from '@/domain/family/family';
import { MS_PER_MINUTE, atTime, dateOf, timeOf } from '@/domain/time/time';
import { Screen } from '../../components/Layout';
import { Badge, CallLink, ErrorText } from '../../components/Pieces';
import { useApp, useProfile } from '../../hooks/app-context';
import { useAction } from '../../hooks/useAction';
import { useNow } from '../../hooks/useNow';
import { useToday } from '../../hooks/useToday';
import { NotFound } from './NotFound';
import { capital, exitText } from './pickup-text';

/** 1 → "pasó 1 minuto"; 95 → "pasaron 1 h 35 min" */
function elapsed(minutes: number): string {
  if (minutes === 1) return 'pasó 1 minuto';
  if (minutes < 60) return `pasaron ${String(minutes)} minutos`;
  return `pasaron ${String(Math.floor(minutes / 60))} h ${String(minutes % 60)} min`;
}

export function ReminderScreen() {
  const { id = '' } = useParams();
  const { app } = useApp();
  const profile = useProfile();
  const { day, failed, reload } = useToday();
  const { busy, error, run } = useAction();
  const now = useNow();
  const [closed, setClosed] = useState(false);
  const reminder = day?.reminders.find((r) => r.id === id);
  const found = day?.students.find((s) => s.student.id === reminder?.studentId);
  if (!reminder || !found) {
    return (
      <NotFound title="Aviso del colegio" day={day} failed={failed} reload={() => void reload()} />
    );
  }
  const { student, pickup, exitTime } = found;
  const late = exitTime
    ? Math.floor((reminder.at - atTime(reminder.at, exitTime)) / MS_PER_MINUTE)
    : 0;
  // Once the pause of their answer ends they can answer again, which starts another one.
  const answered = isPaused(
    reminder.onMyWay.filter((a) => a.isMe),
    now,
  );
  const next = reminder.nextAt !== null && reminder.nextAt > now ? reminder.nextAt : null;
  const answer = () =>
    run(async () => {
      const result = await app.ports.family.answerReminder(reminder);
      setClosed(!result.ok);
      // The other tutors' answers, or the exit that closed the reminder.
      await reload();
    });

  return (
    <Screen
      title="Aviso del colegio"
      subtitle={`${dateOf(reminder.at)}, ${timeOf(reminder.at)}`}
      back="/"
      tab="/"
    >
      <section className={pickup ? 'card' : 'card warn'}>
        <Badge tone={pickup ? 'primary' : 'brown'}>{pickup ? 'Resuelto' : 'Recordatorio'}</Badge>
        <h2 className="big-title">
          {pickup ? `${student.firstName} ya salió` : `${student.firstName} sigue en el colegio`}
        </h2>
        <p>
          {student.fullName}
          {student.classroom ? `, ${student.classroom}` : ''}.{' '}
          {pickup
            ? `${capital(exitText(pickup))}.`
            : !exitTime
              ? 'Aún no registra su salida.'
              : late > 0
                ? `Su salida fue a las ${exitTime} y ya ${elapsed(late)}.`
                : `Su salida es a las ${exitTime}.`}
        </p>
        {!pickup && <p>Está con el personal de la puerta.</p>}
      </section>
      <ErrorText>
        {error ??
          (closed && !pickup
            ? 'Este aviso ya no admite respuesta. Si tienes dudas, llama al colegio.'
            : null)}
      </ErrorText>
      {!pickup && (
        <>
          {reminder.canAnswer && !closed && (
            <button
              className="button primary"
              disabled={busy || answered}
              onClick={() => void answer()}
            >
              {answered ? 'Respondiste que ya vas' : 'Ya voy en camino'}
            </button>
          )}
          <Link className="button secondary" to="/codigo">
            Generar un código para otra persona
          </Link>
          <CallLink school={profile.school} className="link centered" />
        </>
      )}
      {reminder.onMyWay.length > 0 && (
        <section className="card">
          <h2>
            {!pickup && isPaused(reminder.onMyWay, now)
              ? 'Ya van en camino'
              : 'Respondieron «Ya voy en camino»'}
          </h2>
          {reminder.onMyWay.map((a) => (
            <div key={a.name} className="row">
              <span>
                {a.isMe ? 'Tú, ' : ''}
                {a.name}
                {a.relationship ? ` (${a.relationship})` : ''}
              </span>
              <span className="answered">{timeOf(a.at)}</span>
            </div>
          ))}
          {!pickup && (
            <p className="small">
              El colegio ya lo sabe.
              {reminder.nextAt === null ? ' Hoy no enviará más recordatorios.' : ''}
            </p>
          )}
        </section>
      )}
      {reminder.recipients.length > 0 && (
        <section className="card">
          <h2>Este aviso llegó a</h2>
          {reminder.recipients.map((r) => (
            <div key={r.name} className="row">
              <span>
                {r.isMe ? 'Tú, ' : ''}
                {r.name} ({r.relationship})
              </span>
              <span>{timeOf(r.sentAt)}</span>
            </div>
          ))}
        </section>
      )}
      {!pickup && next !== null && (
        <p className="small">Si nadie llega, el aviso se repite a las {timeOf(next)}.</p>
      )}
    </Screen>
  );
}
