/** Shows 3D models. */
import { Icon, type FileType } from '#page/for-extensions.ts';
import { useFull } from './full.tsx';
import { draw } from './picture.ts';
import { Inline, Moving } from './small.tsx';
import { isHeavy } from './use-model.ts';

export default {
  badge: (file) => (
    <span className="model-badge">
      {file.moves === true && !isHeavy(file) && <Icon name="play" size={1} />}
      3D
    </span>
  ),
  behind: 'model-behind',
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
