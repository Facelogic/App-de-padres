import { Link } from 'react-router';
import { needsRegistration } from '@/domain/face/face-registration';
import {
  isInSchool,
  listOf,
  pendingAttempts,
  pendingReminders,
  type FamilyDay,
  type Profile,
  type StudentDay,
} from '@/domain/family/family';
import { dateOf, timeOf, weekdayOf } from '@/domain/time/time';
import { NextIcon } from '../../components/Icons';
import { Screen } from '../../components/Layout';
import { Avatar, Badge, DayPlaceholder, PickupPhoto } from '../../components/Pieces';
import { useApp, useProfile } from '../../hooks/app-context';
import { useNow } from '../../hooks/useNow';
import { useToday } from '../../hooks/useToday';
import { METHOD_SHORT, collector, exitText, leftAlone, photoLabel } from './pickup-text';

function Banner({
  to,
  tone,
  title,
  children,
}: {
  readonly to: string;
  readonly tone: 'alert' | 'warn' | 'info';
  readonly title: string;
  readonly children: string;
}) {
  return (
    <Link to={to} className={`card banner ${tone}`}>
      <div className="row">
        <div>
          <h2>{title}</h2>
          <p>{children}</p>
        </div>
        <NextIcon />
      </div>
    </Link>
  );
}

function Pending({ day, profile }: { readonly day: FamilyDay; readonly profile: Profile }) {
  const now = useNow();
  const name = (id: string) => profile.children.find((c) => c.id === id)?.firstName ?? '';
  const whereabouts = (id: string) => {
    const student = day.students.find((s) => s.student.id === id);
    const pickup = student?.pickup;
    if (pickup) return `${name(id)} ${exitText(pickup)}.`;
    return student && isInSchool(student.state)
      ? `${name(id)} sigue en el colegio con el personal.`
      : `${name(id)} no salió con esa persona.`;
  };
  return (
    <>
      {pendingAttempts(day).map((a) => (
        <Banner
          key={a.id}
          to={`/intento/${a.id}`}
          tone="alert"
          title="Intento de recojo no autorizado"
        >
          {`${timeOf(a.at)}. ${whereabouts(a.studentId)}`}
        </Banner>
      ))}
      {pendingReminders(day, now).map((r) => (
        <Banner
          key={r.id}
          to={`/recordatorio/${r.id}`}
          tone="warn"
          title={`${name(r.studentId)} sigue en el colegio`}
        >
          {r.canAnswer ? 'Responde si ya vas en camino.' : 'Toca para ver el aviso.'}
        </Banner>
      ))}
      {needsRegistration(profile.face) && (
        <Banner to="/registrar-rostro" tone="info" title="Registra tu rostro">
          La puerta te reconocerá al recoger. Toma 1 minuto.
        </Banner>
      )}
    </>
  );
}

const STATE_BADGE = {
  OUT_OF_SCHEDULE: { tone: 'gray', text: 'Fuera de horario' },
  IN_SCHOOL: { tone: 'success', text: 'En el colegio' },
  PENDING_PICKUP: { tone: 'notice', text: 'Por recoger' },
} as const;

const NO_ENTRY_BADGE = { tone: 'gray', text: 'Sin ingreso hoy' } as const;

function StudentCard({ day }: { readonly day: StudentDay }) {
  const { student, arrivalTime, exitTime, pickup, state } = day;
  const arrived = arrivalTime ? `Entró a las ${arrivalTime}.` : '';
  // The API says OUT_OF_SCHEDULE whenever there is no entry today: on a day with classes (it has
  // an exit time) that is not "out of schedule" but an entry not registered yet.
  const badge =
    state === 'PICKED_UP'
      ? null
      : state === 'OUT_OF_SCHEDULE' && exitTime
        ? NO_ENTRY_BADGE
        : STATE_BADGE[state];
  return (
    <section className="card">
      <div className="person">
        <Avatar name={student.fullName} />
        <div>
          <h2>{student.fullName}</h2>
          {student.classroom && <p>{student.classroom}</p>}
        </div>
        {pickup && <Badge tone="primary">Salió {timeOf(pickup.at)}</Badge>}
        {badge && <Badge tone={badge.tone}>{badge.text}</Badge>}
      </div>
      {pickup ? (
        <>
          <PickupPhoto url={pickup.photoUrl} label={photoLabel(pickup, student.firstName)} />
          <p>
            {leftAlone(pickup) ? (
              <>
                Salió <strong>sin acompañante</strong>.
              </>
            ) : (
              <>
                Recogido por <strong>{collector(pickup)}</strong>
                {pickup.method ? `, ${METHOD_SHORT[pickup.method]}` : ''}.
              </>
            )}{' '}
            {arrived}
          </p>
          {pickup.answer === 'NOT_RECOGNIZED' && (
            <Badge tone="danger">
              {leftAlone(pickup)
                ? 'Avisaste que no autorizaste esta salida'
                : 'Avisaste que no reconoces a esta persona'}
            </Badge>
          )}
          <div className="links">
            <Link className="link" to={`/salida/${pickup.id}`}>
              {pickup.photoUrl ? 'Ver foto y datos' : 'Ver datos'}
            </Link>
            <Link className="link" to={`/historial?alumno=${student.id}`}>
              Historial
            </Link>
          </div>
        </>
      ) : (
        <>
          <p>
            {state === 'OUT_OF_SCHEDULE' && !exitTime
              ? 'Hoy no tiene clases.'
              : `${arrived || 'Hoy aún no registra entrada.'} ${exitTime ? `Su salida es a las ${exitTime}.` : ''}`}
          </p>
          {day.allowed.length > 0 && (state !== 'OUT_OF_SCHEDULE' || exitTime) && (
            <p className="small">
              Pueden recoger a {student.firstName}: {listOf(day.allowed)}.
            </p>
          )}
          {/* The past days, also before today's exit. */}
          <div className="links">
            <Link className="link" to={`/historial?alumno=${student.id}`}>
              Historial
            </Link>
          </div>
        </>
      )}
    </section>
  );
}

export function TodayScreen() {
  const { app } = useApp();
  const profile = useProfile();
  const { day, failed, reload } = useToday();
  const now = useNow();
  const active = app.ports.notifier.permission() === 'granted';

  return (
    <Screen
      title={`Hola, ${profile.firstName}`}
      subtitle={profile.school.name}
      tab="/"
      aside={
        active ? (
          <Badge tone="outline">Avisos activos</Badge>
        ) : (
          <Link to="/cuenta" className="banner tap">
            <Badge tone="notice">Avisos apagados</Badge>
          </Link>
        )
      }
    >
      <div className="row">
        <h2 className="day-title">Hoy</h2>
        <span className="small">
          {weekdayOf(now).slice(0, 3)} {dateOf(now)}, {timeOf(now)}
        </span>
      </div>
      {day ? (
        <>
          <Pending day={day} profile={profile} />
          {day.students.map((s) => (
            <StudentCard key={s.student.id} day={s} />
          ))}
          {day.students.length === 0 && (
            <section className="card">
              <h2>Aún no tienes alumnos vinculados</h2>
              <p className="small">Pide al colegio que te vincule a tus hijos.</p>
            </section>
          )}
          {day.students.some((s) => !s.pickup) && (
            <section className="card">
              <h2>¿Otra persona recogerá hoy?</h2>
              <p className="small">
                Genera un código temporal para esa persona. Solo necesita su documento.
              </p>
              <Link className="button primary" to="/codigo">
                Generar código de recojo
              </Link>
            </section>
          )}
        </>
      ) : (
        <DayPlaceholder failed={failed} retry={() => void reload()} />
      )}
    </Screen>
  );
}
