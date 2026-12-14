/** The code just made, to share it with the person who will pick up (wireframe p. 11). */
import { useCallback, useState } from 'react';
import { Link, useParams } from 'react-router';
import { firstWord } from '@/domain/family/family';
import { formatCode, maskEnd } from '@/domain/security/credentials';
import { startOfDay, timeOf } from '@/domain/time/time';
import { Screen } from '../../components/Layout';
import { DayPlaceholder } from '../../components/Pieces';
import { useApp, useProfile } from '../../hooks/app-context';
import { useLoad } from '../../hooks/useLoad';
import { validity } from './code-text';

type Shared = 'idle' | 'copied' | 'failed';

export function CodeCreatedScreen() {
  const { id = '' } = useParams();
  const { app } = useApp();
  const profile = useProfile();
  const { codes, clock } = app.ports;
  const { data, failed, reload } = useLoad(useCallback(() => codes.mine(), [codes]));
  const [shared, setShared] = useState<Shared>('idle');
  const code = data?.find((c) => c.id === id);
  const now = clock.now();

  if (!data || !code) {
    return (
      <Screen title="Código de recojo" back="/codigo" tab="/codigo">
        {!data ? (
          <DayPlaceholder failed={failed} retry={() => void reload()} />
        ) : (
          <section className="card">
            <h2>Este código ya no está</h2>
            <p className="small">
              Venció o se generó en otro celular. Puedes generar uno nuevo si lo necesitas.
            </p>
            <Link className="button primary" to="/codigo">
              Generar código de recojo
            </Link>
          </section>
        )}
      </Screen>
    );
  }

  const student = profile.children.find((c) => c.id === code.studentId);
  const recipient = firstWord(code.recipientName);
  const text =
    `Código para recoger a ${student?.fullName ?? 'mi hijo'} en ${profile.school.name}: ` +
    `${formatCode(code.code)}. Vale ${validity(code, now)}, una sola vez. ` +
    `Lleva tu ${code.documentType}.`;

  const share = async () => {
    try {
      if (typeof navigator.share === 'function') {
        await navigator.share({ title: 'Código de recojo', text });
        return;
      }
      await navigator.clipboard.writeText(text);
      setShared('copied');
    } catch (e) {
      // Closing the share sheet is not a failure.
      if (!(e instanceof DOMException && e.name === 'AbortError')) setShared('failed');
    }
  };

  const today = startOfDay(code.createdAt) === startOfDay(now) ? 'hoy' : 'ayer';
  return (
    <Screen
      title="Código de recojo"
      subtitle={`Generado ${today} a las ${timeOf(code.createdAt)}`}
      back="/quien-recoge"
      tab="/codigo"
    >
      <section className="card code-card">
        <h2>Código de un solo uso</h2>
        <p className="code" aria-label={code.code.split('').join(' ')}>
          {formatCode(code.code)}
        </p>
      </section>
      <section className="card">
        <dl className="facts">
          <div>
            <dt>Recoge</dt>
            <dd>
              <strong>{code.recipientName}</strong>, {code.documentType}{' '}
              {maskEnd(code.recipientDocument)}
            </dd>
          </div>
          <div>
            <dt>A</dt>
            <dd>{student?.fullName ?? ''}</dd>
          </div>
          <div>
            <dt>Válido</dt>
            <dd>{`${validity(code, now).replace(/^hasta/, 'Hasta')}, una sola vez`}</dd>
          </div>
        </dl>
      </section>
      <p>
        En la puerta, {recipient} da este código y muestra su {code.documentType}. El personal lo
        revisa antes de entregarle a {student?.firstName ?? 'tu hijo'}.
      </p>
      <button className="button primary" onClick={() => void share()}>
        Compartir con {recipient}
      </button>
      {shared === 'copied' && (
        <p className="small" role="status">
          Copiado. Pégalo en un mensaje para {recipient}.
        </p>
      )}
      {shared === 'failed' && (
        <p className="error" role="alert">
          No se pudo compartir. Díctale el código.
        </p>
      )}
      <p className="small">
        Te avisaremos cuando {student?.firstName ?? 'tu hijo'} salga, con quién y a qué hora.
      </p>
    </Screen>
  );
}
