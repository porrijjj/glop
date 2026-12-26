import { EventLine } from '#page/for-pieces.ts';
import type { Topic } from '#extensions/look-dev/page/topic.tsx';

export default [
  {
    name: 'Event metadata',
    about: 'Shows the timestamp, event note, and an info button for extra event details. Empty fields are omitted.',
    shown: (
      <div className="stack tight small">
        <EventLine at="2026-03-16T15:00:00Z" />
        <EventLine
          facts={[{ id: 'says', value: 'Handed in for review' }]}
          at="2026-03-16T15:00:00Z"
          note="Sent by Workbench 4"
          info={[{ id: 'agent-harness', name: 'Agent harness', value: 'Workbench 4' }]}
        />
      </div>
    ),
  },
] satisfies Topic[];
