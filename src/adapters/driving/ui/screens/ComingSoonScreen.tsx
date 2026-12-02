import { Screen, type Tab } from '../components/Layout';

/** Sections of phase 2. */
export function ComingSoonScreen({
  title,
  tab,
  back,
}: {
  readonly title: string;
  readonly tab: Tab;
  readonly back?: boolean;
}) {
  return (
    <Screen title={title} tab={tab} back={back ? '/' : undefined}>
      <section className="card">
        <h2>Disponible en la fase 2</h2>
        <p>Esta sección todavía no está en la demo.</p>
      </section>
    </Screen>
  );
}
