import { useRef } from 'react';

/** "Cómo usamos tus datos": a summary until the school gives its legal text. */
export function PrivacyNote() {
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button type="button" className="link" onClick={() => dialog.current?.showModal()}>
        Cómo usamos tus datos
      </button>
      <dialog ref={dialog} className="dialog" aria-label="Cómo usamos tus datos">
        <h2>Cómo usamos tus datos</h2>
        <p>
          Usamos tu nombre, documento, correo y celular, y los nombres de tus hijos, para avisarte
          cuando entran y salen del colegio.
        </p>
        <p>Las fotos de las salidas son temporales: dejan de verse cuando vencen.</p>
        <p>
          Registrar tu rostro es opcional y te pedimos permiso aparte. Puedes retirarlo cuando
          quieras y se borra (Ley 29733).
        </p>
        <button type="button" className="button primary" onClick={() => dialog.current?.close()}>
          Entendido
        </button>
      </dialog>
    </>
  );
}
