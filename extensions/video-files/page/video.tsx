/** Shows videos. */
import { Icon, type FileType } from '#page/for-extensions.ts';
import { draw } from './draw.ts';
import { useFull } from './full.tsx';
import { Inline, Linked, Moving } from './small.tsx';

export default {
  badge: () => <Icon name="play" size={1} />,
  Linked,
  Alive: Moving,
  Inline,
  useFull,
  fullScreen: true,
  hint: 'Click or drag on the frame, or select a point on the time bar.',
  draw,
} satisfies FileType;
