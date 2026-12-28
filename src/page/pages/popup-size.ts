import { createContext } from 'react';
import { placeOver, type Link } from '#page/data/address.ts';
import { useLost } from '#page/data/connection.ts';
import { useFile } from '#page/data/file.ts';
import { memory, useMemory } from '#page/data/memory.ts';
import { useRecord } from '#page/data/record.ts';
import type { FileType } from '#page/pieces/file-type.ts';
import { useLook } from '#page/viewer/types.ts';
import { useShown } from '#page/views/record.tsx';
import { hasTabs } from './record-tabs.ts';

type FileLink = Extract<Link, { kind: 'file' }>;

/** All the room there is, for whatever is something to look at. */
const LARGE = 'popup-large';
const sizes: Readonly<Record<NonNullable<FileType['popup']>, string>> = { text: 'popup-column', low: 'popup-low' };

/** Until its size is known, it is as wide as the one before and as high as most. The first one is only there once that takes long. */
export function sizeSoFar({ kind }: Link, before: string | null, isSlow: boolean): string {
  if (before !== null) return `${before} popup-coming`;
  if (!isSlow) return 'popup opacity-none';
  return kind === 'file' ? LARGE : 'popup popup-coming';
}

/** Told by what is as high as all it holds, once that is there. */
export const HereContext = createContext<(() => void) | null>(null);

/**
 * How large the popup is for what it shows. A part, an asset and any other record with tabs have all the room there is, and what is only
 * something to read is as wide as a text. Null until that is known, unless Glopper isn't running. `here` is the place of what
 * last said it is there.
 */
export function useSize(link: Link, here: string | undefined): string | null {
  const record = useRecordSize(link.kind === 'record' ? link : undefined, here);
  const file = useFileSize(link.kind === 'file' ? link : undefined);
  if (link.kind === 'part') return LARGE;
  if (link.kind === 'settings') return sizes.text;
  return link.kind === 'file' ? file : record;
}

function useRecordSize(link: Extract<Link, { kind: 'record' }> | undefined, here: string | undefined) {
  const { data, error, isPlaceholderData: isOther } = useRecord(link?.record);
  const shownWith = useShown();
  const lost = useLost();
  if (error || ((!data || isOther) && lost)) return 'popup';
  if (!data || isOther) return null;
  const shown = shownWith(data.names);
  if (data.asset || hasTabs(shown, data)) return LARGE;
  if (link && here !== placeOver(link) && !lost) return null;
  return shown.byId.typeOf(data.row)?.document === true ? 'popup-text' : 'popup';
}

/** Its type says what it needs. Beside another one it needs all there is. */
function useFileSize(link: FileLink | undefined) {
  const { data, error } = useFile(link);
  const [against] = useMemory(memory.against, link && placeOver(link));
  const { isKnown, look } = useLook(data?.file.type);
  const lost = useLost();
  if (error || (!data && lost)) return LARGE;
  if (!data || !isKnown) return null;
  const isAlone = !data.alike.some(({ record }) => record === against);
  const needs = data.file.state === undefined && isAlone ? look?.popup : undefined;
  return needs ? sizes[needs] : LARGE;
}
