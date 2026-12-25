import { useState, type ReactNode } from 'react';
import { Absent } from './absent.tsx';
import { Icon } from './icon.tsx';
import type { IconName } from './icons.ts';

const places = {
  card: { box: 'aspect-card', picture: 'object-contain' },
  tile: { box: 'aspect-tile', picture: 'object-cover' },
  row: { box: 'size-full rounded-1', picture: 'object-cover' },
};

interface Props {
  /** The small picture. None until there is one, and then an icon stands there. */
  preview: string | null;
  /** The icon of what kind of file it is. */
  icon: IconName;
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
export function Thumb({ preview: address, icon, behind = '', absent, badge, place = 'card' }: Props) {
  const [broken, setBroken] = useState<string | null>(null);
  const preview = address === broken ? null : address;
  return (
    <span
      className={`relative flex items-center justify-center overflow-hidden bg-deep text-soft ${preview === null ? '' : behind} ${places[place].box}`}
    >
      <Inside
        place={place}
        preview={preview}
        icon={icon}
        {...(absent && { absent })}
        onBroken={() => setBroken(address)}
      />
      {badge !== undefined && place !== 'row' && !absent && (
        <span className="absolute right-2 bottom-2 rounded-1 bg-label px-1 text-1 text-over">{badge}</span>
      )}
    </span>
  );
}

interface InsideProps extends Pick<Props, 'preview' | 'icon' | 'absent'> {
  place: keyof typeof places;
  onBroken: () => void;
}

function Inside({ preview, icon, absent, place, onBroken }: InsideProps) {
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
      onError={onBroken}
      className={`absolute inset-0 size-full ${places[place].picture}`}
    />
  );
}
