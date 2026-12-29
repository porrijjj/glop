/** A record that is open over the page. */
import { placeOver, toAddress, usePlace, withInside, type Link, type LinkInProject } from '#page/data/address.ts';
import { useRecord } from '#page/data/record.ts';
import { useLinks } from '#page/views/named.ts';
import { LinkTo, RecordTitle } from '#page/views/record-title.tsx';
import { useShown } from '#page/views/record.tsx';
import { NoAnswer } from './no-answer.tsx';
import { PopupTitle } from './popup-title.tsx';
import { RecordOpen } from './record-open.tsx';
import { hasTabs } from './record-tabs.ts';
import { TitleComing } from './title-coming.tsx';

interface Props {
  link: Extract<LinkInProject, { kind: 'record' }>;
  before: Link | undefined;
  title: string;
}

export function RecordOver({ link, before, title }: Props) {
  const { data, error } = useRecord(link.record);
  const { linkTo } = useLinks();
  const here = usePlace();
  const shownWith = useShown();
  const known = error ? undefined : data;
  return (
    <>
      <PopupTitle
        id={title}
        before={before}
        open={known !== undefined && hasTabs(shownWith(known.names), known)}
        end={known && <LinkTo row={known.row} />}
      >
        {known ? (
          <RecordTitle row={known.row} names={known.names} />
        ) : (
          error === null && <TitleComing record={link.record} />
        )}
      </PopupTitle>
      {known ? (
        <RecordOpen
          {...{ known, inside: link, toOrigin: linkTo }}
          place={placeOver(link)}
          to={(change) => toAddress(withInside(here, link.record, change))}
        />
      ) : (
        <NoAnswer gone={error !== null && 'record'} />
      )}
    </>
  );
}
