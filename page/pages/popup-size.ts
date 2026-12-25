import { placeOver, type Link } from '#page/data/address.ts';
import { useLost } from '#page/data/connection.ts';
import { useFile } from '#page/data/file.ts';
import { memory, useMemory } from '#page/data/memory.ts';
import { useRecord } from '#page/data/record.ts';
import type { FileType } from '#page/pieces/file-type.ts';
import { useLook } from '#page/viewer/types.ts';
import { useSetupById } from '#page/views/named.ts';

type FileLink = Extract<Link, { kind: 'file' }>;

/** All the room there is, for whatever is something to look at. */
const LARGE = 'popup-large';
const sizes: Readonly<Record<NonNullable<FileType['popup']>, string>> = { text: 'popup-column', low: 'popup-low' };

/**
 * How large the popup is for what it shows. An asset and a part have all the room there is, and what is only something to read is
 * as wide as a text. Null until that is known, unless glop isn't running.
 */
export function useSize(link: Link): string | null {
  const record = useRecordSize(link.kind === 'record' ? link : undefined);
  const file = useFileSize(link.kind === 'file' ? link : undefined);
  if (link.kind === 'part') return LARGE;
  return link.kind === 'file' ? file : record;
}

function useRecordSize(link: Extract<Link, { kind: 'record' }> | undefined) {
  const { data, error } = useRecord(link?.record);
  const { typeOf } = useSetupById();
  const lost = useLost();
  if (error || (!data && lost)) return 'popup';
  if (!data) return null;
  if (data.asset) return LARGE;
  return typeOf(data.row)?.document === true ? 'popup-text' : 'popup';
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
