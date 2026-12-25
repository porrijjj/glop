import { useState, type ReactNode, type Ref } from 'react';
import { Absent } from './absent.tsx';
import { Icon } from './icon.tsx';
import type { IconName } from './icons.ts';
import { Loading } from './loading.tsx';

const places = {
  card: { box: 'aspect-card', picture: 'object-contain' },
  tile: { box: 'aspect-tile', picture: 'object-cover' },
  row: { box: 'size-full rounded-1', picture: 'object-cover' },
};

interface Props {
  /** The small picture. Without one, an icon stands there. */
  preview: string | null;
  /** The icon of what kind of file it is. */
  icon: IconName;
  /** There is no picture yet, but one is coming. */
  coming?: boolean;
  /** The class of what lies behind a picture that is see-through, such as `behind-model`. */
  behind?: string;
  /** Why it can't be shown, such as "Missing file", the name of what that is about, and whether it is broken. */
  absent?: { says: string; name?: string; bad?: boolean };
  /** In a corner, what moves or can be turned. */
  badge?: ReactNode;
  /** On a card, on a tile, or at the start of a row, where it fills its place and has no words. */
  place?: keyof typeof places;
  /** What stands in the place of a picture, such as a wave. */
  instead?: ReactNode;
  /** What stands over the picture while it comes alive. */
  children?: ReactNode;
  /** That can be seen now, so the picture under it goes. */
  alive?: boolean;
  /** The picture can't be read. */
  onBroken?: () => void;
  ref?: Ref<HTMLSpanElement>;
}

/** A file in small. */
export function Thumb({ behind = '', absent, badge, place = 'card', instead, children, ref, ...picture }: Props) {
  const { box } = places[place];
  return (
    <span
      ref={ref}
      className={`relative flex items-center justify-center overflow-hidden bg-deep text-soft ${absent ? '' : behind} ${box}`}
    >
      {absent ? <Gone {...absent} place={place} /> : (instead ?? <Picture {...picture} place={place} />)}
      {!absent && children}
      {badge !== undefined && place !== 'row' && !absent && <Badge>{badge}</Badge>}
    </span>
  );
}

/** A word or a sign in the corner of a file. */
export const Badge = ({ children }: { children: ReactNode }) => (
  <span className="pointer-events-none absolute right-2 bottom-2 z-beside rounded-1 bg-label px-1 text-1 text-over">
    {children}
  </span>
);

type Place = Required<Pick<Props, 'place'>>;

/** At the start of a row there is only room for its icon. */
const Gone = ({ place, ...absent }: Place & NonNullable<Props['absent']>) =>
  place === 'row' ? (
    <span title={absent.says} className={`flex icon-2 ${absent.bad === true ? 'text-red' : ''}`}>
      <Icon name={absent.bad === true ? 'failed' : 'file'} />
    </span>
  ) : (
    <Absent {...absent} />
  );

type PictureProps = Place & Pick<Props, 'preview' | 'icon' | 'coming' | 'alive' | 'onBroken'>;

/** The one before stays in sight until a new one is there. */
function Picture({ place, preview, icon, coming = false, alive = false, onBroken }: PictureProps) {
  const [isThere, setThere] = useState(false);
  const size = place === 'row' ? 2 : 3;
  if (preview === null && !coming)
    return (
      <span className={`flex ${size === 2 ? 'icon-2' : 'icon-3'}`}>
        <Icon name={icon} size={size} />
      </span>
    );
  return (
    <>
      {preview !== null && (
        <img
          ref={(image) => {
            if (image?.complete === true && image.naturalWidth > 0) setThere(true); // the browser still had it
          }}
          src={preview}
          alt=""
          loading="lazy"
          decoding="sync"
          onLoad={() => setThere(true)}
          onError={onBroken}
          className={`absolute inset-0 size-full ${places[place].picture} ${alive ? 'invisible' : ''}`}
        />
      )}
      <Loading loading={!isThere} icon={icon} size={size} small clear />
    </>
  );
}
