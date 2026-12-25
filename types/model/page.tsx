/** Shows 3D models. */
import type { FileType } from '#page/pieces/file-type.ts';
import { Icon } from '#page/pieces/icon.tsx';
import { useFull } from './page/full.tsx';
import { draw } from './page/picture.ts';
import { Inline, Moving } from './page/small.tsx';
import { isHeavy } from './page/use-model.ts';

export default {
  badge: (file) => (
    <span className="flex items-center gap-1">
      {file.moves === true && !isHeavy(file) && <Icon name="play" size={1} />}
      3D
    </span>
  ),
  behind: 'behind-model',
  Alive: (props) => (isHeavy(props.file) ? null : <Moving {...props} />),
  Inline,
  useFull,
  compares: true,
  fullScreen: true,
  hint: 'Click a point on the surface. Dragging still rotates the model.',
  missed: 'Missed the model. Click on its surface.',
  repeats: true,
  draw,
} satisfies FileType;
