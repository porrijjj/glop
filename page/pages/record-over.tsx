/** A record that is open over the page. */
import { placeOver, type Link } from '#page/data/address.ts';
import { useRecord } from '#page/data/record.ts';
import { Says } from '#page/pieces/says.tsx';
import { useLinks } from '#page/views/named.ts';
import { RecordTitle } from '#page/views/record-title.tsx';
import { Details } from './details.tsx';
import { PopupTitle } from './popup-title.tsx';

interface Props {
  link: Extract<Link, { kind: 'record' }>;
  before: Link | undefined;
  title: string;
}

export function RecordOver({ link, before, title }: Props) {
  const { data, error } = useRecord(link.record);
  const linkTo = useLinks();
  return (
    <>
      <PopupTitle id={title} before={before}>
        {data && !error && <RecordTitle row={data.row} names={data.names} />}
      </PopupTitle>
      {error ? (
        <Says>This record is no longer available.</Says>
      ) : (
        data && <Details known={data} place={placeOver(link)} toOrigin={linkTo} />
      )}
    </>
  );
}
