/** In the place of a page that opens on its own website: all of the picture that has for it, or else its icon. The round button opens it. */
import { useRef, useState } from 'react';
import { Icon } from './icon.tsx';
import type { IconName } from './icons.ts';
import { useLook } from './looks.ts';
import { useNear } from './near.ts';
import { PlayButton } from './play-button.tsx';
import { Badge, smallPlaces } from './thumb.tsx';

interface Props {
  file: {
    /** The address of the page. */
    path: string;
    name: string;
    site?: string;
    preview: string | null;
    icon?: string;
    /** Nobody has looked yet what the website has for it. */
    unseen?: boolean;
  };
  /** Where it stands in small. In a row there is only room for the picture. Without this it fills the viewer. */
  place?: keyof typeof smallPlaces;
}

export function Website({ file, place }: Props) {
  const { path, name, site, preview, icon, unseen = false } = file;
  const box = useRef<HTMLSpanElement>(null);
  const near = useNear(box);
  useLook(near && unseen ? path : undefined);
  const isNameless = place === undefined || smallPlaces[place].isNameless;
  return (
    <span ref={box} className="absolute inset-0">
      <PagePicture file={{ preview, icon }} otherwise="globe" place={place} says={isNameless ? site : undefined} />
      <PlayButton does="open" name={name} href={path} place={place === 'row' ? 'row' : 'corner'} />
    </span>
  );
}

interface PictureProps {
  file: { preview: string | null; icon?: string | undefined };
  /** What stands there without a picture or an icon. */
  otherwise: IconName;
  place?: Props['place'];
  /** A few words with it, where nothing beside it says them. */
  says?: string | undefined;
}

/** What a page has for whoever shows it in small: its picture, or else its icon. In a row there is only room for the first. */
export function PagePicture({ file: { preview, icon }, otherwise, place, says }: PictureProps) {
  const [gone, setGone] = useState<string | null>(null);
  if (preview !== null && preview !== gone)
    return (
      <>
        <img
          src={preview}
          alt=""
          loading="lazy"
          decoding="sync"
          onError={() => setGone(preview)}
          className="absolute inset-0 size-full object-contain"
        />
        {says !== undefined && <Badge>{says}</Badge>}
      </>
    );
  return (
    place !== 'row' && (
      <span className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-3 text-1">
        <PageIcon key={icon} icon={icon} otherwise={otherwise} />
        {says !== undefined && <span className="max-w-full cut-short">{says}</span>}
      </span>
    )
  );
}

/** Such an icon can be black or white, so each has the same light plate. */
function PageIcon({ icon, otherwise }: { icon: string | undefined; otherwise: IconName }) {
  const [isThere, setThere] = useState(icon !== undefined);
  return (
    <span className={`grid h-control-3 w-control-3 flex-none place-items-center rounded-3 ${isThere ? 'bg-over' : ''}`}>
      {isThere ? (
        <img
          src={icon}
          alt=""
          loading="lazy"
          decoding="sync"
          onError={() => setThere(false)}
          className="sign icon-4 object-contain"
        />
      ) : (
        <Icon name={otherwise} size={4} className="grid" />
      )}
    </span>
  );
}
