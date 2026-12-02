import { Link } from 'react-router';
import type { FamilyDay } from '@/domain/family/family';
import { Screen } from '../../components/Layout';
import { DayPlaceholder } from '../../components/Pieces';

/** A notice of another day, or one still loading. */
export function NotFound({
  title,
  day,
  failed,
  reload,
}: {
  readonly title: string;
  readonly day: FamilyDay | null;
  readonly failed: boolean;
  readonly reload: () => void;
}) {
  return (
    <Screen title={title} back="/" tab="/">
      {day ? (
        <section className="card">
          <h2>Este aviso ya no está disponible</h2>
          <Link className="button secondary" to="/">
            Volver a Hoy
          </Link>
        </section>
      ) : (
        <DayPlaceholder failed={failed} retry={reload} />
      )}
    </Screen>
  );
}
