/** How large the popup is for a file. */
import { placeOver, type Link } from '#page/data/address.ts';
import { useLost } from '#page/data/connection.ts';
import { useFile } from '#page/data/file.ts';
import { memory, useMemory } from '#page/data/memory.ts';
import type { FileType } from '#page/pieces/file-type.ts';
import { useLook } from '#page/viewer/types.ts';
import { filesAround } from './next-file.ts';

type FileLink = Extract<Link, { kind: 'file' }>;

/** All the room there is, for whatever is something to look at. */
export const LARGE = 'popup-large';
export const sizes: Readonly<Record<NonNullable<FileType['popup']>, string>> = {
  text: 'popup-column',
  low: 'popup-low',
};

/**
 * Its type says what it needs. Beside another one it needs all there is, and so do files of several types that follow each
 * other, so the popup stays as it is from one to the next.
 */
export function useFileSize(link: FileLink | undefined) {
  const { data, error } = useFile(link);
  const [against] = useMemory(memory.against, link && placeOver(link));
  const { isKnown, look } = useLook(data?.file.type);
  const lost = useLost();
  if (error || (!data && lost)) return LARGE;
  if (!data || !isKnown) return null;
  const isAlone = !data.alike.some(({ record }) => record === against);
  const around = filesAround(data);
  const isAlike = around.every(({ type }) => type === data.file.type);
  const needs = data.file.state === undefined && isAlone && isAlike ? look?.popup : undefined;
  const size = needs ? sizes[needs] : LARGE;
  return around.length > 0 ? `${size} popup-beside` : size;
}
