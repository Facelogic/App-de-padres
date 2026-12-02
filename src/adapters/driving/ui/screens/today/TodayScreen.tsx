import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { needsRegistration } from '@/domain/face/face-registration';
import {
  listOf,
  pendingAttempts,
  pendingReminders,
  stateOf,
  type FamilyDay,
  type Profile,
  type StudentDay,
} from '@/domain/family/family';
import { dateOf, timeOf, weekdayOf } from '@/domain/time/time';
import { NextIcon } from '../../components/Icons';
import { Screen } from '../../components/Layout';
import { Avatar, Badge, DayPlaceholder, SamplePhoto } from '../../components/Pieces';
import { useApp, useSession } from '../../hooks/app-context';
import { useToday } from '../../hooks/useToday';
import { METHOD_SHORT, collector, pronoun } from './pickup-text';

function useNow() {
  const { clock } = useApp().app.ports;
  const [now, setNow] = useState(() => clock.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(clock.now()), 15_000);
    return () => clearInterval(timer);
  }, [clock]);
  return now;
}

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
  const name = (id: string) => profile.children.find((c) => c.id === id)?.firstName ?? '';
  const { face } = profile;
  return (
    <>
      {pendingAttempts(day).map((a) => (
        <Banner
          key={a.id}
          to={`/intento/${a.id}`}
          tone="alert"
          title="Intento de recojo no autorizado"
        >
          {`${timeOf(a.at)}. ${name(a.studentId)} sigue en el colegio con el personal.`}
        </Banner>
      ))}
      {pendingReminders(day).map((r) => (
        <Banner
          key={r.id}
          to={`/recordatorio/${r.id}`}
          tone="warn"
          title={`${name(r.studentId)} sigue en el colegio`}
        >
          Responde si ya vas en camino.
        </Banner>
      ))}
      {needsRegistration(face) && (
        <Banner
          to={face.status === 'REJECTED' ? '/mi-rostro' : '/registrar-rostro'}
          tone="info"
          title={
            face.status === 'REJECTED' ? 'Repite el registro de tu rostro' : 'Registra tu rostro'
          }
        >
          {face.status === 'REJECTED'
            ? 'El colegio no pudo aprobar tus fotos.'
            : 'La puerta te reconocerá al recoger. Toma 1 minuto.'}
        </Banner>
      )}
    </>
  );
}

function StudentCard({ day }: { readonly day: StudentDay }) {
  const { student, enteredAt, pickup } = day;
  const state = stateOf(day);
  const entered = enteredAt === null ? '' : `Entró a las ${timeOf(enteredAt)}.`;
  return (
    <section className="card">
      <div className="person">
        <Avatar name={student.fullName} />
        <div>
          <h2>{student.fullName}</h2>
          <p>{student.classroom}</p>
        </div>
        {pickup && <Badge tone="primary">Salió {timeOf(pickup.at)}</Badge>}
        {state === 'AT_SCHOOL' && <Badge tone="success">En el colegio</Badge>}
        {state === 'NOT_ARRIVED' && <Badge tone="gray">Sin entrada</Badge>}
      </div>
      {pickup ? (
        <>
          <SamplePhoto label={`Foto de la salida: ${pickup.by} con ${student.firstName}`} />
          <p>
            {pronoun(student)} recogió <strong>{collector(pickup)}</strong>,{' '}
            {METHOD_SHORT[pickup.method]}. {entered}
          </p>
          {pickup.answer === 'NOT_RECOGNIZED' && (
            <Badge tone="danger">Avisaste que no reconoces a esta persona</Badge>
          )}
          <div className="links">
            <Link className="link" to={`/salida/${pickup.id}`}>
              Ver foto y datos
            </Link>
            <Link className="link" to="/historial">
              Historial
            </Link>
          </div>
        </>
      ) : (
        <>
          <p>
            {state === 'NOT_ARRIVED' ? 'Hoy no registra entrada.' : entered} Su salida es a las{' '}
            {student.exitTime}.
          </p>
          {state === 'AT_SCHOOL' && (
            <p className="small">
              Pueden {student.feminine ? 'recogerla' : 'recogerlo'}: {listOf(day.allowed)}.
            </p>
          )}
        </>
      )}
    </section>
  );
}

export function TodayScreen() {
  const { app } = useApp();
  const { profile } = useSession();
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
          <Link to="/cuenta" className="banner">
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
          <section className="card">
            <h2>¿Otra persona recogerá hoy?</h2>
            <p className="small">Genera un código de un solo uso. Solo necesita su DNI.</p>
            <Link className="button primary" to="/codigo">
              Generar código de recojo
            </Link>
          </section>
        </>
      ) : (
        <DayPlaceholder failed={failed} retry={() => void reload()} />
      )}
    </Screen>
  );
}
