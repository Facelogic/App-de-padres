import { Link } from 'react-router';
import type { Child } from '@/domain/family/family';
import type { PickupCode } from '@/domain/family/people';
import type { Instant } from '@/domain/time/time';
import { NextIcon } from '../../components/Icons';
import { validity } from './code-text';

/** The codes of the guardian's students that still work, made here or by someone else. */
export function CodeList({
  codes,
  students,
  now,
}: {
  readonly codes: readonly PickupCode[];
  readonly students: readonly Child[];
  readonly now: Instant;
}) {
  if (codes.length === 0) {
    return <p className="small">No hay códigos activos.</p>;
  }
  const name = (id: string) => students.find((c) => c.id === id)?.firstName ?? '';
  return (
    <ul className="list">
      {codes.map((c) => (
        <li key={c.id}>
          <Link className="banner row" to={`/codigo/${c.id}`}>
            <span>
              <strong>{c.recipientName}</strong>
              <span className="small block">
                Para {name(c.studentId)} · vale {validity(c, now)}
                {c.requestedBy ? ` · lo generó ${c.requestedBy}` : ''}
              </span>
            </span>
            <NextIcon />
          </Link>
        </li>
      ))}
    </ul>
  );
}
