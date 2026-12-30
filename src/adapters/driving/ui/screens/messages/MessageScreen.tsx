/** One message of the school; opening it marks it as read (wireframe p. 18). */
import { useCallback, useEffect } from 'react';
import { Link, useParams } from 'react-router';
import { timeOf } from '@/domain/time/time';
import { Screen } from '../../components/Layout';
import { Badge, CallLink, DayPlaceholder, ErrorText } from '../../components/Pieces';
import { whenOf } from '../../components/when';
import { useApp, useProfile } from '../../hooks/app-context';
import { useAction } from '../../hooks/useAction';
import { useLoad } from '../../hooks/useLoad';

export function MessageScreen() {
  const { id = '' } = useParams();
  const { app } = useApp();
  const profile = useProfile();
  const { messages, clock } = app.ports;
  const { data, failed, reload } = useLoad(useCallback(() => messages.list(), [messages]));
  const { busy, error, run } = useAction();
  const message = data?.find((m) => m.id === id);
  const unread = message !== undefined && !message.read;

  useEffect(() => {
    if (unread) void messages.markRead(id).catch(() => undefined);
  }, [unread, messages, id]);

  const acknowledge = () =>
    run(async () => {
      await messages.acknowledge(id);
      await reload();
    });

  return (
    <Screen
      title="Mensaje del colegio"
      subtitle={profile.school.name}
      back="/mensajes"
      tab="/mensajes"
    >
      {!message ? (
        data === undefined ? (
          <DayPlaceholder failed={failed} retry={() => void reload()} />
        ) : (
          <section className="card">
            <h2>Este mensaje ya no está</h2>
            <Link className="link" to="/mensajes">
              Ver todos los mensajes
            </Link>
          </section>
        )
      ) : (
        <>
          <article className="message">
            {message.important && <Badge tone="danger">Importante</Badge>}
            <h2 className="big-title">{message.title}</h2>
            <p className="small">
              {message.from ? `${message.from} · ` : ''}
              {whenOf(message.at, clock.now())} · Para{' '}
              {message.audience === 'Todo el colegio' ? 'todo el colegio' : message.audience}
            </p>
            {message.paragraphs.map((p, i) => (
              <p key={i} className="message-text">
                {p}
              </p>
            ))}
          </article>
          {message.askAcknowledgement &&
            (message.acknowledgedAt ? (
              <div>
                <Badge tone="success">Confirmaste a las {timeOf(message.acknowledgedAt)}</Badge>
              </div>
            ) : (
              <>
                <ErrorText>{error}</ErrorText>
                <button
                  className="button primary"
                  disabled={busy}
                  onClick={() => void acknowledge()}
                >
                  Enterado
                </button>
                <p className="small">El colegio pidió que confirmes que lo leíste.</p>
              </>
            ))}
          <section className="note">
            <p className="small">
              Este canal es solo del colegio hacia las familias. Para consultas, llama a la
              secretaría.
            </p>
          </section>
          <CallLink
            school={profile.school}
            className="button secondary"
            label="Llamar a la secretaría"
          />
        </>
      )}
    </Screen>
  );
}
