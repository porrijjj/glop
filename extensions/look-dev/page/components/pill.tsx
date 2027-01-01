import { Pill } from '#page/for-pieces.ts';
import type { Part } from '#extensions/look-dev/page/part.tsx';
import { GROUPS } from '#extensions/look-dev/page/sample/looks.ts';

export default {
  name: 'Pill',
  about: 'A short label from a fixed list.',
  examples: [
    { name: 'Asset type', shows: <Pill name="Still prop" group={GROUPS.type} /> },
    { name: 'Stage', shows: <Pill name="Build" group={GROUPS.stage} /> },
    { name: 'Priority', shows: <Pill name="High" group={GROUPS.priority} /> },
    { name: 'Location', shows: <Pill name="Pier" group={GROUPS.place} /> },
    { name: 'Tag', shows: <Pill name="Metal" group={GROUPS.tags} /> },
  ],
  rules: [
    'All pills of one property share one color and one icon. Tags are gray.',
    'No two properties that can appear on the same card share an icon.',
    'Counts, dates, names, and free text use plain text.',
  ],
} satisfies Part;
