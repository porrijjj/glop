import type { File } from '#calls/shapes/files.ts';
import { useElsewhere } from '#page/pieces/elsewhere.ts';
import type { Path } from '#calls/shapes/ids.ts';
import { toAddress, usePlace, withLink } from '#page/data/address.ts';

/** Where a file opens over the page. */
export function useFileLinks() {
  const here = usePlace();
  return (path: Path) => toAddress(withLink(here, { kind: 'file', path }));
}

/** Where a file opens: on its own website when it can only be seen there, or else in the viewer. */
export function useFilePlaces(): (file: Pick<File, 'path' | 'link' | 'url'>) => { href: string; isAway: boolean } {
  const linkTo = useFileLinks();
  const isElsewhere = useElsewhere();
  return (file) =>
    isElsewhere(file) && file.link !== undefined
      ? { href: file.link, isAway: true }
      : { href: linkTo(file.path), isAway: false };
}
