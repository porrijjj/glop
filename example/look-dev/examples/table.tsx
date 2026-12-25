import { useState } from 'react';
import { Pill } from '#page/pieces/pill.tsx';
import { Status } from '#page/pieces/status.tsx';
import { NameRoom, Table, TableHeading, TableRow } from '#page/pieces/table.tsx';
import { Value } from '#page/pieces/value.tsx';
import type { Topic } from '#example/look-dev/topic.tsx';
import { GROUPS } from './pill.tsx';
import { signOf } from './record-name.tsx';

const HREF = '#records';
const { type } = signOf('asset');

const ROWS = [
  {
    name: 'Harbor lantern',
    status: { name: 'Needs changes', tone: 'red' },
    stage: 'Paint',
    at: '2026-03-12T16:00:00Z',
  },
  {
    name: 'Rain barrel',
    status: { name: 'In progress', tone: 'blue' },
    stage: 'Build',
    at: '2026-03-06T17:20:00Z',
  },
  { name: 'Dock gull', status: { name: 'To do' }, stage: 'Build', at: '2026-03-02T09:00:00Z' },
] as const;

const cellsOf = ({ status, stage, at }: (typeof ROWS)[number]) => [
  { id: 'status', value: <Status {...status} /> },
  {
    id: 'stage',
    value: <Value oneLine value={{ kind: 'pills', pills: [{ id: stage, name: stage, group: GROUPS.stage }] }} />,
  },
  { id: 'at', value: <Value value={{ kind: 'time', at }} /> },
];

/** What takes the most room in each column. */
const [lantern, barrel] = ROWS;
const [, stage, at] = cellsOf(barrel).map(({ value }) => value);
const status = <Status {...lantern.status} />;

function useSorted(hasArrows: boolean) {
  const [{ by, down }, setSort] = useState({ by: 'at', down: true });
  const columns = [
    {
      id: 'name',
      name: 'Name',
      widest: (
        <NameRoom
          name={lantern.name}
          depth={0}
          hasArrow={hasArrows}
          picture={{ widest: hasArrows ? 'icon' : 'cover' }}
        />
      ),
    },
    { id: 'status', name: 'Status', widest: status },
    { id: 'stage', name: 'Stage', widest: stage },
    { id: 'at', name: 'Updated', widest: at },
  ].map((column) =>
    Object.assign(column, {
      ...(column.id === by && { sorted: down ? ('descending' as const) : ('ascending' as const) }),
      onSort: () => setSort({ by: column.id, down: column.id === by ? !down : false }),
    }),
  );
  return columns;
}

function Rows() {
  return (
    <div className="border-t border-line">
      <Table label="Assets" columns={useSorted(false)} count={ROWS.length}>
        {ROWS.map((row, i) => (
          <TableRow
            key={row.name}
            at={i}
            name={row.name}
            href={HREF}
            depth={0}
            picture={{ widest: 'cover', type }}
            cells={cellsOf(row)}
          />
        ))}
      </Table>
    </div>
  );
}

function Grouped() {
  const [open, setOpen] = useState(true);
  const [, first, second] = ROWS;
  return (
    <div className="border-t border-line">
      <Table label="Assets by type" columns={useSorted(true)} count={open ? 3 : 1}>
        <TableHeading name="Still prop" at={0} depth={0} count={2} open={open} onFold={setOpen}>
          <Pill name="Still prop" group={GROUPS.type} />
        </TableHeading>
        {open && (
          <>
            <TableRow
              name={first.name}
              at={1}
              href={HREF}
              depth={0}
              fold={{ open, onFold: setOpen }}
              count={1}
              picture={{ widest: 'icon', type }}
              marks={{ fork: 'Forked from Harbor lantern at Build' }}
              cells={cellsOf(first)}
            />
            <TableRow
              name={second.name}
              at={2}
              href={HREF}
              depth={1}
              fold={null}
              picture={{ widest: 'icon', type }}
              cells={cellsOf(second)}
            />
          </>
        )}
      </Table>
    </div>
  );
}

export default [
  {
    name: 'Table rows',
    about:
      'To compare many records. A click anywhere on a row opens its record, and one on a heading sorts by it. The names and headings stay in view. The widest value of all records decides how wide a column is, so nothing moves while you scroll.',
    shown: <Rows />,
  },
  {
    name: 'Table rows under each other',
    about: 'A heading that is no record is one button with its arrow. A record has its arrow beside it.',
    shown: <Grouped />,
  },
] satisfies Topic[];
