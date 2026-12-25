/** The open record beside its list. */
import type { RecordId } from '#calls/shapes/ids.ts';
import { toAddress, usePlace } from '#page/data/address.ts';
import { useRecord } from '#page/data/record.ts';
import { Icon } from '#page/pieces/icon.tsx';
import { Says } from '#page/pieces/says.tsx';
import { RecordTitle } from '#page/views/record-title.tsx';
import { Details } from './details.tsx';

interface Props {
  record: RecordId;
  /** The way back to the list, where there is only room for one of them. */
  back: string | null;
}

export function RecordBeside({ record, back }: Props) {
  const { data, error } = useRecord(record);
  const place = usePlace();
  // The record before stays until the next one is here, so nothing blinks
  const known = error ? undefined : data;
  return (
    <>
      <header className="flex min-h-title flex-none items-center gap-4 px-side py-1">
        {back !== null && (
          <a
            href={back}
            title="Back to the list"
            className="-ml-2 flex min-h-control-2 items-center rounded-2 px-2 hover:bg-sunk"
          >
            <Icon name="left" label="Back to the list" />
          </a>
        )}
        <h2>{known && <RecordTitle row={known.row} names={known.names} />}</h2>
      </header>
      {error && <Says>This record is no longer available.</Says>}
      {known && (
        <Details
          key={known.row.id}
          known={known}
          place={`beside/${known.row.id}`}
          toOrigin={(on) => toAddress({ ...place, on, step: undefined, sub: undefined })}
        />
      )}
    </>
  );
}
