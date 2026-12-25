import type { Link } from '#page/data/address.ts';
import { useRecord } from '#page/data/record.ts';
import { useSetupById } from '#page/views/named.ts';

/**
 * How large the popup is for what it shows: a file, a part and an asset have all the room there is, and what is only something to
 * read is as wide as a text. Nothing until that is known, so it opens with the size it keeps.
 */
export function useSize(link: Link | undefined) {
  const { data, error } = useRecord(link?.kind === 'record' ? link.record : undefined);
  const { typeOf } = useSetupById();
  if (link?.kind === 'file' || link?.kind === 'part') return 'popup-large';
  if (error) return 'popup';
  if (!data) return 'popup opacity-none';
  if (data.asset) return 'popup-large';
  return typeOf(data.row)?.document === true ? 'popup-text' : 'popup';
}
