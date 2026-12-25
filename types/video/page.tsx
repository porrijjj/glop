/** Shows videos. */
import type { FileType } from '#page/pieces/file-type.ts';
import { Icon } from '#page/pieces/icon.tsx';
import { draw } from './page/draw.ts';
import { useFull } from './page/full.tsx';
import { Inline, Linked, Moving } from './page/small.tsx';

export default {
  badge: () => <Icon name="play" size={1} />,
  Linked,
  Alive: Moving,
  Inline,
  useFull,
  fullScreen: true,
  hint: 'Click or drag on the frame, or mark the time bar.',
  draw,
} satisfies FileType;
