/** The round button that plays something, wherever it stands. */
import { Icon } from './icon.tsx';

const says = { play: 'Play', pause: 'Pause', stop: 'Stop' };

interface Props {
  /** What it does now. A small one stops and starts over, and any other goes on where it was. */
  does: keyof typeof says;
  /** What it plays, where several stand together. */
  name?: string;
  press: () => void;
  /** All of the place it stands in can be pressed, such as the picture at the start of a row. */
  fills?: boolean;
}

export function PlayButton({ does, name, press, fills = false }: Props) {
  return (
    <button
      type="button"
      title={says[does]}
      aria-label={name === undefined ? says[does] : `${says[does]} ${name}`}
      onClick={press}
      className={fills ? 'play-fills' : 'play-button'}
    >
      {fills ? (
        <span className="play-disc h-icon-3 w-icon-3">
          <Icon name={does} size={1} />
        </span>
      ) : (
        <Icon name={does} />
      )}
    </button>
  );
}
