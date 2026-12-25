/** In the place of a file that can only be seen on its own website: the icon and the name of that, over its picture there. */
import { useState } from 'react';
import type { Cover } from '#calls/shapes/files.ts';
import { Icon } from './icon.tsx';
import { Badge } from './thumb.tsx';

interface Props {
  file: Pick<Cover, 'link' | 'site' | 'blank'> & { preview: string | null };
  /** At the start of a row, where there is only room for the icon. */
  small?: boolean;
  /** Hears that its picture is gone, and so is what it shows. */
  onBroken?: () => void;
}

export function Website({ file: { link, site, preview, blank }, small = false, onBroken }: Props) {
  return (
    <span className="absolute inset-0">
      {preview !== null && (
        <img
          src={preview}
          alt=""
          loading="lazy"
          onLoad={({ currentTarget }) => currentTarget.naturalWidth === blank && onBroken?.()}
          onError={onBroken}
          className="absolute inset-0 size-full object-cover"
        />
      )}
      <span
        className={`absolute inset-0 flex flex-col items-center justify-center gap-2 text-1 ${small ? '' : 'p-3'} ${preview === null ? '' : 'bg-label text-over'}`}
      >
        {link !== undefined && <SiteIcon key={link} link={link} small={small} />}
        {!small && <span className="max-w-full cut-short">{site}</span>}
      </span>
      {!small && (
        <Badge>
          <Icon name="open" size={1} label="Opens in a new tab" />
        </Badge>
      )}
    </span>
  );
}

/** Many websites have none there or refuse it, so they are not asked again. */
const without = new Set<string>();

/** It comes from the website itself and from nowhere else. Such an icon can be black or white, so each has the same light plate. */
function SiteIcon({ link, small }: { link: string; small: boolean }) {
  const { host } = new URL(link);
  const [state, set] = useState<'coming' | 'there' | 'none'>(without.has(host) ? 'none' : 'coming');
  const plate = small ? 'icon-3 sign rounded-1' : 'h-control-3 w-control-3 rounded-3';
  return (
    <span className={`grid flex-none place-items-center ${plate} ${state === 'there' ? 'bg-over' : ''}`}>
      {state === 'none' ? (
        <Icon name="globe" size={small ? 2 : 4} className="grid" />
      ) : (
        <img
          src={`https://${host}/favicon.ico`}
          alt=""
          loading="lazy"
          onLoad={() => set('there')}
          onError={() => {
            if (navigator.onLine) without.add(host);
            set('none');
          }}
          className={`sign ${small ? 'icon-2' : 'icon-4'} object-contain ${state === 'there' ? '' : 'opacity-none'}`}
        />
      )}
    </span>
  );
}
