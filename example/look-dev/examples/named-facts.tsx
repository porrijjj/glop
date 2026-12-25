import { Pairs, Sheet } from '#page/pieces/named-facts.tsx';
import { Value } from '#page/pieces/value.tsx';
import type { Topic } from '#example/look-dev/topic.tsx';
import { GROUPS } from './pill.tsx';

export default [
  {
    name: 'Properties',
    about: 'Every small fact about a record, each under its name and in as many columns as fit.',
    shown: (
      <Sheet
        facts={[
          { id: 'type', name: 'Type', value: 'Task' },
          {
            id: 'priority',
            name: 'Priority',
            value: <Value value={{ kind: 'pills', pills: [{ id: 'low', name: 'Low', group: GROUPS.priority }] }} />,
          },
          { id: 'due', name: 'Due', value: <Value value={{ kind: 'time', at: '2026-03-16' }} /> },
          { id: 'hours', name: 'Hours', value: <Value value={{ kind: 'number', number: 1200 }} /> },
        ]}
      />
    ),
  },
  {
    name: 'Facts to read',
    about: 'A few of them, each beside its name, such as in File info.',
    shown: (
      <Pairs
        facts={[
          { id: 'size', name: 'Size', value: '1.2 MB' },
          {
            id: 'note',
            name: 'Note',
            value: 'Drawn from the sketch of the north pier, before the storm took the cap.',
          },
        ]}
      />
    ),
  },
] satisfies Topic[];
