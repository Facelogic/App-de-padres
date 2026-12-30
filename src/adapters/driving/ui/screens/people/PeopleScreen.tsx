/** Quién puede recoger: tutors, authorized adults and the codes made today (wireframe p. 9). */
import { listOf, type Child } from '@/domain/family/family';
import { mergePeople, rowKeyOf, type PickupPerson } from '@/domain/family/people';
import { fromIsoDate } from '@/domain/time/time';
import { useCallback, useRef, useState } from 'react';
import { Link } from 'react-router';
import { Screen } from '../../components/Layout';
import { Avatar, Badge, DayPlaceholder, ErrorText } from '../../components/Pieces';
import { useApp, useProfile } from '../../hooks/app-context';
import { useAction } from '../../hooks/useAction';
import { useLoad } from '../../hooks/useLoad';
import { CodeList } from '../codes/CodeList';

function FaceBadge({ person }: { readonly person: PickupPerson }) {
  if (person.expired) return <Badge tone="danger">Vencida</Badge>;
  if (person.hasFace === null) return null;
  return person.hasFace ? (
    <Badge tone="success">Rostro activo</Badge>
  ) : (
    <Badge tone="gray">Sin rostro</Badge>
  );
}

function namesOf(children: readonly Child[], ids: readonly string[]) {
  return listOf(children.filter((c) => ids.includes(c.id)).map((c) => c.firstName));
}

function PersonRow({
  person,
  students,
  onRemove,
}: {
  readonly person: PickupPerson;
  readonly students: readonly Child[];
  readonly onRemove: (person: PickupPerson) => void;
}) {
  const whose =
    person.studentIds.length < students.length ? ` · ${namesOf(students, person.studentIds)}` : '';
  const until =
    person.type === 'AUTHORIZED'
      ? person.validUntil
        ? ` · hasta el ${fromIsoDate(person.validUntil)}`
        : ' · sin fecha de fin'
      : '';
  return (
    <li className="person">
      <Avatar name={person.name} />
      <div>
        <h3>{person.isMe ? `Tú, ${person.name}` : person.name}</h3>
        <p className="small">
          {person.relationship}
          {until}
          {whose}
        </p>
        {person.isMe && (
          <Link className="link" to="/mi-rostro">
            Ver mi rostro
          </Link>
        )}
        {person.type === 'AUTHORIZED' && (
          <button className="link danger" onClick={() => onRemove(person)}>
            Quitar
          </button>
        )}
      </div>
      <FaceBadge person={person} />
    </li>
  );
}

export function PeopleScreen() {
  const { app } = useApp();
  const profile = useProfile();
  const managed = profile.children.filter((c) => c.canManage);
  const others = profile.children.filter((c) => !c.canManage);
  const ids = managed.map((c) => c.id);
  const { people, clock } = app.ports;

  const load = useCallback(async () => {
    const { people: gateway, codes } = app.ports;
    const mine = profile.children.filter((c) => c.canManage).map((c) => c.id);
    const [list, made] = await Promise.all([
      mine.length ? gateway.list(mine) : Promise.resolve([]),
      codes.mine(),
    ]);
    return { people: mergePeople([list]), codes: made };
  }, [app, profile]);
  const { data, failed, reload } = useLoad(load);
  const { busy, error, run, clear } = useAction();
  const dialog = useRef<HTMLDialogElement>(null);
  const [removing, setRemoving] = useState<PickupPerson | null>(null);

  const askRemove = (person: PickupPerson) => {
    setRemoving(person);
    dialog.current?.showModal();
  };
  const remove = () =>
    run(async () => {
      if (!removing) return;
      for (const studentId of removing.studentIds) await people.remove(studentId, removing.id);
      dialog.current?.close();
      await reload();
    });

  const tutors = data?.people.filter((p) => p.type === 'TUTOR') ?? [];
  const adults = data?.people.filter((p) => p.type === 'AUTHORIZED') ?? [];
  const row = (p: PickupPerson) => (
    <PersonRow key={rowKeyOf(p)} person={p} students={managed} onRemove={askRemove} />
  );

  return (
    <Screen
      title="Quién puede recoger"
      subtitle={managed.length ? `A ${namesOf(managed, ids)}` : profile.school.name}
      tab="/quien-recoge"
    >
      {others.length > 0 && (
        <section className="card soft">
          <p>
            Quién recoge a {listOf(others.map((c) => c.firstName))} lo deciden sus tutores. Si algo
            no está bien, avísales o llama al colegio.
          </p>
        </section>
      )}
      {!data ? (
        <DayPlaceholder failed={failed} retry={() => void reload()} />
      ) : (
        <>
          {managed.length > 0 && (
            <>
              <section className="card">
                <h2>Tutores legales</h2>
                <ul className="list">{tutors.map(row)}</ul>
              </section>
              <section className="card">
                <h2>Adultos autorizados</h2>
                {adults.length > 0 ? (
                  <ul className="list">{adults.map(row)}</ul>
                ) : (
                  <p className="small">Aún no agregas a nadie más.</p>
                )}
                <Link className="button secondary" to="/quien-recoge/agregar">
                  Agregar a una persona
                </Link>
                <p className="small">
                  Le llega un código por correo para entrar a la app y registrar su rostro. Mientras
                  tanto, recoge mostrando su documento.
                </p>
              </section>
            </>
          )}
          <section className="card">
            <h2>Códigos activos</h2>
            <CodeList codes={data.codes} students={profile.children} now={clock.now()} />
            <Link className="button primary" to="/codigo">
              Generar código de recojo
            </Link>
          </section>
        </>
      )}

      <dialog
        ref={dialog}
        className="dialog"
        aria-label="Quitar a una persona"
        onClose={() => {
          setRemoving(null);
          clear();
        }}
      >
        {removing && (
          <>
            <h2>¿Quitar a {removing.name}?</h2>
            <p>
              Ya no podrá recoger a {namesOf(managed, removing.studentIds)}. Su historial se
              conserva.
            </p>
          </>
        )}
        <ErrorText>{error}</ErrorText>
        <button className="button danger" disabled={busy} onClick={() => void remove()}>
          {busy ? 'Quitando…' : 'Sí, quitar'}
        </button>
        <button
          className="button secondary"
          disabled={busy}
          onClick={() => dialog.current?.close()}
        >
          Cancelar
        </button>
      </dialog>
    </Screen>
  );
}
