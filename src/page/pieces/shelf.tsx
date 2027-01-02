/** Files side by side, each small with its name. */
import type { ReactNode } from 'react';
import { Icon } from './icon.tsx';
import { wholeLink } from './whole-link.ts';

export const Tiles = ({ children }: { children: ReactNode }) => <div className="tiles">{children}</div>;

interface Props {
  name: string;
  /** What it says after its name, such as its website, or its type when it is called by its title. */
  about?: string | undefined;
  /** Where it opens. Left out when there is nothing to open. */
  href?: string;
  /** It opens on another website, and this says how, such as "Open link". */
  away?: string;
  /** How many open comments there are about it. */
  comments?: number;
  /** What stands over it at the top right, such as what takes it away. Its name is then one line. */
  corner?: ReactNode;
  /** The small picture. */
  children: ReactNode;
}

const out = { target: '_blank', rel: 'noreferrer' };

export const Tile = ({ name, about, href, away, comments = 0, corner, children }: Props) => (
  <figure className="relative isolate text-1 wrap-anywhere text-soft">
    <div className="overflow-hidden rounded-2 border border-line">{children}</div>
    {corner !== undefined && <span className="absolute top-1 right-1 z-above flex">{corner}</span>}
    <figcaption {...(corner === undefined ? { className: 'mt-1' } : { className: 'mt-1 cut-short', title: name })}>
      {href === undefined ? (
        name
      ) : (
        <a {...wholeLink} href={href} title={away} {...(away !== undefined && out)} className="covers rounded-2">
          {name}
        </a>
      )}
      {about !== undefined && ` · ${about}`}
      {comments > 0 && (
        <span className="ml-2 inline-flex items-baseline gap-1">
          <Icon name="comment" size={1} label={`${comments} open ${comments === 1 ? 'comment' : 'comments'}`} />
          {comments}
        </span>
      )}
    </figcaption>
  </figure>
);

interface PlainProps {
  /** One without an address can't be opened. `isGone` is for one whose name says that it isn't there. */
  files: readonly { id: string; name: string; href?: string; size?: string; isGone?: boolean }[];
}

const PLAIN =
  'inline-flex min-h-control-2 max-w-full items-center gap-2 rounded-2 border border-transparent px-2 py-1 text-2';

/** Those of a type nobody can show, as a list of their names. */
export const PlainFiles = ({ files }: PlainProps) => (
  <ul className="-ml-2 flex flex-wrap gap-x-2 gap-y-1">
    {files.map(({ id, name, href, size, isGone = false }) => {
      const Box = href === undefined ? 'span' : 'a';
      return (
        <li key={id}>
          {isGone ? (
            <span className={`${PLAIN} text-soft`}>{name}</span>
          ) : (
            <Box
              {...(href !== undefined && { href })}
              className={`${PLAIN} font-2 ${href === undefined ? '' : 'hover:lit'}`}
            >
              <Icon name="file" />
              <span>{name}</span>
              {size !== undefined && <span className="text-soft">{size}</span>}
            </Box>
          )}
        </li>
      );
    })}
  </ul>
);
