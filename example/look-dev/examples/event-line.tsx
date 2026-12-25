import { EventLine } from '#page/pieces/event-line.tsx';
import type { Topic } from '#example/look-dev/topic.tsx';

export default [
  {
    name: 'The end of an event',
    about:
      'Its time, how somebody sent it, and a small button with everything else that is known. What nobody knows isn’t there.',
    shown: (
      <div className="grid gap-2 text-2">
        <EventLine at="2026-03-16T15:00:00Z" />
        <EventLine
          facts={[{ id: 'says', value: 'Handed in for review' }]}
          at="2026-03-16T15:00:00Z"
          note="Sent by Workbench 4"
          info={[{ id: 'app', name: 'App', value: 'Workbench 4' }]}
        />
      </div>
    ),
  },
] satisfies Topic[];
