/** In the place of a page that opens on its own website: the picture that has for it, or else the icon and the name of the website. */
import { useRef, useState } from 'react';
import { Icon } from './icon.tsx';
import { useLook } from './looks.ts';
import { useNear } from './near.ts';
import { Badge } from './thumb.tsx';

interface Props {
  file: {
    /** The address of the page. */
    path: string;
    site?: string;
    preview: string | null;
    icon?: string;
    /** Nobody has looked yet what the website has for it. */
    unseen?: boolean;
  };
  /** At the start of a row, where there is only room for the picture or the icon. */
  small?: boolean;
  /** All of its picture shows. */
  whole?: boolean;
}

export function Website({ file, small = false, whole = false }: Props) {
  const { path, site, preview, icon, unseen = false } = file;
  const box = useRef<HTMLSpanElement>(null);
  const near = useNear(box);
  useLook(near && unseen ? path : undefined);
  const [gone, setGone] = useState<string | null>(null);
  const hasPicture = preview !== null && preview !== gone;
  return (
    <span ref={box} className="absolute inset-0">
      {hasPicture ? (
        <img
          src={preview}
          alt=""
          loading="lazy"
          decoding="sync"
          onError={() => setGone(preview)}
          className={`absolute inset-0 size-full ${whole ? 'object-contain' : 'object-cover'}`}
        />
      ) : (
        <span
          className={`absolute inset-0 flex flex-col items-center justify-center gap-2 text-1 ${small ? '' : 'p-3'}`}
        >
          <SiteIcon key={icon} icon={icon} small={small} />
          {!small && <span className="max-w-full cut-short">{site}</span>}
        </span>
      )}
      {!small && (
        <Badge>
          <span className="flex items-center gap-1">
            {hasPicture && site}
            <Icon name="open" size={1} label="Opens in a new tab" />
          </span>
        </Badge>
      )}
    </span>
  );
}

/** Such an icon can be black or white, so each has the same light plate. */
function SiteIcon({ icon, small }: { icon: string | undefined; small: boolean }) {
  const [isThere, setThere] = useState(icon !== undefined);
  const plate = small ? 'icon-3 sign rounded-1' : 'h-control-3 w-control-3 rounded-3';
  return (
    <span className={`grid flex-none place-items-center ${plate} ${isThere ? 'bg-over' : ''}`}>
      {isThere ? (
        <img
          src={icon}
          alt=""
          loading="lazy"
          decoding="sync"
          onError={() => setThere(false)}
          className={`sign ${small ? 'icon-2' : 'icon-4'} object-contain`}
        />
      ) : (
        <Icon name="globe" size={small ? 2 : 4} className="grid" />
      )}
    </span>
  );
}
