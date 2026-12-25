import type { ReactNode } from 'react';
import { Absent } from './absent.tsx';
import { Icon } from './icon.tsx';

const places = {
  card: { box: 'aspect-card', picture: 'object-contain' },
  tile: { box: 'aspect-tile', picture: 'object-cover' },
  row: { box: 'size-full rounded-1', picture: 'object-cover' },
};

interface Props {
  /** The small picture. None until there is one, and then an icon stands there. */
  preview: string | null;
  /** The icon of what kind of file it is. */
  icon: string;
  /** The class of what lies behind a picture that is see-through, such as `behind-model`. */
  behind?: string;
  /** Why it can't be shown, such as "Missing file", and the name of what that is about. */
  absent?: { says: string; name?: string };
  /** In a corner, what moves or can be turned. */
  badge?: ReactNode;
  /** On a card, on a tile, or at the start of a row, where it fills its place and has no words. */
  place?: keyof typeof places;
}

/** A file in small. */
export function Thumb({ preview, icon, behind = '', absent, badge, place = 'card' }: Props) {
  return (
    <span
      className={`relative flex items-center justify-center overflow-hidden bg-deep text-soft ${preview === null ? '' : behind} ${places[place].box}`}
    >
      <Inside place={place} preview={preview} icon={icon} {...(absent && { absent })} />
      {badge !== undefined && place !== 'row' && !absent && (
        <span className="absolute right-2 bottom-2 rounded-1 bg-label px-1 text-1 text-over">{badge}</span>
      )}
    </span>
  );
}

function Inside({ preview, icon, absent, place = 'card' }: Omit<Props, 'badge' | 'behind'>) {
  const small = place === 'row';
  if (absent && !small) return <Absent {...absent} />;
  if (preview === null || absent)
    return (
      <span title={absent?.says} className={`flex ${small ? 'icon-2' : 'icon-3'}`}>
        <Icon name={absent ? 'file' : icon} size={small ? 2 : 3} />
      </span>
    );
  return (
    <img
      src={preview}
      alt=""
      loading="lazy"
      decoding="async"
      className={`absolute inset-0 size-full ${places[place].picture}`}
    />
  );
}
