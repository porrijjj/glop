/** Everything known about a record, each under its name, with what ends in a time last. */
import type { ReactNode } from 'react';
import type { Row } from '#calls/shapes/records.ts';
import { Sheet } from '#page/pieces/named-facts.tsx';
import { RecordName } from '#page/pieces/record-name.tsx';
import { Value } from '#page/pieces/value.tsx';
import { valueOf, type Shown } from './facts.tsx';
import { namedIn, signOf } from './named.ts';
import { hasList, type GivenSection } from './section-code.ts';

/** The status stands beside Activity, and its category says nothing more. An area only tells apart the records of several. */
const ELSEWHERE = new Set(['name', 'status', 'status-category', 'area']);

export function Properties({ shown, record: row, known, toOrigin }: GivenSection) {
  // Without a log, where it stands is here
  const stands = !shown.byId.setup.sections.some((one) => one.log === true && hasList(shown, known, one));
  const facts = shown.byId.setup.properties
    .filter(({ id }) => !ELSEWHERE.has(id) || (stands && String(id) === 'status'))
    .flatMap((property) => {
      const { id, name, kind } = property;
      const value = String(id) === 'type' ? typeOf(shown, row) : drawn(shown, row, property);
      return value === null ? [] : [{ id: String(id), name, value, isLast: kind === 'date-time' }];
    });
  if (row.fork) {
    const value = <Fork shown={shown} fork={row.fork} toOrigin={toOrigin} />;
    facts.push({ id: 'fork', name: 'Forked from', value, isLast: false });
  }
  return <Sheet facts={facts.toSorted((a, b) => Number(a.isLast) - Number(b.isLast))} />;
}

const typeOf = ({ byId }: Shown, row: Row) => byId.typeOf(row)?.name ?? null;

function drawn(...asked: Parameters<typeof valueOf>): ReactNode {
  const value = valueOf(...asked);
  return value && <Value value={value} />;
}

type ForkProps = Pick<GivenSection, 'shown' | 'toOrigin'> & { fork: NonNullable<Row['fork']> };

function Fork({ shown: { byId, names }, fork: { origin, name, stage }, toOrigin }: ForkProps) {
  const stages = byId.properties.get('stage');
  return (
    <>
      <RecordName
        name={name}
        {...(origin !== undefined && {
          record: { id: origin, href: toOrigin(origin), sign: signOf(byId, names[origin] ?? {}) },
        })}
      />
      {stages && ` at ${namedIn(byId, names, stages, String(stage)).name}`}
    </>
  );
}
