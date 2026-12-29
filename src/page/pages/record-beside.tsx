/** The open record beside its list. */
import { useState } from 'react';
import type { RecordId } from '#calls/shapes/ids.ts';
import {
  NOTHING_INSIDE,
  placeBeside,
  toAddress,
  usePlace,
  withInside,
  type Inside,
  type Place,
} from '#page/data/address.ts';
import type { Known } from '#page/data/record.ts';
import { Icon } from '#page/pieces/icon.tsx';
import { LinkTo, RecordTitle } from '#page/views/record-title.tsx';
import { NoAnswer } from './no-answer.tsx';
import { RecordOpen } from './record-open.tsx';
import { useRecordSoFar } from './record-so-far.ts';
import { TitleComing } from './title-coming.tsx';

interface Props {
  record: RecordId;
  /** The way back to the list and its name, where there is only room for one of them. */
  back: { href: string; name: string } | null;
}

export function RecordBeside({ record, back }: Props) {
  const { known, isGone, isComing } = useRecordSoFar(record);
  return (
    <>
      <header className="flex min-h-title flex-none items-center gap-4 px-side py-1">
        {back !== null && (
          <a
            href={back.href}
            title={`Back to ${back.name}`}
            className="title-back flex min-h-control-2 items-center rounded-2 px-2 hover:bg-sunk"
          >
            <Icon name="left" label={`Back to ${back.name}`} />
          </a>
        )}
        <h2>
          {known ? <RecordTitle row={known.row} names={known.names} /> : isComing && <TitleComing record={record} />}
        </h2>
        {known && (
          <span className="popup-corner ml-auto">
            <LinkTo row={known.row} />
          </span>
        )}
      </header>
      {known ? (
        <Beside key={known.row.id} known={known} />
      ) : (
        <NoAnswer gone={isGone && 'record'} without={withoutBeside} />
      )}
    </>
  );
}

const withoutBeside = (place: Place): Place => ({ ...place, on: undefined, ...NOTHING_INSIDE });

function Beside({ known }: { known: Known }) {
  const here = usePlace();
  const { id } = known.row;
  // What is chosen inside is only about the record of the address, and stays as it was until that one is here
  const { on, in: tab, step, sub, at } = here;
  const [inside, setInside] = useState<Inside>(NOTHING_INSIDE);
  const isSame = tab === inside.in && step === inside.step && sub === inside.sub && at === inside.at;
  if (on === id && !isSame) setInside({ in: tab, step, sub, at });
  return (
    <RecordOpen
      {...{ known, inside }}
      place={placeBeside(id)}
      to={(change) => toAddress(withInside({ ...here, ...inside, on: id }, null, change))}
      toOrigin={(to: RecordId) => toAddress({ ...here, on: to, ...NOTHING_INSIDE })}
    />
  );
}
