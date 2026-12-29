/** What an open file shows while the next one is on its way. */
import { useState } from 'react';
import { placeOver } from '#page/data/address.ts';
import { useFile } from '#page/data/file.ts';
import { useMoment } from '#page/pieces/skeleton.tsx';

/**
 * The file before stays in its own place until the next one is here, so nothing blinks, unless that takes long. `around` also
 * says before that which files follow each other.
 */
export function useFileSoFar(link: NonNullable<Parameters<typeof useFile>[0]>) {
  const { data: around, error, isPlaceholderData: isOther } = useFile(link, true);
  const own = placeOver(link);
  const [last, setLast] = useState(own);
  if (around && !isOther && last !== own) setLast(own);
  const isSlow = useMoment(isOther);
  const [drawn, place] = isOther && !isSlow ? [around, last] : [isOther ? undefined : around, own];
  return { around, known: isOther ? undefined : around, drawn, place, error };
}
