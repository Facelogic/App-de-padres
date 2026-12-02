/** The demo's remote control: makes the school's events happen. */
import { useState } from 'react';
import type { DemoControls } from '@/adapters/driven/demo/demo-backend';
import { useApp, useAppState } from '../hooks/app-context';

export function DemoPanel({ demo }: { readonly demo: DemoControls }) {
  const { app } = useApp();
  const { session, step } = useAppState();
  const [open, setOpen] = useState(false);
  const [delayed, setDelayed] = useState(false);

  const act = (action: () => void) => () => {
    demo.setDelay(delayed ? 10 : 0);
    action();
    void app.refresh();
    setOpen(false);
  };
  const reset = () => {
    demo.reset();
    localStorage.removeItem('parents.device');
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
        {!session && (
          <ul className="demo-data">
            <li>Carlos: DNI 41528736, código 482915</li>
            <li>Ana (rostro ya activo): DNI 40873315, código 730264</li>
          </ul>
        )}
        {session && step === 'HOME' && (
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
              <button onClick={act(() => demo.exit('lucas', 'DNI'))}>Lucas sale con DNI</button>
              <button onClick={act(() => demo.enter('lucas'))}>Lucas entra</button>
              <button onClick={act(() => demo.enter('sofia'))}>Sofía entra</button>
              <button onClick={act(() => demo.attempt('sofia'))}>Intento no autorizado</button>
              <button onClick={act(() => demo.remind('sofia'))}>Sofía sin recoger</button>
              <button onClick={act(() => demo.resolveFace(true))}>Aprobar mi rostro</button>
              <button onClick={act(() => demo.resolveFace(false))}>Rechazar mi rostro</button>
            </div>
          </>
        )}
        <button className="link danger" onClick={reset}>
          Borrar todo y empezar de cero
        </button>
      </section>
    </div>
  );
}
