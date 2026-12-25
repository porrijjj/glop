/** The round button that plays something, wherever it stands. */
import { Icon } from './icon.tsx';

const says = { play: 'Play', pause: 'Pause', stop: 'Stop' };

interface Props {
  /** What it does now. A small one stops and starts over, and any other goes on where it was. */
  does: keyof typeof says;
  /** What it plays, where several stand together. */
  name?: string;
  press: () => void;
}

export function PlayButton({ does, name, press }: Props) {
  return (
    <button
      type="button"
      title={says[does]}
      aria-label={name === undefined ? says[does] : `${says[does]} ${name}`}
      onClick={press}
      className="play-button"
    >
      <Icon name={does} />
    </button>
  );
}
