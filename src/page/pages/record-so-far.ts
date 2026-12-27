/** What the place beside a list shows while the next record is on its way. */
import type { RecordId } from '#calls/shapes/ids.ts';
import { useLost } from '#page/data/connection.ts';
import { useRecord } from '#page/data/record.ts';
import { useMoment } from '#page/pieces/skeleton.tsx';

/** The record before stays until the next one is here, so nothing blinks, unless that takes long. */
export function useRecordSoFar(record: RecordId) {
  const { data, error, isPlaceholderData } = useRecord(record);
  const lost = useLost();
  const isSlow = useMoment(isPlaceholderData);
  const known = error || (isPlaceholderData && (lost || isSlow)) ? undefined : data;
  return { known, isGone: error !== null, isComing: !known && !error && !lost };
}
