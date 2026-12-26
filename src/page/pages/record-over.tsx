/** A record that is open over the page. */
import { placeOver, toAddress, usePlace, withInside, type Link } from '#page/data/address.ts';
import { useRecord } from '#page/data/record.ts';
import { useLinks } from '#page/views/named.ts';
import { RecordTitle } from '#page/views/record-title.tsx';
import { AssetOpen } from './asset.tsx';
import { Details } from './details.tsx';
import { NoAnswer } from './no-answer.tsx';
import { PopupTitle } from './popup-title.tsx';

interface Props {
  link: Extract<Link, { kind: 'record' }>;
  before: Link | undefined;
  title: string;
}

export function RecordOver({ link, before, title }: Props) {
  const { data, error } = useRecord(link.record);
  const { linkTo } = useLinks();
  const here = usePlace();
  const place = placeOver(link);
  const asset = error ? undefined : data?.asset;
  return (
    <>
      <PopupTitle id={title} before={before} open={(asset?.stages.length ?? 0) > 0}>
        {data && !error && <RecordTitle row={data.row} names={data.names} />}
      </PopupTitle>
      {error || !data ? (
        <NoAnswer gone={error !== null && 'record'} />
      ) : asset ? (
        <AssetOpen
          {...{ known: data, asset, place, inside: link, toOrigin: linkTo }}
          to={(change) => toAddress(withInside(here, link.record, change))}
        />
      ) : (
        <Details known={data} place={place} toOrigin={linkTo} />
      )}
    </>
  );
}
