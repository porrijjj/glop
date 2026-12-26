import { useState } from 'react';
import { NameRoom, Pill, Status, Table, TableHeading, TableRow, Value } from '#page/for-pieces.ts';
import { HERE, type Topic } from '#extensions/look-dev/page/topic.tsx';
import { GROUPS } from './pill.tsx';
import { signOf } from './record-name.tsx';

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
    <div className="table-try">
      <Table label="Assets" columns={useSorted(false)} count={ROWS.length}>
        {ROWS.map((row, i) => (
          <TableRow
            key={row.name}
            at={i}
            name={row.name}
            href={HERE}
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
    <div className="table-try">
      <Table label="Assets by type" columns={useSorted(true)} count={open ? 3 : 1}>
        <TableHeading name="Still prop" at={0} depth={0} count={2} open={open} onFold={setOpen}>
          <Pill name="Still prop" group={GROUPS.type} />
        </TableHeading>
        {open && (
          <>
            <TableRow
              name={first.name}
              at={1}
              href={HERE}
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
              href={HERE}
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
      'For comparing records side by side. Click a row to open it or a column header to sort. Names and headers stay sticky, and column widths are fixed to the widest value to prevent layout shift.',
    shown: <Rows />,
  },
  {
    name: 'Nested table rows',
    about:
      'Plain headings combine the label and expand arrow into one button; record headings place the expand arrow beside the link.',
    shown: <Grouped />,
  },
] satisfies Topic[];
