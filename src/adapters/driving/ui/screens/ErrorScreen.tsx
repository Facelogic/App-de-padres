import { useRouteError } from 'react-router';
import { Logo } from '../components/Layout';

/** When a screen fails: say so plainly and offer to try again. */
export function ErrorScreen() {
  const error = useRouteError();
  if (import.meta.env.DEV) console.error(error);
  return (
    <div className="screen white entry">
      <header className="entry-header">
        <Logo small />
        <span>Recojo Seguro</span>
      </header>
      <main className="content">
        <h1 className="big-title">Algo salió mal</h1>
        <p>Vuelve a abrir la app. Si sigue pasando, avisa al colegio.</p>
        <button className="button primary" onClick={() => window.location.assign('/')}>
          Volver a abrir
        </button>
      </main>
    </div>
  );
}
