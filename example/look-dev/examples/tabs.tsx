import { Button } from '#page/pieces/button.tsx';
import { Tabs } from '#page/pieces/tabs.tsx';
import type { Topic } from '#example/look-dev/topic.tsx';

const TABS = ['board', 'check', 'shapes', 'wrench', 'clock', 'house', 'list', 'grid', 'table', 'sound'] as const;

export default [
  {
    name: 'Tab rows',
    about:
      'Always on one line. When it doesn’t fit, the ends fade and show an arrow, and you can drag or scroll it sideways.',
    shown: (
      <Tabs
        label="Example"
        open="board"
        tabs={TABS.map((icon) => ({ id: icon, name: `A tab with ${icon}`, icon, href: '#records' }))}
      />
    ),
  },
  {
    name: 'Stages',
    about:
      'The line under each says how far it is. One with nothing to see in it is dimmed and can’t be opened. What you can do with the open file stays at the right end of the row below.',
    shown: (
      <div>
        <Tabs
          label="Stages"
          look="stages"
          open="build"
          tabs={[
            { id: 'details', name: 'Details', href: '#records' },
            { id: 'sketch', name: 'Sketch', href: '#records', tone: { tone: 'green' }, title: 'Done' },
            { id: 'build', name: 'Build', href: '#records', tone: { tone: 'red' }, title: 'Needs changes' },
            { id: 'carve', name: 'Carve', tone: { weak: true }, title: 'Waiting' },
          ]}
        />
        <Tabs
          label="In this stage"
          open="main"
          tabs={[
            { id: 'main', name: 'Main', href: '#records' },
            { id: 'validations', name: 'Validations', href: '#records' },
          ]}
          end={<Button look="plain" label="Comments" icon="comment" onClick={() => {}} />}
        />
      </div>
    ),
  },
] satisfies Topic[];
