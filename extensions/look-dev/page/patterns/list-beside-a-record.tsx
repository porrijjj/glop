import type { Part } from '#extensions/look-dev/page/part.tsx';
import { LIST } from '#extensions/look-dev/page/sample/tabs.ts';
import { WithRecord } from '#extensions/look-dev/page/sample/whole.tsx';

export default {
  name: 'List beside a record',
  about: 'Steps through records one by one, with the open record beside the list.',
  examples: [
    { name: 'Wide', size: 'wide', shows: <WithRecord name="Wide" start={LIST} /> },
    { name: 'Narrow', size: 'half', shows: <WithRecord name="Narrow list" start={LIST} /> },
  ],
  rules: [
    'Only the list shows a record beside it; every other view opens it in a popup.',
    'When narrow, it shows either the list or the open record.',
    'The resize edge between them can be dragged.',
  ],
} satisfies Part;
