/** Historial: entries and exits of the last 30 days, one student at a time (wireframe p. 19). */
import type { HistoryDay } from '@/domain/family/people';
import { dateOf, startOfDay, timeOf, weekdayOf, type Instant } from '@/domain/time/time';
import { useCallback } from 'react';
import { Link, useSearchParams } from 'react-router';
import { Screen } from '../../components/Layout';
import { DayPlaceholder, PickupPhoto } from '../../components/Pieces';
import { useApp, useProfile } from '../../hooks/app-context';
import { useLoad } from '../../hooks/useLoad';
import { METHOD_SHORT, capital, leftAlone } from '../today/pickup-text';

const withRelationship = (name: string | null, relationship: string | null) =>
  name ? (relationship ? `${name} (${relationship})` : name) : null;

function dayTitle(day: Instant, now: Instant) {
  const weekday = weekdayOf(day);
  const date = dateOf(day).slice(0, 5);
  if (day === startOfDay(now)) return `Hoy, ${weekday} ${date}`;
  return `${weekday.charAt(0).toUpperCase()}${weekday.slice(1)} ${date}`;
}

function Day({
  day,
  now,
  child,
}: {
  readonly day: HistoryDay;
  readonly now: Instant;
  readonly child: string;
}) {
  const { entry, exit } = day;
  const dropped = entry && withRelationship(entry.by, entry.relationship);
  const picked = exit && withRelationship(exit.by, exit.relationship);
  return (
    <li>
      <h2 className="history-day">{dayTitle(day.day, now)}</h2>
      <section className="card">
        {!entry && !exit ? (
          <div className="moment">
            <strong>No asistió</strong>
            <p className="small">No registró entrada.</p>
          </div>
        ) : (
          <>
            {entry && (
              <div className="moment">
                <strong>Entrada {timeOf(entry.at)}</strong>
                {dropped && <p className="small">Llegó con {dropped}.</p>}
              </div>
            )}
            {exit ? (
              <div className="moment">
                <strong>Salida {timeOf(exit.at)}</strong>
                <p className="small">
                  {leftAlone(exit)
                    ? capital(METHOD_SHORT.ALONE)
                    : `${picked ?? 'No se anotó quién recogió'}${exit.method ? `, ${METHOD_SHORT[exit.method]}` : ''}`}
                  .
                </p>
                {exit.photoUrl && (
                  <details>
                    <summary className="link">Ver foto</summary>
                    <PickupPhoto url={exit.photoUrl} label={`Foto de la salida de ${child}`} />
                  </details>
                )}
              </div>
            ) : (
              <div className="moment">
                {day.day === startOfDay(now) ? (
                  <strong>Aún no sale</strong>
                ) : (
                  <>
                    <strong>Salida sin registrar</strong>
                    <p className="small">El colegio no anotó la hora ni quién recogió.</p>
                  </>
                )}
              </div>
            )}
          </>
        )}
      </section>
    </li>
  );
}

export function HistoryScreen() {
  const { app } = useApp();
  const profile = useProfile();
  const [params, setParams] = useSearchParams();
  const { history, clock } = app.ports;
  const chosen = profile.children.find((c) => c.id === params.get('alumno')) ?? profile.children[0];
  const studentId = chosen?.id ?? '';
  const { data, failed, reload } = useLoad(
    useCallback(
      () => (studentId ? history.days(studentId) : Promise.resolve([])),
      [history, studentId],
    ),
  );
  const now = clock.now();

  return (
    <Screen title="Historial" subtitle="Últimos 30 días" back="/" tab="/">
      {profile.children.length > 1 && (
        <div className="segmented" role="group" aria-label="Alumno">
          {profile.children.map((c) => (
            <button
              key={c.id}
              aria-pressed={c.id === studentId}
              onClick={() => setParams({ alumno: c.id }, { replace: true })}
            >
              {c.firstName}
            </button>
          ))}
        </div>
      )}
      {data === undefined ? (
        <DayPlaceholder failed={failed} retry={() => void reload()} />
      ) : data === null ? (
        <section className="card soft">
          <h2>El historial llegará pronto</h2>
          <p className="small">Por ahora, la entrada y la salida de hoy están en Hoy.</p>
          <Link className="link" to="/">
            Ir a Hoy
          </Link>
        </section>
      ) : data.length === 0 ? (
        <section className="card soft">
          <h2>Sin registros</h2>
          <p className="small">
            Aquí verás cada entrada y salida de los últimos 30 días: a qué hora y con quién.
          </p>
        </section>
      ) : (
        <ul className="stack">
          {data.map((d) => (
            <Day key={d.day} day={d} now={now} child={chosen?.firstName ?? ''} />
          ))}
        </ul>
      )}
    </Screen>
  );
}
