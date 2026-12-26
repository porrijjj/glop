import { Button, Tabs } from '#page/for-pieces.ts';
import { HERE, type Topic } from '#extensions/look-dev/page/topic.tsx';

const TABS = ['board', 'check', 'shapes', 'wrench', 'clock', 'house', 'list', 'grid', 'table', 'sound'] as const;

export default [
  {
    name: 'Tabs',
    about: 'Single-row tab bar. Overflows fade with scroll arrows and support horizontal dragging or scrolling.',
    shown: (
      <Tabs
        label="Example"
        open="board"
        tabs={TABS.map((icon) => ({ id: icon, name: `A tab with ${icon}`, icon, href: HERE }))}
      />
    ),
  },
  {
    name: 'Stages',
    about:
      'Each stage’s underline reflects its workflow progress. Empty stages are dimmed and disabled. Viewer actions sit at the right end of the subtab row.',
    shown: (
      <div>
        <Tabs
          label="Stages"
          look="stages"
          open="build"
          tabs={[
            { id: 'details', name: 'Details', href: HERE },
            { id: 'sketch', name: 'Sketch', href: HERE, tone: { tone: 'green' }, title: 'Done' },
            { id: 'build', name: 'Build', href: HERE, tone: { tone: 'red' }, title: 'Needs changes' },
            { id: 'carve', name: 'Carve', tone: { weak: true }, title: 'Waiting' },
          ]}
        />
        <Tabs
          label="In this stage"
          open="main"
          tabs={[
            { id: 'main', name: 'Main', href: HERE },
            { id: 'validations', name: 'Validations', href: HERE },
          ]}
          end={<Button look="plain" label="Comments" icon="comment" onClick={() => {}} />}
        />
      </div>
    ),
  },
] satisfies Topic[];
