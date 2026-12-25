import type { Path } from '#calls/shapes/ids.ts';
import { toAddress, usePlace, withLink } from '#page/data/address.ts';

/** Where a file opens over the page. */
export function useFileLinks() {
  const here = usePlace();
  return (path: Path) => toAddress(withLink(here, { kind: 'file', path }));
}
