/** One thing that happened, in a log about many records. */
import type { ComponentProps } from 'react';
import type { Event as Happened } from '#calls/shapes/activity.ts';
import type { About } from '#page/data/lines.ts';
import { useRecordLink } from '#page/data/record-link.ts';
import { Event } from '#page/pieces/timeline.tsx';
import { dotOf, isWritten, What, Written } from './event-words.tsx';
import { usePicture, type Shown } from './facts.tsx';
import { namedIn } from './named.ts';
import { ReplyEvent } from './reply.tsx';
import { ByWhom, moreAbout } from './who.tsx';

interface Props {
  shown: Shown;
  /** Where the list is. */
  place: string;
  event: Happened;
  /** What stands beside the record it is about. */
  beside: About[Happened['record']] | undefined;
  /** The last of its day. */
  last: boolean;
  fold: ComponentProps<typeof Written>['fold'];
}

export function RecordEvent({ shown, place, event, beside, last, fold }: Props) {
  const { names, linkTo } = shown;
  const { at, who, record: id, edited, deleted, thread } = event;
  const record = names[id];
  const recordLink = useRecordLink();
  const own = usePicture(shown, { ...record, ...(beside?.cover && { cover: beside.cover }) });
  const written = isWritten(event);
  const says = <What shown={shown} event={event} />;
  const type = assetTypeOf(shown, beside);
  return (
    <Event
      dot={dotOf(shown, event)}
      last={last}
      about={{
        name: record?.name ?? id,
        ...(record && { record: { id, href: linkTo(id) } }),
        picture: {
          widest: 'cover',
          ...(record && own),
        },
      }}
      {...(written && { says })}
      facts={[
        ...(written ? [] : [{ id: 'says', value: says, goesOn: true }]),
        ...(who ? [{ id: 'who', value: <ByWhom shown={shown} who={who} /> }] : []),
        ...(type === undefined ? [] : [{ id: 'asset-type', value: type }]),
      ]}
      at={at}
      {...(thread && !deleted && { link: recordLink(id, record?.name, thread.own) })}
      {...(edited && { edited })}
      {...(thread &&
        (written || deleted) && { reply: <ReplyEvent shown={shown} place={place} event={event} thread={thread} /> })}
      {...(who && moreAbout(shown, who))}
    >
      {written ? <Written shown={shown} event={event} fold={fold} /> : undefined}
    </Event>
  );
}

function assetTypeOf({ byId, names }: Shown, beside: Props['beside']) {
  const property = byId.properties.get('asset-type');
  const type = beside?.assetType;
  return property && type !== undefined ? namedIn(byId, names, property, String(type)).name : undefined;
}
