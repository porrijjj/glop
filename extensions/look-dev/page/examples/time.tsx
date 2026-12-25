import { Time } from '#page/for-pieces.ts';
import { Named, type Topic } from '#extensions/look-dev/page/topic.tsx';

export default [
  {
    name: 'Dates and times',
    about: 'Point at one to see it in full. The year is there when it isn’t this one.',
    shown: (
      <Named
        rows={[
          ['A moment', <Time key="moment" at="2026-03-12T20:00:00Z" />],
          ['A day', <Time key="day" at="2026-03-12" />],
          ['Under the heading of its day', <Time key="clock" at="2026-03-12T20:00:00Z" how="clock" />],
          ['In another year', <Time key="year" at="2024-03-12" />],
        ]}
      />
    ),
  },
] satisfies Topic[];
