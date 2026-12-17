/** The demo's remote control: makes the school's events happen. */
import { useState } from 'react';
import type { DemoControls } from '@/adapters/driven/demo/demo-backend';
import { useAppState } from '../hooks/app-context';

export function DemoPanel({ demo }: { readonly demo: DemoControls }) {
  const { profile, step } = useAppState();
  const [open, setOpen] = useState(false);
  const [delayed, setDelayed] = useState(false);
  const resetLink = open ? demo.resetLink() : null;

  const act = (action: () => void) => () => {
    demo.setDelay(delayed ? 10 : 0);
    action();
    setOpen(false);
  };
  const reset = () => {
    demo.reset();
    localStorage.removeItem('parents.device');
    localStorage.removeItem('parents.answers');
    localStorage.removeItem('parents.codes');
    window.location.assign('/');
  };

  if (!open) {
    return (
      <button className="demo-toggle" onClick={() => setOpen(true)}>
        Demo
      </button>
    );
  }
  return (
    <div className="demo-backdrop" onClick={() => setOpen(false)}>
      <section
        className="demo"
        role="dialog"
        aria-modal="true"
        aria-label="Demo"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="row">
          <h2>Simular</h2>
          <button className="link" onClick={() => setOpen(false)}>
            Cerrar
          </button>
        </div>
        {!profile && (
          <ul className="demo-data">
            <li>Carlos: documento 41528736, código K7M2-QX9P (carlos.rojas@correo.com)</li>
            <li>Ana, con rostro: documento 40873315, código P4WN-8RT2 (ana.rojas@correo.com)</li>
          </ul>
        )}
        {!profile && resetLink && (
          // The demo sends no email: this is the link it would carry.
          <a className="button secondary" href={resetLink}>
            Abrir el correo para recuperar la contraseña
          </a>
        )}
        {profile && step === 'HOME' && (
          <>
            <label className="check">
              <input
                type="checkbox"
                checked={delayed}
                onChange={(e) => setDelayed(e.target.checked)}
              />
              <span>Avisar en 10 segundos, para salir de la app o bloquear el celular</span>
            </label>
            <div className="demo-grid">
              <button onClick={act(() => demo.exit('sofia', 'FACE'))}>Sofía sale con Ana</button>
              <button onClick={act(() => demo.exit('sofia', 'CODE'))}>Sofía sale con código</button>
              <button onClick={act(() => demo.exit('lucas', 'DOCUMENT'))}>
                Lucas sale con DNI
              </button>
              <button onClick={act(() => demo.arrive('lucas'))}>Lucas entra</button>
              <button onClick={act(() => demo.arrive('sofia'))}>Sofía entra</button>
              <button onClick={act(() => demo.attempt('sofia'))}>Intento no autorizado</button>
              <button onClick={act(() => demo.remind('sofia'))}>Sofía sin recoger</button>
            </div>
            <p className="small">
              «Sale con código» usa el último código que generaste. Los mensajes del colegio todavía
              no existen en el backend.
            </p>
          </>
        )}
        <button className="link danger" onClick={reset}>
          Borrar todo y empezar de cero
        </button>
      </section>
    </div>
  );
}
