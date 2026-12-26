import { Time } from '#page/for-pieces.ts';
import { Named, type Topic } from '#extensions/look-dev/page/topic.tsx';

export default [
  {
    name: 'Dates and times',
    about: 'Hover to see the full timestamp. Shows the year only when it differs from the current year.',
    shown: (
      <Named
        rows={[
          ['Timestamp', <Time key="moment" at="2026-03-12T20:00:00Z" />],
          ['Date', <Time key="day" at="2026-03-12" />],
          ['Time only (under a date heading)', <Time key="clock" at="2026-03-12T20:00:00Z" how="clock" />],
          ['Different year', <Time key="year" at="2024-03-12" />],
        ]}
      />
    ),
  },
] satisfies Topic[];
