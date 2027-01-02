/** The round button that plays or starts something, wherever it stands. */
import { Icon } from './icon.tsx';

const says = { play: 'Play', pause: 'Pause', stop: 'Stop' };

interface Props {
  /** What it does now. A small one stops and starts over, and any other goes on where it was. */
  does: keyof typeof says;
  /** What it plays, where several stand together. */
  name?: string;
  press: () => void;
  /**
   * Where it stands on a file in small, which has to be in a box with a position. In the corner it is for a card, a tile and a
   * text. In a row all of the picture can be pressed, with a small one in its middle. Without this it is one of several buttons.
   */
  place?: 'corner' | 'row';
}

export function PlayButton({ does, name, press, place }: Props) {
  const button = (
    <button
      type="button"
      title={says[does]}
      aria-label={name === undefined ? says[does] : `${says[does]} ${name}`}
      onClick={press}
      className={place === 'row' ? 'play-fills' : 'play-button'}
    >
      {place === 'row' ? (
        <span className="play-disc h-icon-3 w-icon-3">
          <Icon name={does} size={1} />
        </span>
      ) : (
        <Icon name={does} />
      )}
    </button>
  );
  return place === 'corner' ? <span className="absolute bottom-2 left-2 z-beside">{button}</span> : button;
}
