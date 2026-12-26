import { EventLine } from '#page/for-pieces.ts';
import type { Topic } from '#extensions/look-dev/page/topic.tsx';

export default [
  {
    name: 'The end of an event',
    about:
      'Its time, how somebody sent it, and a small button with everything else that is known. What nobody knows isn’t there.',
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
