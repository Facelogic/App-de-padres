/** Mensajes del colegio (wireframe p. 17). */
import { useCallback } from 'react';
import { Link } from 'react-router';
import { unreadCount, type SchoolMessage } from '@/domain/family/people';
import { NextIcon } from '../../components/Icons';
import { Screen } from '../../components/Layout';
import { Badge, DayPlaceholder } from '../../components/Pieces';
import { whenOf } from '../../components/when';
import { useApp, useProfile } from '../../hooks/app-context';
import { useLoad } from '../../hooks/useLoad';

function MessageStatus({ message }: { readonly message: SchoolMessage }) {
  if (message.askAcknowledgement && !message.acknowledgedAt) {
    return <Badge tone="notice">Confirma que lo leíste</Badge>;
  }
  if (message.acknowledgedAt) return <Badge tone="success">Enterado</Badge>;
  return null;
}

export function MessagesScreen() {
  const { app } = useApp();
  const profile = useProfile();
  const { messages, clock } = app.ports;
  const { data, failed, reload } = useLoad(useCallback(() => messages.list(), [messages]));
  const now = clock.now();
  const unread = data ? unreadCount(data) : 0;

  return (
    <Screen
      title="Mensajes del colegio"
      subtitle={unread ? `${String(unread)} sin leer` : profile.school.name}
      tab="/mensajes"
    >
      {data === undefined ? (
        <DayPlaceholder failed={failed} retry={() => void reload()} />
      ) : data === null ? (
        <section className="card soft">
          <h2>Pronto, los avisos del colegio</h2>
          <p className="small">
            Aquí llegarán los mensajes de {profile.school.name} para las familias. Mientras tanto,
            el colegio te escribe por sus canales de siempre.
          </p>
        </section>
      ) : data.length === 0 ? (
        <section className="card soft">
          <h2>Sin mensajes</h2>
          <p className="small">Cuando el colegio escriba a las familias, lo verás aquí.</p>
        </section>
      ) : (
        <ul className="stack">
          {data.map((m) => (
            <li key={m.id}>
              <Link
                className={m.read ? 'card banner' : 'card banner unread'}
                to={`/mensajes/${m.id}`}
              >
                <div className="row">
                  <span className="small">
                    {m.from} · {m.audience}
                  </span>
                  <span className="small">{whenOf(m.at, now)}</span>
                </div>
                <div className="row">
                  <h2>
                    {!m.read && <span className="visually-hidden">Sin leer: </span>}
                    {m.title}
                  </h2>
                  <NextIcon />
                </div>
                <p className="small excerpt">{m.paragraphs[0]}</p>
                <MessageStatus message={m} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Screen>
  );
}
