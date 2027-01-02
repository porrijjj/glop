import { createContext } from 'react';
import { placeOver, type LinkInProject } from '#page/data/address.ts';
import { useLost } from '#page/data/connection.ts';
import { useRecord } from '#page/data/record.ts';
import { useShown } from '#page/views/record.tsx';
import { LARGE, useFileSize } from './popup-size-of-file.ts';
import { hasTabs } from './record-tabs.ts';

/** Until its size is known, it is as wide as the one before and as high as most. The first one is only there once that takes long. */
export function sizeSoFar({ kind }: LinkInProject, before: string | null, isSlow: boolean): string {
  if (before !== null) return `${before} popup-coming`;
  if (!isSlow) return 'popup opacity-none';
  return kind === 'file' ? LARGE : 'popup popup-coming';
}

/** Told by what is as high as all it holds, once that is there. */
export const HereContext = createContext<(() => void) | null>(null);

/**
 * How large the popup is for what it shows. A part and a record with tabs have all the room there is, and what is only
 * something to read is as wide as a text. What runs has the whole window. Null until that is known, unless Glopper isn't running. `here` is the place of what
 * last said it is there.
 */
export function useSize(link: LinkInProject, here: string | undefined): string | null {
  const record = useRecordSize(link.kind === 'record' ? link : undefined, here);
  const file = useFileSize(link.kind === 'file' ? link : undefined);
  if (link.kind === 'part') return LARGE;
  if (link.kind === 'run') return 'popup-full';
  return link.kind === 'file' ? file : record;
}

function useRecordSize(link: Extract<LinkInProject, { kind: 'record' }> | undefined, here: string | undefined) {
  const { data, error, isPlaceholderData: isOther } = useRecord(link?.record);
  const shownWith = useShown();
  const lost = useLost();
  if (error || ((!data || isOther) && lost)) return 'popup';
  if (!data || isOther) return null;
  const shown = shownWith(data.names);
  if (data.workflow || hasTabs(shown, data)) return LARGE;
  if (link && here !== placeOver(link) && !lost) return null;
  return shown.byId.typeOf(data.row)?.document === true ? 'popup-text' : 'popup';
}
