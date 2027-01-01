import type { Part } from '#extensions/look-dev/page/part.tsx';
import { TABLE } from '#extensions/look-dev/page/sample/tabs.ts';
import { Whole } from '#extensions/look-dev/page/sample/whole.tsx';

export default {
  name: 'Table',
  about: 'Compares records by their properties.',
  examples: [{ name: 'Table', size: 'wide', shows: <Whole name="Table" start={TABLE} scrolls /> }],
  rules: [
    'One property per column and one row per record.',
    'A column appears only when at least one record has a value for it.',
    'The first column is the name and stays pinned while scrolling sideways.',
    'Clicking most column headings sorts the table.',
  ],
} satisfies Part;
