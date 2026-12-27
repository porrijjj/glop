import { useState, type ReactNode, type Ref } from 'react';
import { Absent } from './absent.tsx';
import { Icon } from './icon.tsx';
import type { IconName } from './icons.ts';
import { Loading } from './loading.tsx';
import { wholeLink } from './whole-link.ts';

/** Where a file stands in small, and all that is different there. */
interface SmallPlace {
  readonly box: string;
  /** How its picture fills the place, and so does whatever stands there instead of one. */
  readonly picture: string;
  readonly inside: string;
  readonly icon: 2 | 3;
  /** Whether there is room for words, and for a badge in the corner. */
  readonly hasRoom: boolean;
  /** Whether nothing beside it says its name. */
  readonly isNameless: boolean;
}

const COVERS = { picture: 'object-cover', inside: '*:object-cover' } as const;

export const smallPlaces = {
  card: {
    box: 'aspect-card',
    picture: 'object-contain',
    inside: '*:object-contain',
    icon: 3,
    hasRoom: true,
    isNameless: true,
  },
  tile: { box: 'aspect-tile', ...COVERS, icon: 3, hasRoom: true, isNameless: false },
  /** At the start of a row. */
  row: { box: 'size-full rounded-1', ...COVERS, icon: 2, hasRoom: false, isNameless: false },
} satisfies Record<string, SmallPlace>;

interface Props {
  /** The small picture. Without one, an icon stands there. */
  preview: string | null;
  /** The icon of what kind of file it is. */
  icon: IconName;
  /** There is no picture yet, but one is coming. */
  coming?: boolean;
  /** The class of what lies behind a picture that is see-through. */
  behind?: string;
  /** Why it can't be shown, such as "Missing file", the name of what that is about, and whether it is broken. */
  absent?: { says: string; name?: string; bad?: boolean };
  /** In a corner, what moves or can be turned. */
  badge?: ReactNode;
  /** On a card, on a tile, or at the start of a row, where it fills its place and has no words. */
  place?: keyof typeof smallPlaces;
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
  const { box, hasRoom } = smallPlaces[place];
  return (
    <span
      ref={ref}
      className={`relative flex items-center justify-center overflow-hidden bg-deep text-soft ${absent ? '' : behind} ${box}`}
    >
      {absent ? <Gone {...absent} place={place} /> : (instead ?? <Picture {...picture} place={place} />)}
      {!absent && children}
      {badge !== undefined && hasRoom && !absent && <Badge>{badge}</Badge>}
    </span>
  );
}

interface OverProps extends Required<Pick<Props, 'place'>> {
  href: string;
  says: string;
  children: ReactNode;
}

/** What stands over the picture while it comes alive. It lies over the link of the card or the tile, so it brings that along. */
export const Over = ({ href, says, place, children }: OverProps) => (
  <a
    {...wholeLink}
    href={href}
    tabIndex={-1}
    aria-label={says}
    className={`absolute inset-0 z-beside ${smallPlaces[place].inside}`}
  >
    {children}
  </a>
);

/** A word or a sign in the corner of a file. */
export const Badge = ({ children }: { children: ReactNode }) => (
  <span className="pointer-events-none absolute right-2 bottom-2 z-beside rounded-1 bg-label px-1 text-1 text-over">
    {children}
  </span>
);

type Place = Required<Pick<Props, 'place'>>;

/** Without room for words, only its icon. */
const Gone = ({ place, ...absent }: Place & NonNullable<Props['absent']>) =>
  smallPlaces[place].hasRoom ? (
    <Absent {...absent} />
  ) : (
    <span title={absent.says} className={`flex icon-2 ${absent.bad === true ? 'text-red' : ''}`}>
      <Icon name={absent.bad === true ? 'failed' : 'file'} />
    </span>
  );

type PictureProps = Place & Pick<Props, 'preview' | 'icon' | 'coming' | 'alive' | 'onBroken'>;

/** The one before stays in sight until a new one is there. */
function Picture({ place, preview, icon, coming = false, alive = false, onBroken }: PictureProps) {
  const [isThere, setThere] = useState(false);
  const { icon: size, picture } = smallPlaces[place];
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
          className={`absolute inset-0 size-full ${picture} ${alive ? 'invisible' : ''}`}
        />
      )}
      <Loading loading={!isThere} icon={icon} size={size} small clear />
    </>
  );
}
