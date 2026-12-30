/** Código de recojo: a one-time code for someone who is not registered (wireframe p. 10). */
import { useCallback, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import type { CodeError } from '@/application/ports';
import { codesClosed } from '@/domain/family/family';
import { documentNounOf, isValidFor, lengthHelpOf, lengthRuleOf } from '@/domain/family/people';
import { normalizeDocument } from '@/domain/security/credentials';
import { SelectField, TextField } from '../../components/Fields';
import { Screen } from '../../components/Layout';
import { DayPlaceholder, ErrorText } from '../../components/Pieces';
import { useApp, useProfile } from '../../hooks/app-context';
import { useAction } from '../../hooks/useAction';
import { useLoad } from '../../hooks/useLoad';
import { useNow } from '../../hooks/useNow';
import { useToday } from '../../hooks/useToday';
import { VALIDITY_RULE } from './code-text';

const CODE_ERROR: Readonly<Record<CodeError, string>> = {
  INVALID: 'Revisa el nombre y el documento.',
  NOT_ALLOWED: 'El colegio no permite generar códigos desde tu cuenta. Llama a la secretaría.',
  LIMIT: 'Ya se generó el máximo de códigos de hoy para este alumno.',
  CLOSED_TODAY: 'Los códigos de hoy vencieron a las 18:00. Podrás generar uno mañana.',
};

export function CodeScreen() {
  const { app } = useApp();
  const profile = useProfile();
  const now = useNow();
  const { codeValidity } = profile.school;
  const navigate = useNavigate();
  const { day, failed, reload } = useToday();
  const { people, codes } = app.ports;
  const types = useLoad(useCallback(() => people.documentTypes(), [people]));
  const { busy, error, run } = useAction();
  const [studentId, setStudentId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [typeId, setTypeId] = useState('');
  const [document, setDocument] = useState('');
  const [problem, setProblem] = useState<string | null>(null);

  const type = types.data?.find((t) => t.id === typeId) ?? types.data?.[0];
  const waiting = day?.students.filter((s) => !s.pickup) ?? [];
  const chosen = studentId ?? (waiting.length === 1 ? (waiting[0]?.student.id ?? null) : null);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setProblem(null);
    if (!chosen) return setProblem('Elige a quién recogerá.');
    if (!name.trim()) return setProblem('Escribe el nombre y apellido de quien recoge.');
    if (!type || !isValidFor(type, document)) {
      return setProblem(
        type && lengthRuleOf(type)
          ? `El ${documentNounOf(type)} debe tener ${lengthRuleOf(type) ?? ''}.`
          : 'Revisa el documento.',
      );
    }
    void run(async () => {
      const result = await codes.create(chosen, { name, documentType: type, document });
      if (!result.ok) return setProblem(CODE_ERROR[result.error]);
      void navigate(`/codigo/${result.value.id}`, { replace: true });
    });
  };

  return (
    <Screen title="Código de recojo" subtitle="Para que otra persona recoja" tab="/codigo">
      <p>
        {codeValidity
          ? VALIDITY_RULE[codeValidity]
          : 'Vale una sola vez y por tiempo limitado: al generarlo verás hasta qué hora.'}{' '}
        La persona no se registra: el personal de la puerta revisa su documento.
      </p>
      {!day || !types.data ? (
        <DayPlaceholder
          failed={failed || types.failed}
          retry={() => void Promise.all([reload(), types.reload()])}
        />
      ) : day.students.length === 0 ? (
        <section className="card">
          <h2>Aún no tienes alumnos vinculados</h2>
          <p className="small">Pide al colegio que te vincule a tus hijos.</p>
        </section>
      ) : waiting.length === 0 ? (
        <section className="card">
          <h2>{profile.children.length > 1 ? 'Todos ya salieron hoy' : 'Ya salió hoy'}</h2>
          <p className="small">Mañana podrás generar un código nuevo.</p>
        </section>
      ) : codesClosed(codeValidity, now) ? (
        <section className="card">
          <h2>Por hoy ya no se generan códigos</h2>
          <p className="small">{CODE_ERROR.CLOSED_TODAY}</p>
        </section>
      ) : (
        <form className="form" onSubmit={submit} noValidate>
          <fieldset className="choices">
            <legend>¿A quién recogerá?</legend>
            {day.students.map(({ student, pickup }) => (
              <label key={student.id} className="check">
                <input
                  type="radio"
                  name="student"
                  value={student.id}
                  disabled={pickup !== null}
                  checked={chosen === student.id}
                  onChange={() => setStudentId(student.id)}
                />
                <span>
                  <strong>{student.fullName}</strong>
                  {student.classroom ? `, ${student.classroom}` : ''}
                  {pickup && <span className="small block">Ya salió hoy</span>}
                </span>
              </label>
            ))}
          </fieldset>
          <TextField
            kind="name"
            label="Nombre y apellido de quien recoge"
            value={name}
            onChange={setName}
          />
          <SelectField
            label="Tipo de documento"
            value={type?.id ?? ''}
            onChange={(id) => {
              setTypeId(id);
              // The length error was about the other type.
              setProblem(null);
            }}
          >
            {types.data.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </SelectField>
          <TextField
            kind="document"
            label={`Su ${documentNounOf(type)}`}
            value={document}
            onChange={setDocument}
            normalize={normalizeDocument}
            help={lengthHelpOf(type)}
            last
          />
          <ErrorText>{problem ?? error}</ErrorText>
          <button className="button primary" disabled={busy}>
            {busy ? 'Generando…' : 'Generar código'}
          </button>
        </form>
      )}
    </Screen>
  );
}
