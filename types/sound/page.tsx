/** Shows and plays sounds. */
import type { FileType } from '#page/pieces/file-type.ts';
import { useFull } from './page/full.tsx';
import { Inline, Row, Small } from './page/small.tsx';

export default {
  Small,
  Row,
  Inline,
  useFull,
  popup: 'low',
  hint: 'Click a moment or drag across a range.',
} satisfies FileType;
