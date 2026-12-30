/** A tutor adds an adult who may pick the students up; they get an invitation by email. */
import type { AddPersonError, InvitationOutcome } from '@/application/ports';
import { firstWord, listOf } from '@/domain/family/family';
import { documentNounOf, isValidFor, lengthHelpOf, lengthRuleOf } from '@/domain/family/people';
import { isWellFormedEmail, normalizeDocument } from '@/domain/security/credentials';
import { isoDateOf } from '@/domain/time/time';
import { useCallback, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { DateField, SelectField, TextField } from '../../components/Fields';
import { Screen } from '../../components/Layout';
import { DayPlaceholder, ErrorText } from '../../components/Pieces';
import { useApp, useProfile } from '../../hooks/app-context';
import { useAction } from '../../hooks/useAction';
import { useLoad } from '../../hooks/useLoad';

const ADD_ERROR: Readonly<Record<AddPersonError, string>> = {
  INVALID: 'Revisa los datos: el documento, el correo o la fecha no son válidos.',
  EXISTS:
    'Esa persona ya puede recoger a este alumno, o el colegio la tiene con otro tipo de documento.',
};

const INVITATION_TEXT: Readonly<Record<InvitationOutcome, string>> = {
  SENT: 'Le enviamos un código por correo para entrar a la app y registrar su rostro.',
  FAILED: 'No pudimos enviarle el correo con su código. Pide al colegio que se lo reenvíe.',
  NOT_NEEDED: 'El colegio ya la tenía registrada: no necesita un código nuevo.',
};

interface Added {
  readonly name: string;
  readonly students: string;
  readonly outcome: InvitationOutcome;
}

export function AddPersonScreen() {
  const { app } = useApp();
  const profile = useProfile();
  const { people, clock } = app.ports;
  const managed = profile.children.filter((c) => c.canManage);
  const types = useLoad(useCallback(() => people.documentTypes(), [people]));
  const { busy, error, run } = useAction();
  const [name, setName] = useState('');
  const [relationship, setRelationship] = useState('');
  const [typeId, setTypeId] = useState('');
  const [document, setDocument] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  // With several children, none is chosen: the parent decides who this person may pick up.
  // With one, there is nothing to choose (the list is not shown): it is that child.
  const [students, setStudents] = useState<readonly string[]>(() =>
    managed.length === 1 ? managed.map((c) => c.id) : [],
  );
  const [until, setUntil] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const [added, setAdded] = useState<Added | null>(null);
  // What was saved before a failure: trying again continues from there instead of repeating it
  // (the server would answer that this person is already added).
  const progress = useRef<{
    readonly person: string;
    readonly done: readonly string[];
    readonly outcome: InvitationOutcome;
  }>({ person: '', done: [], outcome: 'NOT_NEEDED' });

  const type = types.data?.find((t) => t.id === typeId) ?? types.data?.[0];
  const today = isoDateOf(clock.now());
  const toggle = (id: string, on: boolean) =>
    setStudents(on ? [...students, id] : students.filter((s) => s !== id));

  function check(): string | null {
    if (!name.trim()) return 'Escribe su nombre y apellido.';
    if (!relationship.trim()) return 'Escribe qué es de tus hijos: abuela, tío, vecina…';
    if (!type || !isValidFor(type, document)) {
      return type && lengthRuleOf(type)
        ? `El ${documentNounOf(type)} debe tener ${lengthRuleOf(type) ?? ''}.`
        : 'Revisa el documento.';
    }
    if (!isWellFormedEmail(email)) return 'Revisa el correo: le enviaremos su código ahí.';
    if (phone && !/^\+?\d{6,15}$/.test(phone.replace(/\s/g, ''))) return 'Revisa el celular.';
    if (students.length === 0) return 'Elige a quién puede recoger.';
    if (until && until < today) return 'La fecha ya pasó.';
    return null;
  }

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const found = check();
    setProblem(found);
    if (found || !type) return;
    const person = {
      name,
      relationship,
      documentTypeId: type.id,
      document,
      email,
      phone: phone.replace(/\s/g, '') || null,
      validUntil: until || null,
    };
    void run(async () => {
      const key = `${type.id} ${document}`;
      if (progress.current.person !== key) {
        progress.current = { person: key, done: [], outcome: 'NOT_NEEDED' };
      }
      const namesOf = (ids: readonly string[]) =>
        listOf(managed.filter((c) => ids.includes(c.id)).map((c) => c.firstName));
      for (const studentId of students) {
        const { done, outcome } = progress.current;
        if (done.includes(studentId)) continue;
        const result = await people.add(studentId, person);
        if (!result.ok) {
          const child = managed.find((c) => c.id === studentId)?.firstName ?? '';
          const before = done.length ? ` Ya puede recoger a ${namesOf(done)}.` : '';
          setProblem(`${child}: ${ADD_ERROR[result.error]}${before}`);
          return;
        }
        progress.current = {
          person: key,
          done: [...done, studentId],
          outcome: result.value === 'NOT_NEEDED' ? outcome : result.value,
        };
      }
      const { done, outcome } = progress.current;
      setAdded({ name: name.trim(), students: namesOf(done), outcome });
    });
  };

  if (added) {
    return (
      <Screen title="Persona agregada" back="/quien-recoge" tab="/quien-recoge">
        <section className="card info">
          <h2 className="big-title">
            {firstWord(added.name)} ya puede recoger a {added.students}
          </h2>
          <p>{INVITATION_TEXT[added.outcome]}</p>
          <p>Mientras no registre su rostro, recoge mostrando su documento.</p>
        </section>
        <Link className="button primary" to="/quien-recoge">
          Volver a Quién recoge
        </Link>
      </Screen>
    );
  }

  return (
    <Screen
      title="Agregar a una persona"
      subtitle="Podrá recoger a tus hijos"
      back="/quien-recoge"
      tab="/quien-recoge"
    >
      {managed.length === 0 ? (
        <section className="card">
          <h2>Solo un tutor puede agregar personas</h2>
          <p className="small">Pídeselo a un tutor de los alumnos o llama al colegio.</p>
        </section>
      ) : !types.data ? (
        <DayPlaceholder failed={types.failed} retry={() => void types.reload()} />
      ) : (
        <form className="form" onSubmit={submit} noValidate>
          <TextField kind="name" label="Nombre y apellido" value={name} onChange={setName} />
          <TextField
            kind="text"
            label="Qué es de tus hijos"
            help="Abuela, tío, vecina…"
            value={relationship}
            onChange={setRelationship}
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
          />
          <TextField
            kind="email"
            label="Su correo"
            help="Le enviaremos su código de invitación."
            autoComplete="off"
            value={email}
            onChange={setEmail}
          />
          <TextField kind="tel" label="Su celular (opcional)" value={phone} onChange={setPhone} />
          {managed.length > 1 && (
            <fieldset className="choices">
              <legend>¿A quién puede recoger?</legend>
              {managed.map((c) => (
                <label key={c.id} className="check">
                  <input
                    type="checkbox"
                    checked={students.includes(c.id)}
                    onChange={(e) => toggle(c.id, e.target.checked)}
                  />
                  <span>{c.fullName}</span>
                </label>
              ))}
            </fieldset>
          )}
          <DateField
            label="Hasta cuándo (opcional)"
            help="Sin fecha, puede recoger hasta que la quites."
            min={today}
            value={until}
            onChange={setUntil}
          />
          <ErrorText>{problem ?? error}</ErrorText>
          <button className="button primary" disabled={busy}>
            {busy ? 'Agregando…' : 'Agregar'}
          </button>
        </form>
      )}
    </Screen>
  );
}
