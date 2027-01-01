import { Notice, Problems } from '#page/for-pieces.ts';
import type { Part } from '#extensions/look-dev/page/part.tsx';

export default {
  name: 'Notice',
  about: 'Shows a message about the content directly above or below it.',
  examples: [
    { name: 'Info', size: 'half', shows: <Notice tone="plain">No open comments on this step.</Notice> },
    { name: 'Success', size: 'half', shows: <Notice tone="green">All extensions are up to date.</Notice> },
    {
      name: 'Warning',
      size: 'half',
      shows: <Notice tone="amber">Files changed after this report. Review again.</Notice>,
    },
    { name: 'Error', size: 'half', shows: <Notice tone="red">Could not load the lantern.</Notice> },
    {
      name: 'Several errors',
      size: 'half',
      shows: <Problems problems={['Could not read reviews.json.', 'The stage “colour” is not known.']} />,
    },
  ],
  rules: [
    'Stands beside what it is about, never at the top of the page.',
    'Say what happened and what to do next.',
    'Gray for info, green for success, amber for a warning, and red for an error.',
  ],
} satisfies Part;
