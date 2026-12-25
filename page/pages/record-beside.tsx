/** The open record beside its list. */
import { useState } from 'react';
import type { RecordId } from '#calls/shapes/ids.ts';
import { toAddress, usePlace, withInside, type Place } from '#page/data/address.ts';
import { useRecord, type Known } from '#page/data/record.ts';
import { Icon } from '#page/pieces/icon.tsx';
import { Says } from '#page/pieces/says.tsx';
import { RecordTitle } from '#page/views/record-title.tsx';
import { AssetOpen } from './asset.tsx';
import { Details } from './details.tsx';

interface Props {
  record: RecordId;
  /** The way back to the list, where there is only room for one of them. */
  back: string | null;
}

export function RecordBeside({ record, back }: Props) {
  const { data, error } = useRecord(record);
  // The record before stays until the next one is here, so nothing blinks
  const known = error ? undefined : data;
  return (
    <>
      <header className="flex min-h-title flex-none items-center gap-4 px-side py-1">
        {back !== null && (
          <a
            href={back}
            title="Back to the list"
            className="title-back flex min-h-control-2 items-center rounded-2 px-2 hover:bg-sunk"
          >
            <Icon name="left" label="Back to the list" />
          </a>
        )}
        <h2>{known && <RecordTitle row={known.row} names={known.names} />}</h2>
      </header>
      {error && <Says>This record is no longer available.</Says>}
      {known && <Beside key={known.row.id} known={known} />}
    </>
  );
}

function Beside({ known }: { known: Known }) {
  const here = usePlace();
  const { asset, row } = known;
  // What is chosen inside is only about the record of the address, and stays as it was until that one is here
  const { on, step, sub } = here;
  const [inside, setInside] = useState<Pick<Place, 'step' | 'sub'>>({});
  if (on === row.id && (step !== inside.step || sub !== inside.sub)) setInside({ step, sub });
  const props = {
    known,
    place: `beside/${row.id}`,
    toOrigin: (to: RecordId) => toAddress({ ...here, on: to, step: undefined, sub: undefined }),
  };
  if (!asset) return <Details {...props} />;
  const to = (change: Pick<Place, 'step' | 'sub'>) =>
    toAddress(withInside({ ...here, ...inside, on: row.id }, null, change));
  return <AssetOpen {...props} {...{ asset, inside, to }} />;
}
