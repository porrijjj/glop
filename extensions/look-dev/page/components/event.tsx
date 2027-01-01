import { InSectionContext, Timeline } from '#page/for-pieces.ts';
import type { Part } from '#extensions/look-dev/page/part.tsx';
import { HARBOR_LOG, logFor } from '#extensions/look-dev/page/sample/events.ts';
import { recordOf } from '#extensions/look-dev/page/sample/records.ts';

export default {
  name: 'Event',
  about: 'Shows what happened, who did it, and when.',
  examples: [
    {
      name: 'On one record',
      size: 'wide',
      shows: (
        <InSectionContext value>
          <Timeline list={logFor(recordOf('lantern'))} place="look-dev/one-record" ofOne />
        </InSectionContext>
      ),
    },
    {
      name: 'Across records',
      size: 'wide',
      shows: (
        <InSectionContext value>
          <Timeline list={HARBOR_LOG} place="look-dev/records" />
        </InSectionContext>
      ),
    },
  ],
  rules: [
    'Newest first, under a heading for each day.',
    'One quiet line; only a comment or a review starts with who wrote it.',
    'The dot uses the status color from that time.',
    'Extra details sit behind Event info.',
  ],
} satisfies Part;
