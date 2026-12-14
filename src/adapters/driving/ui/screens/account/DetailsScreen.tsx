/** Editar mis datos: name, email (also the sign-in) and phone. The document, only the school. */
import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import type { DetailsError } from '@/application/ports';
import { isWellFormedEmail } from '@/domain/security/credentials';
import { TextField } from '../../components/Fields';
import { Screen } from '../../components/Layout';
import { ErrorText } from '../../components/Pieces';
import { useApp, useProfile } from '../../hooks/app-context';
import { useAction } from '../../hooks/useAction';

const DETAILS_ERROR: Readonly<Record<DetailsError, string>> = {
  INVALID: 'Revisa el nombre, el correo y el celular.',
  EMAIL_TAKEN: 'Ese correo ya es de otra cuenta. Usa otro.',
};

export function DetailsScreen() {
  const { app } = useApp();
  const profile = useProfile();
  const navigate = useNavigate();
  const { busy, error, run } = useAction();
  const [name, setName] = useState(profile.name);
  const [email, setEmail] = useState(profile.email);
  const [phone, setPhone] = useState(profile.phone ?? '');
  const [problem, setProblem] = useState<string | null>(null);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const cleanPhone = phone.replace(/\s/g, '');
    if (!name.trim()) return setProblem('Escribe tu nombre.');
    if (!isWellFormedEmail(email)) return setProblem('Revisa el correo.');
    if (cleanPhone && !/^\+?\d{6,15}$/.test(cleanPhone)) return setProblem('Revisa el celular.');
    setProblem(null);
    void run(async () => {
      const result = await app.updateDetails({ name, email, phone: cleanPhone || null });
      if (!result.ok) return setProblem(DETAILS_ERROR[result.error]);
      void navigate('/cuenta', { replace: true });
    });
  };

  return (
    <Screen title="Mis datos" subtitle={profile.school.name} back="/cuenta" tab="/cuenta">
      <form className="form" onSubmit={submit} noValidate>
        <TextField
          kind="name"
          label="Nombre y apellido"
          autoComplete="name"
          value={name}
          onChange={setName}
        />
        <TextField
          kind="email"
          label="Correo"
          help="Con este correo entras a la app."
          value={email}
          onChange={setEmail}
        />
        <TextField
          kind="tel"
          label="Celular"
          autoComplete="tel"
          help="El colegio te llama a este número si hay una alerta."
          value={phone}
          onChange={setPhone}
          last
        />
        <ErrorText>{problem ?? error}</ErrorText>
        <button className="button primary" disabled={busy}>
          {busy ? 'Guardando…' : 'Guardar'}
        </button>
      </form>
      <p className="small">
        Tu {profile.documentType} y el vínculo con tus hijos solo los corrige el colegio.
      </p>
    </Screen>
  );
}
