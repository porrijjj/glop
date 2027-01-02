/** The round button that plays, starts or opens something, wherever it stands. Its icon says which. */
import { Icon } from './icon.tsx';
import type { IconName } from './icons.ts';

const SOLID = '*:fill-current';
const kinds = {
  play: { says: 'Play', icon: 'play', look: SOLID },
  pause: { says: 'Pause', icon: 'pause', look: SOLID },
  stop: { says: 'Stop', icon: 'stop', look: SOLID },
  /** Something that runs. */
  start: { says: 'Start', icon: 'rocket', look: '' },
  /** Something on another website, which opens beside Glopper. */
  open: { says: 'Open link', icon: 'open', look: '' },
} satisfies Record<string, { says: string; icon: IconName; look: string }>;

interface Stands {
  /** What it is about, where several stand together. */
  name?: string;
  /**
   * Where it stands on a file in small, which has to be in a box with a position. In the corner it is for a card, a tile and a
   * text. In a row all of the picture can be pressed, with a small one in its middle. Without this it is one of several buttons.
   */
  place?: 'corner' | 'row';
}
/** What it does now. A small one stops and starts over, and any other goes on where it was. */
type Does = { does: Exclude<keyof typeof kinds, 'open'>; press: () => void } | { does: 'open'; href: string };

export function PlayButton({ name, place, ...what }: Stands & Does) {
  const { says, icon, look } = kinds[what.does];
  const isRow = place === 'row';
  const same = {
    title: says,
    'aria-label': name === undefined ? says : `${says} ${name}`,
    className: isRow ? 'play-fills' : 'play-button',
  };
  const drawn = isRow ? (
    <span className="play-disc h-icon-3 w-icon-3">
      <Icon name={icon} size={1} className={look} />
    </span>
  ) : (
    <Icon name={icon} className={look} />
  );
  const button =
    what.does === 'open' ? (
      <a {...same} href={what.href} target="_blank" rel="noreferrer">
        {drawn}
      </a>
    ) : (
      <button {...same} type="button" onClick={what.press}>
        {drawn}
      </button>
    );
  return place === 'corner' ? <span className="absolute bottom-2 left-2 z-beside">{button}</span> : button;
}
