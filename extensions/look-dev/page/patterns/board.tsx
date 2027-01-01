import type { Part } from '#extensions/look-dev/page/part.tsx';
import { BOARD } from '#extensions/look-dev/page/sample/tabs.ts';
import { Whole } from '#extensions/look-dev/page/sample/whole.tsx';

export default {
  name: 'Board',
  about: 'Shows records in a column for each value, such as each status.',
  examples: [
    { name: 'By status, with an empty column', size: 'wide', shows: <Whole name="By status" start={BOARD} /> },
  ],
  rules: [
    'A column can stay visible when empty, such as Done.',
    'Columns do not collapse, and a board is always grouped by a property.',
  ],
} satisfies Part;
