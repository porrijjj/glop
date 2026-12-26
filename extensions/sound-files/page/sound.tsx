/** Shows and plays sounds. */
import type { FileType } from '#page/for-extensions.ts';
import { useFull } from './full.tsx';
import { Inline, Row, Small } from './small.tsx';

export default {
  Small,
  Row,
  Inline,
  useFull,
  popup: 'low',
  hint: 'Click a point or drag to select a range.',
} satisfies FileType;
