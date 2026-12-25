import { Foot } from '#page/for-pieces.ts';
import type { Topic } from '#extensions/look-dev/page/topic.tsx';
import { GROUPS } from './pill.tsx';

export default [
  {
    name: 'Card footer',
    about:
      'Bottom of a card: status and the stage it is about on top, pills in the middle when there are any, then plain text for counts and dates.',
    shown: (
      <>
        <Foot
          status={{ name: 'In review', tone: 'blue', hollow: true }}
          about="Build"
          facts={[{ id: 'comments', name: 'Comments', value: 3 }]}
          at="2026-03-12T20:00:00Z"
        />
        <Foot
          status={{ name: 'To do' }}
          pills={[{ name: 'High', group: GROUPS.priority }]}
          facts={[{ id: 'due', name: 'Due', value: 'Mar 15' }]}
        />
      </>
    ),
  },
] satisfies Topic[];
