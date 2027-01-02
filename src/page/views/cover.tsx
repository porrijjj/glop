/** A file in small, wherever one is shown: on a card, on a tile and at the start of a row. */
import { PlayButton } from '#page/pieces/play-button.tsx';
import { useProgramStart } from '#page/pieces/program-start.ts';
import { type Props, SeenCover } from './seen-cover.tsx';

/** With a program that can be started, that is the only thing to press on it, also on a sound. */
export function Cover(props: Props) {
  const { file, place } = props;
  const press = useProgramStart()(file);
  if (!press) return <SeenCover {...props} />;
  const isRow = place === 'row';
  return (
    <span className={`relative block ${isRow ? 'size-full' : ''}`}>
      <span inert className="contents">
        <SeenCover {...props} />
      </span>
      <PlayButton does="start" name={file.name} press={press} place={isRow ? 'row' : 'corner'} />
    </span>
  );
}
